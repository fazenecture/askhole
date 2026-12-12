import { describe, expect, it } from 'vitest';
import type { IAnswer } from './api.types';
import { answerOf } from './fixtures';
import {
  addAnswer, canConclude, coachLine, isCapped, isPlay, knownFacts, MAX_ATTEMPTS, MAX_COUNTED_QUESTIONS, newPlay,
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
    expect(coachLine({ play, canBranch: true })).toMatch(/Tap/);
    expect(coachLine({ play, canBranch: false })).not.toMatch(/tap/i);
  });

  it('ignores saved data it does not understand', () => {
    expect(isPlay(newPlay({ caseId: 'bus' }))).toBe(true);
    for (const junk of [null, 'x', {}, { version: 0 }, { version: 1, caseId: 'bus' }]) expect(isPlay(junk)).toBe(false);
  });
});
