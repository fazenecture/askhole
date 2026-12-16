import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { AnswerStateTypes, CaseKindTypes, type ICaseFile } from '../../types/case.types.js';
import {
  GradeTypes,
  QuestionMarkTypes,
  SessionStatusTypes,
  type IHunchRow,
  type IOthersRow,
  type IScoreReqObj,
  type ISessionQuestionRow,
  type ISessionRow,
  type IGoodQuestionRow,
} from '../../types/session.types.js';
import { SessionHelper } from './session.helper.js';

const casesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../cases');
const readCase = (id: string): ICaseFile => JSON.parse(readFileSync(path.join(casesDir, `${id}.json`), 'utf8'));
const delhi = readCase('delhidip');
const bus = readCase('mondaybus');

class TestableSessionHelper extends SessionHelper {
  score = (over: Partial<IScoreReqObj>) =>
    this.scoreSession({
      kind: CaseKindTypes.Mystery, goodFound: 0, goodTotal: 0, questions: 6, par: 6, wrongAnswers: 0, closeAnswers: 0, guesses: 0, hintsUsed: 0, hunchesChecked: 0, ...over,
    });
  rubric = (caseFile: ICaseFile, conclusion: string) => this.gradeByRubric({ conclusion, rubric: caseFile.rubric });
  grade = (choice: string) => this.toGrade({ choice });
  prompt = (observation: string, hiddenCause: string, kind = CaseKindTypes.Mystery) =>
    this.buildGraderPrompt({ kind, observation, hiddenCause });
  hunch = (question: string) => this.toHunchText({ question });
  checked = (hunches: IHunchRow[], testsWords: string[]) => this.findCheckedHunches({ hunches, testsWords });
  shape = (questions: ISessionQuestionRow[]) => this.toShape({ questions });
  debriefWith = (session: ISessionRow, questions: ISessionQuestionRow[], goodQuestionRows: IGoodQuestionRow[]) =>
    this.toDebrief({ session, questions, hunches: [], others: { solves: 0, median_questions: null }, goodQuestionRows });
  debrief = (session: ISessionRow, questions: ISessionQuestionRow[], hunches: IHunchRow[], others: IOthersRow) =>
    this.toDebrief({ session, questions, hunches, others, goodQuestionRows: [] });
}

const helper = new TestableSessionHelper();

const question = (over: Partial<ISessionQuestionRow>): ISessionQuestionRow => ({
  id: '1', seq: 1, question_no: 1, parent_no: null, raw_text: 'Did the route change?',
  state: AnswerStateTypes.Useful, fact_id: 'route', answer_text: 'It did.', is_key: false, ...over,
});

describe('scoring', () => {
  it.each<[string, Partial<IScoreReqObj>, number]>([
    ['a clean run at par', {}, 100],
    ['under par earns no bonus', { questions: 2 }, 100],
    ['6 per question over par', { questions: 8 }, 88],
    ['15 per wrong answer', { wrongAnswers: 2 }, 70],
    ['5 per close answer', { closeAnswers: 2 }, 90],
    ['3 per guess', { guesses: 3 }, 91],
    ['5 per hint', { hintsUsed: 3 }, 85],
    ['5 back per checked hunch', { guesses: 2, hunchesChecked: 1 }, 99],
    [
      'everything together',
      { questions: 9, wrongAnswers: 1, closeAnswers: 1, guesses: 2, hintsUsed: 1, hunchesChecked: 1 },
      56,
    ],
    ['never above 100', { hunchesChecked: 4 }, 100],
    ['never below 0', { questions: 25, wrongAnswers: 5 }, 0],
  ])('%s', (_name, over, expected) => {
    expect(helper.score(over)).toBe(expected);
  });
});

