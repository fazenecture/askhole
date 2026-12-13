import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { normaliseText } from '../../lib/text.js';
import { AnswerStateTypes, CaseKindTypes, type ICaseFile } from '../../types/case.types.js';
import { ClassifierTierTypes, type IClassifierFactRow, type IFactMatchRow } from '../../types/classifier.types.js';
import { ClassifierHelper } from './classifier.helper.js';

class TestableClassifierHelper extends ClassifierHelper {
  rules = (text: string, observation: string) =>
    this.matchRules({ normText: this.normaliseQuestion({ text }), observation })?.state ?? null;
  revealed = (text: string, phrasing: string) =>
    this.matchRevealed({
      normText: this.normaliseQuestion({ text }), phrasings: [{ fact_id: 'route', phrasing }],
    });
  pick = (matches: IFactMatchRow[], text = 'is the bus taking a different road') =>
    this.pickEmbeddingMatch({ normText: this.normaliseQuestion({ text }), matches, facts });
  prompt = (observation: string, rows: IClassifierFactRow[], kind = CaseKindTypes.Mystery) =>
    this.buildClassifierPrompt({ kind, observation, facts: rows });
  verdict = (match: string) => this.toVerdict({ match, facts });
  repeat = (factId: string | null, state: AnswerStateTypes, revealedFactIds: string[]) =>
    this.applyRepeat({ verdict: { state, factId }, tier: ClassifierTierTypes.Llm, revealedFactIds });
}

const casesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../cases');
const readCase = (id: string): ICaseFile => JSON.parse(readFileSync(path.join(casesDir, `${id}.json`), 'utf8'));
const cases = readdirSync(casesDir).filter((f) => f.endsWith('.json')).map((f) => readCase(f.replace('.json', '')));
const helper = new TestableClassifierHelper();
const { observation } = readCase('delhidip');

const facts: IClassifierFactRow[] = [
  { fact_id: 'route', description: 'Route', is_lead: true, is_key: false },
  { fact_id: 'driver', description: 'Driver', is_lead: false, is_key: false },
  { fact_id: 'market', description: 'Market', is_lead: true, is_key: true },
];

describe('tier 1 rules', () => {
  it.each(['Why?', '???', 'What happened', 'Tell me more', 'Why did orders drop in Delhi?'])('%s is too broad', (q) => {
    expect(helper.rules(q, observation)).toBe(AnswerStateTypes.TooBroad);
  });

  it.each(['I think it was the rain', 'Maybe prices rose', 'Is it because of rain?', "It's because of the update"])(
    '%s is a guess',
    (q) => expect(helper.rules(q, observation)).toBe(AnswerStateTypes.Guess),
  );

  it.each(['Any complaints?', 'When did orders drop?', 'Did it rain?', 'I think we should check the tickets'])(
    '%s goes to a later tier',
    (q) => expect(helper.rules(q, observation)).toBeNull(),
  );

  it('never catches a seed phrasing', () => {
    for (const c of cases) {
      for (const phrasing of c.facts.flatMap((f) => f.phrasings)) {
        expect(helper.rules(phrasing, c.observation), phrasing).toBeNull();
      }
    }
  });

  it('spots a revealed fact asked again in known words', () => {
    expect(helper.revealed('did the ROUTE change', 'Did the route change?')).toEqual({
      state: AnswerStateTypes.Repeat, factId: 'route',
    });
    expect(helper.revealed('Who drives?', 'Did the route change?')).toBeNull();
  });
});

describe('tier 3 embedding match', () => {
  it('answers when confident and clear of the next fact', () => {
    expect(helper.pick([{ fact_id: 'route', similarity: 0.9 }, { fact_id: 'driver', similarity: 0.7 }])).toEqual({
      state: AnswerStateTypes.Useful, factId: 'route',
    });
  });

  it('passes on when the match is weak or close to another fact', () => {
    expect(helper.pick([])).toBeNull();
    expect(helper.pick([{ fact_id: 'route', similarity: 0.75 }, { fact_id: 'driver', similarity: 0.3 }])).toBeNull();
    expect(helper.pick([{ fact_id: 'route', similarity: 0.9 }, { fact_id: 'driver', similarity: 0.85 }])).toBeNull();
  });

  it('never answers a key fact, even on a perfect match', () => {
    expect(helper.pick([{ fact_id: 'market', similarity: 1 }, { fact_id: 'driver', similarity: 0.2 }])).toBeNull();
  });
});

