import type { IAnswer, IDebrief, IPathStep } from './api.types';

/** Test data only. */
export const answerOf = (over: Partial<IAnswer>): IAnswer => ({
  seq: 1, questionNo: 1, parentNo: null, question: 'Did the route change?', state: 'useful',
  fact: { id: 'route', answer: 'It did.', shortFact: 'Route changed' }, repeatOfNo: null, hunch: null,
  checkedHunchIds: [], ...over,
});

export const stepOf = (over: Partial<IPathStep>): IPathStep => ({
  seq: 1, questionNo: 1, parentNo: null, question: 'Did the route change?', state: 'useful', answer: 'It did.',
  mark: 'lead', ...over,
});

export const debriefOf = (over: Partial<IDebrief>): IDebrief => ({
  caseId: 'mondaybus', title: 'The Monday bus', kind: 'mystery', status: 'solved', cause: 'A bazaar.',
  stats: {
    questions: 3, par: 4, deadEnds: 1, notCounted: 0, guesses: 0, hunches: 0, hunchesChecked: 0, hintsUsed: 0,
    hintsTotal: 3, wrongAnswers: 0, closeAnswers: 0, goodFound: 0, goodTotal: 0, score: 100,
  },
  path: [], hunches: [], shareSquares: ['noLead', 'lead', 'key'], shape: { branches: 2, depth: 2, note: 'Good.' },
  didWell: [], workOnNext: [], strongPath: [], lesson: null, goodQuestions: [], others: null, ...over,
});
