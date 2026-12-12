import { describe, expect, it } from 'vitest';
import { shareText, statCards } from './debrief';
import { debriefOf } from './fixtures';

const scoreNote = (debrief: ReturnType<typeof debriefOf>) => statCards({ debrief }).find((c) => c.label === 'Score')?.note;

describe('debrief', () => {
  it('shares the shape and no spoilers', () => {
    const { stats } = debriefOf({});
    expect(shareText({ debrief: debriefOf({ stats: { ...stats, hintsUsed: 1 } }) })).toBe(
      'Askhole · The Monday bus\n⬜🟦🟨\nSolved in 3 · par 4 · 1 hint',
    );
  });

  it('shares giving up without an empty line for no questions', () => {
    const { stats } = debriefOf({});
    expect(shareText({ debrief: debriefOf({ status: 'gaveUp', shareSquares: [], stats: { ...stats, questions: 0 } }) })).toBe(
      'Askhole · The Monday bus\nGave up after 0 · par 4',
    );
  });

  it('says how many tries the score took', () => {
    const { stats } = debriefOf({});
    expect(scoreNote(debriefOf({}))).toBe('first try');
    expect(scoreNote(debriefOf({ stats: { ...stats, wrongAnswers: 1, closeAnswers: 2 } }))).toBe('1 wrong, 2 close before');
    expect(scoreNote(debriefOf({ status: 'gaveUp' }))).toBe('gave up');
  });
});
