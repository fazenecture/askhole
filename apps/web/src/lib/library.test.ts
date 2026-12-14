import { describe, expect, it } from 'vitest';
import type { ICase } from './api.types';
import { groupCases } from './library';

const caseOf = (over: Partial<ICase>): ICase => ({
  id: 'x', title: 'X', kind: 'statement', category: 'work', difficulty: 'easy', par: 4,
  observation: 'Something someone said.', roleLine: 'You can ask.', shortLabel: 'Short', hintCount: 3, goodTotal: 4, ...over,
});

describe('library sections', () => {
  it('features the first case once and groups the rest by difficulty, mysteries mixed in', () => {
    const { featured, sections } = groupCases({ cases: [
      caseOf({ id: 'a', difficulty: 'medium' }), caseOf({ id: 'b', difficulty: 'hard' }),
      caseOf({ id: 'c', kind: 'mystery' }), caseOf({ id: 'd' }), caseOf({ id: 'e', difficulty: 'medium' }),
    ] });
    expect(featured?.id).toBe('a');
    expect(sections.map((s) => [s.key, s.cases.map((c) => c.id)])).toEqual([
      ['easy', ['c', 'd']], ['medium', ['e']], ['hard', ['b']],
    ]);
  });

  it('leaves out empty sections', () => {
    expect(groupCases({ cases: [caseOf({ id: 'a' })] }).sections).toEqual([]);
  });
});
