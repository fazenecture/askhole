import type { AnswerState, IAnswer } from './api.types';

/** The API's limits (session.service.ts). It enforces them; we only use them to open the conclusion early. */
export const MAX_COUNTED_QUESTIONS = 25;
export const MAX_ATTEMPTS = 60;
export const MAX_QUESTION_LENGTH = 300;
export const MAX_CONCLUSION_LENGTH = 600;
const MIN_QUESTIONS_TO_CONCLUDE = 2;

export interface IHunch {
  id: string;
  text: string;
  checkedByNo: number | null;
}

/** One case in progress, as this browser knows it. */
export interface IPlay {
  version: 1;
  caseId: string;
  /** Null until the first thing that needs the API, so looking at a case doesn't start it. */
  sessionId: string | null;
  answers: IAnswer[];
  hints: string[];
  /** From the last hint taken: hints still useful. Before any hint, every hint is. */
  hintsLeft?: number;
  hunches: IHunch[];
  flaggedSeqs: number[];
  /** The counted question the next one branches from. */
  parentNo: number | null;
}

export interface IKnownFact {
  id: string;
  shortFact: string;
  questionNo: number;
}

interface IPlayReqObj {
  play: IPlay;
}

export const newPlay = ({ caseId }: { caseId: string }): IPlay => ({
  version: 1, caseId, sessionId: null, answers: [], hints: [], hunches: [], flaggedSeqs: [], parentNo: null,
});

export const isPlay = (value: unknown): value is IPlay => {
  const play = value as IPlay | null;
  return (
    !!play && play.version === 1 && typeof play.caseId === 'string' &&
    [play.answers, play.hints, play.hunches, play.flaggedSeqs].every(Array.isArray)
  );
};

export const addAnswer = ({ play, answer }: IPlayReqObj & { answer: IAnswer }): IPlay => {
  const hunches = play.hunches.map((h) =>
    answer.checkedHunchIds.includes(h.id) ? { ...h, checkedByNo: answer.questionNo } : h,
  );
  if (answer.hunch) hunches.push({ ...answer.hunch, checkedByNo: null });
  return { ...play, answers: [...play.answers, answer], hunches };
};

export const isCounted = ({ answer }: { answer: IAnswer }): boolean => answer.questionNo !== null;
export const countedAnswers = ({ play }: IPlayReqObj): IAnswer[] => play.answers.filter((answer) => isCounted({ answer }));
export const uncountedAnswers = ({ play }: IPlayReqObj): IAnswer[] =>
  play.answers.filter((answer) => !isCounted({ answer }));

/** Includes facts from repeats, in case the first answer got lost on the way to this browser. */
export const knownFacts = ({ play }: IPlayReqObj): IKnownFact[] => {
  const facts = new Map<string, IKnownFact>();
  for (const { fact, questionNo, repeatOfNo } of play.answers) {
    const no = questionNo ?? repeatOfNo;
    if (fact && no !== null && !facts.has(fact.id)) {
      facts.set(fact.id, { id: fact.id, shortFact: fact.shortFact, questionNo: no });
    }
  }
  return [...facts.values()];
};

export const canConclude = ({ play }: IPlayReqObj): boolean =>
  countedAnswers({ play }).length >= MIN_QUESTIONS_TO_CONCLUDE || play.answers.length >= MAX_ATTEMPTS;

export const isCapped = ({ play }: IPlayReqObj): boolean =>
  countedAnswers({ play }).length >= MAX_COUNTED_QUESTIONS || play.answers.length >= MAX_ATTEMPTS;

type CaseKind = 'mystery' | 'statement';

/** Statement cases: the good questions asked so far, counted once each. */
export const goodFound = ({ play }: IPlayReqObj): number =>
  new Set(play.answers.filter((a) => a.state === 'useful' && a.fact).map((a) => a.fact!.id)).size;

/** In statement cases a fair question is never told off: it just isn't one of the key ones. */
const STATEMENT_LINES: Partial<Record<AnswerState, string>> = {
  useful: "Good question. That's one of the questions that matter.",
  noLead: "Fair question, and here's the answer. It isn't one of the key ones for this case.",
  cantCheck: "This case doesn't cover that. No points lost. Try something you could look up or ask about.",
  tooBroad: 'Too broad. That asks for the verdict. Ask about one specific thing you could check. Not counted.',
};

