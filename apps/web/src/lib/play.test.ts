import { describe, expect, it } from 'vitest';
import type { IAnswer } from './api.types';
import { answerOf } from './fixtures';
import {
  addAnswer, canConclude, coachLine, goodFound, responseLine, uncountedLabel, isCapped, isPlay, knownFacts, MAX_ATTEMPTS, MAX_COUNTED_QUESTIONS, milestoneLine, newPlay,
} from './play';

const playWith = (...answers: IAnswer[]) =>
  answers.reduce((play, answer) => addAnswer({ play, answer }), newPlay({ caseId: 'bus' }));
const broad = answerOf({ questionNo: null, state: 'tooBroad', fact: null });

describe('play', () => {
  it('saves a guess as a hunch and strikes it out once a question checks it', () => {
    const play = playWith(
      answerOf({ questionNo: null, state: 'guess', fact: null, hunch: { id: '7', text: 'the driver' } }),
      answerOf({ seq: 2, questionNo: 1, checkedHunchIds: ['7'] }),
    );
    expect(play.hunches).toEqual([{ id: '7', text: 'the driver', checkedByNo: 1 }]);
  });

  it('lists each fact once, even when only a repeat of it arrived', () => {
    const repeat = answerOf({ seq: 3, questionNo: null, state: 'repeat', repeatOfNo: 4, fact: { id: 'when', answer: 'x', shortFact: 'When' } });
    expect(knownFacts({ play: playWith(answerOf({}), answerOf({ seq: 2, questionNo: null, state: 'repeat', repeatOfNo: 1 }), repeat) }))
      .toEqual([{ id: 'route', shortFact: 'Route changed', questionNo: 1 }, { id: 'when', shortFact: 'When', questionNo: 4 }]);
  });

  it('opens the conclusion after two counted questions', () => {
    expect(canConclude({ play: playWith(answerOf({}), broad) })).toBe(false);
    expect(canConclude({ play: playWith(answerOf({}), answerOf({ questionNo: 2 })) })).toBe(true);
  });

  it('knows both caps, and never traps a player who hits one', () => {
    const counted = playWith(...Array.from({ length: MAX_COUNTED_QUESTIONS }, (_, i) => answerOf({ questionNo: i + 1 })));
    const messages = playWith(...Array.from({ length: MAX_ATTEMPTS }, () => broad));
    for (const play of [counted, messages]) {
      expect(isCapped({ play })).toBe(true);
      expect(canConclude({ play })).toBe(true);
    }
    expect(isCapped({ play: playWith(broad) })).toBe(false);
  });

  it('only tells players to tap where tapping works', () => {
    const play = playWith(answerOf({}));
    expect(coachLine({ play, canBranch: true, kind: 'mystery' })).toMatch(/Tap/);
    expect(coachLine({ play, canBranch: false, kind: 'mystery' })).not.toMatch(/tap/i);
  });

  it('ignores saved data it does not understand', () => {
    expect(isPlay(newPlay({ caseId: 'bus' }))).toBe(true);
    for (const junk of [null, 'x', {}, { version: 0 }, { version: 1, caseId: 'bus' }]) expect(isPlay(junk)).toBe(false);
  });
});

describe('milestone lines', () => {
  const line = (play: ReturnType<typeof playWith>, par = 6) => milestoneLine({ play, answer: play.answers.at(-1)!, par, kind: 'mystery', goodTotal: 0 });

  it('marks the first lead, and only the first', () => {
    expect(line(playWith(answerOf({})))).toBe('Your first lead. Follow it up before you open a new line.');
    expect(line(playWith(answerOf({}), answerOf({ seq: 2, questionNo: 2 })))).toBeNull();
  });

  it('names the hunch a question just checked', () => {
    const play = playWith(
      answerOf({ questionNo: null, state: 'guess', fact: null, hunch: { id: '7', text: 'the driver' } }),
      answerOf({ seq: 2, questionNo: 1, state: 'noLead', checkedHunchIds: ['7'] }),
    );
    expect(line(play)).toBe('This also checks your hunch: "the driver".');
  });

  it('says when a player reaches par, and counts down the last few questions', () => {
    const asked = (n: number) => playWith(...Array.from({ length: n }, (_, i) => answerOf({ seq: i + 1, questionNo: i + 1, state: 'noLead' })));
    expect(line(asked(4), 4)).toBe("That's par for this case. Each question from here costs a few points.");
    expect(line(asked(MAX_COUNTED_QUESTIONS - 1))).toBe('1 question left before this case closes.');
    expect(line(asked(MAX_COUNTED_QUESTIONS - 3))).toBe('3 questions left before this case closes.');
  });
});

describe('statement cases', () => {
  it('never tells off a fair question', () => {
    const answer = answerOf({ questionNo: null, state: 'cantCheck', fact: null });
    expect(responseLine({ answer, kind: 'statement' })).toMatch(/doesn't cover that/);
    expect(uncountedLabel({ state: 'cantCheck', kind: 'statement' })).toBe('Not covered');
    expect(uncountedLabel({ state: 'cantCheck', kind: 'mystery' })).toBe("Can't be checked");
  });

  it('counts each good question once', () => {
    const play = playWith(answerOf({}), answerOf({ seq: 2, questionNo: 2 }), answerOf({ seq: 3, questionNo: 3, fact: { id: 'mrp', answer: 'Raised.', shortFact: 'MRP raised' } }));
    expect(goodFound({ play })).toBe(2);
    expect(milestoneLine({ play, answer: play.answers.at(-1)!, par: 4, kind: 'statement', goodTotal: 2 })).toMatch(/every question that matters/);
  });
});
