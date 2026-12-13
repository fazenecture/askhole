import { describe, expect, it } from 'vitest';
import { shareText, statCards, verdictLine } from './debrief';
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

describe('verdict line', () => {
  const stats = debriefOf({}).stats;
  it('compares the run with par', () => {
    expect(verdictLine({ debrief: debriefOf({ stats: { ...stats, questions: 3, par: 4 } }) })).toBe('Under par. That was sharp questioning.');
    expect(verdictLine({ debrief: debriefOf({ stats: { ...stats, questions: 4, par: 4 } }) })).toBe('Right on par.');
    expect(verdictLine({ debrief: debriefOf({ stats: { ...stats, questions: 6, par: 4 } }) })).toBe('2 over par. The strong path below shows a shorter route.');
    expect(verdictLine({ debrief: debriefOf({ status: 'gaveUp' }) })).toMatch(/^Giving up/);
  });
});
