import { describe, expect, it } from 'vitest';
import type { ICase } from './api.types';
import { groupCases } from './library';

const caseOf = (over: Partial<ICase>): ICase => ({
  id: 'x', title: 'X', kind: 'statement', category: 'work', difficulty: 'easy', par: 4,
  observation: 'Something someone said.', roleLine: 'You can ask.', shortLabel: 'Short', hintCount: 3, ...over,
});

describe('library sections', () => {
  it('features the first case once, groups the rest by category and puts mysteries last', () => {
    const { featured, sections } = groupCases({ cases: [
      caseOf({ id: 'a' }), caseOf({ id: 'b', category: 'shopping' }), caseOf({ id: 'c', kind: 'mystery', category: 'dailyLife' }),
      caseOf({ id: 'd' }), caseOf({ id: 'e', category: 'trading' }),
    ] });
    expect(featured?.id).toBe('a');
    expect(sections.map((s) => [s.key, s.cases.map((c) => c.id)])).toEqual([
      ['work', ['d']], ['shopping', ['b']], ['trading', ['e']], ['mystery', ['c']],
    ]);
  });

  it('leaves out empty sections', () => {
    expect(groupCases({ cases: [caseOf({ id: 'a' })] }).sections).toEqual([]);
  });
});