describe('tier 4 prompt and verdict', () => {
  it('never shows the model the cause, the answers or which facts matter', () => {
    for (const c of cases) {
      const prompt = helper.prompt(
        c.observation,
        c.facts.map((f) => ({ fact_id: f.id, description: f.description, is_lead: f.isLead, is_key: f.isKey })),
        c.kind,
      );
      expect(prompt).not.toContain(c.hiddenCause);
      for (const f of c.facts) expect(prompt).not.toContain(f.answer);
      expect(prompt).not.toMatch(/is_key|is_lead|isKey|isLead/);
    }
  });

  it('frames a statement as something to question, not a cause to find', () => {
    const statement = helper.prompt('The recruiter says 12 LPA.', [], CaseKindTypes.Statement);
    expect(statement).toContain('<statement>');
    expect(statement).toContain("What's the catch?");
    expect(statement).not.toContain('<observation>');
    expect(helper.prompt('The bus is late.', [])).toContain('<observation>');
  });

  it('works out useful and noLead from the fact, and refuses unknown values', () => {
    expect(helper.verdict('driver')).toEqual({ state: AnswerStateTypes.NoLead, factId: 'driver' });
    expect(helper.verdict('cantCheck')).toEqual({ state: AnswerStateTypes.CantCheck, factId: null });
    expect(() => helper.verdict('useful')).toThrow();
  });
});

describe('repeat check', () => {
  it('turns an already revealed fact into a repeat and leaves the rest alone', () => {
    expect(helper.repeat('route', AnswerStateTypes.Useful, ['route']).state).toBe(AnswerStateTypes.Repeat);
    expect(helper.repeat('route', AnswerStateTypes.Useful, ['driver']).state).toBe(AnswerStateTypes.Useful);
    expect(helper.repeat(null, AnswerStateTypes.CantCheck, ['route']).state).toBe(AnswerStateTypes.CantCheck);
  });
});

describe('test sets', () => {
  it.each(cases.map((c) => c.id))('%s has a usable set of about 50 questions', (id) => {
    const set = JSON.parse(readFileSync(path.join(casesDir, 'tests', `${id}.json`), 'utf8'));
    const factsById = new Map(readCase(id).facts.map((f) => [f.id, f]));
    expect(set.caseId).toBe(id);
    expect(set.questions.length).toBeGreaterThanOrEqual(45);
    const texts = set.questions.map((q: { question: string }) => normaliseText({ text: q.question }));
    expect(new Set(texts).size).toBe(texts.length);
    for (const q of set.questions) {
      const fact = factsById.get(q.factId);
      if (q.state === 'useful' || q.state === 'noLead') {
        expect(fact, q.question).toBeDefined();
        expect(q.state, q.question).toBe(fact?.isLead ? 'useful' : 'noLead');
      } else if (q.state === 'repeat') {
        expect(q.revealedFactIds, q.question).toContain(q.factId);
      } else {
        expect(q.factId, q.question).toBeUndefined();
      }
    }
  });
});

describe('tier 3 open ended guard', () => {
  const strong: IFactMatchRow[] = [
    { fact_id: 'route', similarity: 0.95 },
    { fact_id: 'driver', similarity: 0.6 },
  ];
  it.each(['Can you explain the delay?', 'Why the delay?', 'What changed?', 'Tell me the reason'])(
    '%s skips the embedding tier even with a strong match',
    (q) => {
      expect(helper.pick(strong, q)).toBeNull();
    },
  );
  it.each(['Is the bus taking a different road?', 'Why is that road slow only on Mondays?'])(
    '%s can still be answered by the embedding tier',
    (q) => {
      expect(helper.pick(strong, q)).not.toBeNull();
    },
  );
});

describe('fact descriptions', () => {
  it('every key fact description is specific enough for the model to recognise it', () => {
    for (const c of cases) {
      for (const f of c.facts.filter((x) => x.isKey)) {
        expect(f.description.split(' ').length, `${c.id}.${f.id}`).toBeGreaterThanOrEqual(10);
      }
    }
  });
});