/** How an answer reads in the panel under the question list. */
export const responseLine = ({ answer, kind }: { answer: IAnswer; kind: CaseKind }): string => {
  const statementLine = kind === 'statement' ? STATEMENT_LINES[answer.state] : undefined;
  if (statementLine) return statementLine;
  const lines: Record<AnswerState, string> = {
    useful: 'A lead. +1 fact',
    noLead: 'No lead, but it rules something out. +1 fact',
    tooBroad: 'Too broad. Narrow it to a group of people, a time, or a step. Not counted.',
    guess:
      "That's a guess, not a question. It's saved to your hunches. Now ask something that could check it. Not counted.",
    cantCheck: "Nobody can check that directly. Ask about something they could look up or see. Not counted.",
    repeat: `You already asked this${answer.repeatOfNo ? ` as Q${answer.repeatOfNo}` : ''}. Not counted.`,
  };
  return lines[answer.state];
};

export const uncountedLabel = ({ state, kind }: { state: AnswerState; kind: CaseKind }): string => {
  if (kind === 'statement' && state === 'cantCheck') return 'Not covered';
  return ({ useful: 'Lead', noLead: 'No lead', tooBroad: 'Too broad', guess: 'Guess', cantCheck: "Can't be checked", repeat: 'Repeat' })[state];
};

export const uncountedTip = ({ answer, kind }: { answer: IAnswer; kind: CaseKind }): string => {
  if (kind === 'statement' && answer.state === 'cantCheck') return "This case doesn't cover that. No points lost.";
  if (kind === 'statement' && answer.state === 'tooBroad') return 'Ask about one specific thing you could check.';
  if (answer.state === 'tooBroad') return 'Narrow it to who, when or where.';
  if (answer.state === 'guess') return 'Saved as a hunch. Ask what would prove it.';
  if (answer.state === 'repeat') return answer.repeatOfNo ? `Already answered as Q${answer.repeatOfNo}.` : 'Already answered.';
  return 'Ask about something someone can look up or see.';
};

export const coachLine = ({ play, canBranch, kind }: IPlayReqObj & { canBranch: boolean; kind: CaseKind }): string => {
  const counted = countedAnswers({ play });
  if (kind === 'statement') {
    if (!counted.length) return 'Think about what would have to be true for this to hold, and ask about that.';
    if (counted.at(-1)?.state === 'useful') return 'Good one. What else would someone sharp want to check?';
    return 'Look at the claim again: the numbers, the words, and who gains from saying it.';
  }
  const last = counted.at(-1);
  if (play.answers.filter((a) => a.state === 'guess').length >= 2) {
    return "You've guessed more than once. Split the problem first: who, when, where.";
  }
  if (!last) return "Don't guess the cause yet. Strong first questions split the problem into smaller pieces.";
  if (last.state === 'useful') {
    return canBranch
      ? 'Good lead. Tap it to branch, and ask what changed or what is different here.'
      : 'Good lead. Follow it up: ask what changed or what is different here.';
  }
  if (counted.some((a) => a.state === 'useful')) return 'Dead ends still count. They rule things out.';
  return 'Try splitting by who, when or where.';
};

/**
 * An extra line under an answer for moments worth marking. Never mentions key facts:
 * the browser isn't told which fact is key, and saying so would give the case away.
 */
export const milestoneLine = ({
  play, answer, par, kind, goodTotal,
}: IPlayReqObj & { answer: IAnswer; par: number; kind: CaseKind; goodTotal: number }): string | null => {
  const counted = countedAnswers({ play });
  const asked = counted.length;
  const checked = play.hunches.filter((h) => answer.checkedHunchIds.includes(h.id));
  if (checked.length === 1) return `This also checks your hunch: "${checked[0].text}".`;
  if (checked.length > 1) return `This also checks ${checked.length} of your hunches.`;
  if (isCounted({ answer }) && asked >= MAX_COUNTED_QUESTIONS - 3 && asked < MAX_COUNTED_QUESTIONS) {
    const left = MAX_COUNTED_QUESTIONS - asked;
    return `${left} ${left === 1 ? 'question' : 'questions'} left before this case closes.`;
  }
  if (kind === 'statement') {
    const found = goodFound({ play });
    if (answer.state === 'useful' && goodTotal && found === goodTotal) {
      return "You've asked every question that matters. Write your read of the real picture.";
    }
    return null;
  }
  if (isCounted({ answer }) && asked === par) return "That's par for this case. Each question from here costs a few points.";
  if (answer.state === 'useful' && counted.filter((a) => a.state === 'useful').length === 1) {
    return 'Your first lead. Follow it up before you open a new line.';
  }
  return null;
};
