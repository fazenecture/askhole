import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CaseHelper } from './case.helper.js';
import type { ICaseFile, ICaseRow } from '../../types/case.types.js';

class TestableCaseHelper extends CaseHelper {
  parse = (raw: unknown): ICaseFile => this.parseCaseFile({ raw });
  publicView = (row: ICaseRow) => this.toPublicCase({ row });
}

const casesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../cases');
const files = readdirSync(casesDir).filter((f) => f.endsWith('.json'));
const helper = new TestableCaseHelper();

describe('case files', () => {
  it('has at least one case', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  for (const file of files) {
    it(`${file} passes validation`, () => {
      const raw = JSON.parse(readFileSync(path.join(casesDir, file), 'utf8'));
      expect(() => helper.parse(raw)).not.toThrow();
    });
  }

  it('rejects a case without a key fact', () => {
    const raw = JSON.parse(readFileSync(path.join(casesDir, files[0]), 'utf8'));
    raw.facts = raw.facts.map((f: { isKey: boolean }) => ({ ...f, isKey: false }));
    expect(() => helper.parse(raw)).toThrow(/key fact/);
  });
});

describe('public case view', () => {
  it('never exposes the hidden cause, rubric, hints or ideal path', () => {
    const raw = JSON.parse(readFileSync(path.join(casesDir, files[0]), 'utf8'));
    const c = helper.parse(raw);
    const row: ICaseRow = {
      id: c.id, title: c.title, kind: c.kind, category: c.category, difficulty: c.difficulty, par: c.par,
      observation: c.observation, role_line: c.roleLine, short_label: c.shortLabel,
      hidden_cause: c.hiddenCause, trap: c.trap ?? null, rule: c.rule ?? null, rubric: c.rubric, hints: c.hints, ideal_path: c.idealPath,
      is_published: true,
    };
    const view = JSON.stringify(helper.publicView(row));
    expect(view).not.toContain(c.hiddenCause);
    expect(view).not.toContain(c.hints[0].text);
    if (c.rule) expect(view).not.toContain(c.rule);
    expect(view).not.toContain(c.idealPath[0]);
    expect(view).not.toContain('rubric');
  });
});