describe('grading by keywords', () => {
  it.each([
    [delhi, 'The new Android screen hides cash on delivery'],
    [delhi, 'COD is missing after the update.'],
    [bus, 'A weekly bazaar blocks the new route'],
    [bus, 'On Mondays a stall market squeezes the road'],
  ])('solves %#', (caseFile, text) => {
    expect(helper.rubric(caseFile, text)?.result).toBe(GradeTypes.Solved);
  });

  it('is close on half the cause, with the message from the case file', () => {
    expect(helper.rubric(delhi, 'The Android release broke something')).toEqual({
      result: GradeTypes.Close, message: delhi.rubric.partialMessage,
    });
    expect(helper.rubric(bus, 'The bus was diverted')?.result).toBe(GradeTypes.Close);
  });

  it.each([
    [delhi, 'A competitor launched a sale'],
    [delhi, 'There was a code problem in the kitchen'],
    [delhi, 'A cashback offer ended'],
    [bus, 'The driver wakes up late'],
    [bus, '!!!'],
  ])('leaves anything else to the model %#', (caseFile, text) => {
    expect(helper.rubric(caseFile, text)).toBeNull();
  });

  it('solves every case from its own hidden cause', () => {
    for (const c of [delhi, bus]) expect(helper.rubric(c, c.hiddenCause)?.result).toBe(GradeTypes.Solved);
  });
});

describe('grading by the model', () => {
  it('accepts the three grades and nothing else', () => {
    for (const grade of Object.values(GradeTypes)) expect(helper.grade(grade).result).toBe(grade);
    expect(() => helper.grade('maybe')).toThrow();
  });

  it('never leaks the cause in a message', () => {
    for (const grade of Object.values(GradeTypes)) {
      expect(helper.grade(grade).message).not.toMatch(/cash|android|market|bazaar/i);
    }
  });

  it('gives the grader the cause', () => {
    expect(helper.prompt(bus.observation, bus.hiddenCause)).toContain(bus.hiddenCause);
  });

  it('grades a statement against the real picture', () => {
    const prompt = helper.prompt('The recruiter says 12 LPA.', 'Only 8.9 lakh is fixed.', CaseKindTypes.Statement);
    expect(prompt).toContain('<real_picture>\nOnly 8.9 lakh is fixed.\n</real_picture>');
    expect(prompt).not.toContain('<true_cause>');
  });
});

describe('hunches', () => {
  it.each([
    ['I think the driver wakes up late', 'the driver wakes up late'],
    ['Is it because of the pollution?', 'the pollution'],
    ['Maybe it is the Monday traffic', 'the Monday traffic'],
    ["It's because of the rain!", 'the rain'],
    ['So the cause is that cash is missing', 'cash is missing'],
    ['Prices went up', 'Prices went up'],
    ['Maybe', 'Maybe'],
  ])('%s is saved as %s', (raw, saved) => {
    expect(helper.hunch(raw)).toBe(saved);
  });

  it('checks off open hunches the new fact is about', () => {
    const hunches: IHunchRow[] = [
      { id: '1', hunch_text: 'the drivers sleep in', checked_by_no: null },
      { id: '2', hunch_text: 'monday traffic', checked_by_no: null },
      { id: '3', hunch_text: 'the driver changed', checked_by_no: 2 },
    ];
    expect(helper.checked(hunches, ['driver'])).toEqual(['1']);
    expect(helper.checked(hunches, [])).toEqual([]);
  });
});

describe('debrief', () => {
  const session: ISessionRow = {
    id: 's', user_id: 'u', case_id: bus.id, status: SessionStatusTypes.Solved, hints_used: 1, wrong_answers: 0, close_answers: 2,
    score: 92, title: bus.title, kind: bus.kind, par: bus.par, observation: bus.observation, hidden_cause: bus.hiddenCause,
    rubric: bus.rubric, hints: bus.hints, ideal_path: bus.idealPath, good_total: 5, trap: null, rule: null,
  };
  const questions = [
    question({ seq: 1, question_no: 1, state: AnswerStateTypes.NoLead }),
    question({ seq: 2, question_no: null, state: AnswerStateTypes.Guess, fact_id: null, answer_text: null, is_key: null }),
    question({ seq: 3, question_no: 2 }),
    question({ seq: 4, question_no: 3, parent_no: 2, is_key: true }),
    question({ seq: 5, question_no: null, state: AnswerStateTypes.Repeat, is_key: true }),
  ];
  const hunches: IHunchRow[] = [{ id: '1', hunch_text: 'traffic', checked_by_no: 2 }];

  it('adds up the stats, squares and shape', () => {
    const debrief = helper.debrief(session, questions, hunches, { solves: 3, median_questions: 4 });
    expect(debrief.stats).toMatchObject({
      questions: 3, deadEnds: 1, notCounted: 2, guesses: 1, hunches: 1, hunchesChecked: 1, hintsUsed: 1, closeAnswers: 2, score: 92,
    });
    expect(debrief.shareSquares).toEqual([QuestionMarkTypes.NoLead, QuestionMarkTypes.Lead, QuestionMarkTypes.Key]);
    expect(debrief.shape).toMatchObject({ branches: 2, depth: 2 });
    expect(debrief.didWell).toContain('Q3 is the question that cracked it.');
    expect(debrief.cause).toBe(bus.hiddenCause);
  });

  it('hides how others did until 50 solves', () => {
    expect(helper.debrief(session, [], [], { solves: 49, median_questions: 4 }).others).toBeNull();
    expect(helper.debrief(session, [], [], { solves: 50, median_questions: 4.5 }).others).toEqual({
      solves: 50, medianQuestions: 4.5,
    });
  });

  it('copes with giving up before asking anything', () => {
    const debrief = helper.debrief(
      { ...session, status: SessionStatusTypes.GaveUp, score: 0 }, [], [], { solves: 0, median_questions: null },
    );
    expect(debrief.stats.score).toBe(0);
    expect(debrief.shape).toMatchObject({ branches: 0, depth: 0 });
    expect(debrief.workOnNext[0]).toMatch(/gave up/);
  });

  it('uses no dashes as punctuation', () => {
    const { didWell, workOnNext, shape } = helper.debrief(session, questions, hunches, { solves: 0, median_questions: null });
    expect([...didWell, ...workOnNext, shape.note].join(' ')).not.toMatch(/[–—]| - /);
  });
});

describe('statement cases', () => {
  it('scores mostly on the good questions found', () => {
    const statement = { kind: CaseKindTypes.Statement, goodTotal: 5, questions: 20, par: 4 };
    expect(helper.score({ ...statement, goodFound: 5 })).toBe(100);
    expect(helper.score({ ...statement, goodFound: 3 })).toBe(72);
    expect(helper.score({ ...statement, goodFound: 3, hintsUsed: 1, wrongAnswers: 1 })).toBe(57);
  });

  it('lists every good question with the question that found it', () => {
    const session: ISessionRow = {
      id: 's', user_id: 'u', case_id: 'flatsale', status: SessionStatusTypes.Solved, hints_used: 0, wrong_answers: 0,
      close_answers: 0, score: 86, title: 'Sale', kind: CaseKindTypes.Statement, par: 4, observation: 'Flat 70% off.',
      hidden_cause: 'One rack.', rubric: bus.rubric, hints: [], ideal_path: [], good_total: 2, trap: 'A banner true for one rack.', rule: 'Judge the price you pay.',
    };
    const rows = [
      { fact_id: 'coverage', good_question: 'Is everything at 70%?', why: 'A banner can be true for one rack.', answer_text: 'One rack.' },
      { fact_id: 'mrp', good_question: 'Is the MRP real?', why: 'A raised MRP fakes the discount.', answer_text: 'Raised.' },
    ];
    const asked = [question({ seq: 1, question_no: 1, fact_id: 'coverage', raw_text: 'What is on sale?' })];
    const debrief = helper.debriefWith(session, asked, rows);
    expect(debrief.goodQuestions.map((g) => [g.question, g.foundByNo, g.yourWording])).toEqual([
      ['Is everything at 70%?', 1, 'What is on sale?'],
      ['Is the MRP real?', null, null],
    ]);
    expect(debrief.stats).toMatchObject({ goodFound: 1, goodTotal: 2 });
    expect(debrief.didWell[0]).toBe('You asked 1 of the 2 questions that matter.');
    expect(debrief.lesson).toEqual({ trap: 'A banner true for one rack.', rule: 'Judge the price you pay.' });
  });
});
