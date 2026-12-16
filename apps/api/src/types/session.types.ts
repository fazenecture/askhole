import type { AnswerStateTypes, CaseKindTypes, ICaseHint, IRubric } from './case.types.js';
import type { ClassifierTierTypes } from './classifier.types.js';

export enum SessionStatusTypes {
  Active = 'active',
  Solved = 'solved',
  GaveUp = 'gaveUp',
}

export enum GradeTypes {
  Solved = 'solved',
  Close = 'close',
  Wrong = 'wrong',
}

/** Sent next to the error message when the client has to react differently, not just show it. */
export enum ErrorCodeTypes {
  CaseOver = 'caseOver',
  QuestionCap = 'questionCap',
  NoHintsLeft = 'noHintsLeft',
  /** Every hint left points at something the player already found. Nothing is charged. */
  NoHintNeeded = 'noHintNeeded',
  NotOver = 'notOver',
  PlayerNotFound = 'playerNotFound',
}

export interface ISessionErrorReqObj {
  message: string;
  code?: ErrorCodeTypes;
}

/** One square of the share card, and how a question is coloured on the map. */
export enum QuestionMarkTypes {
  Key = 'key',
  Lead = 'lead',
  NoLead = 'noLead',
}

/** A session with the case it plays. Holds the hidden cause, so never send it as is. */
export interface ISessionRow {
  id: string;
  user_id: string;
  case_id: string;
  status: SessionStatusTypes;
  hints_used: number;
  wrong_answers: number;
  close_answers: number;
  score: number | null;
  title: string;
  kind: CaseKindTypes;
  par: number;
  observation: string;
  hidden_cause: string;
  rubric: IRubric;
  hints: ICaseHint[];
  ideal_path: string[];
  trap: string | null;
  rule: string | null;
  /** Lead facts in the case. For statements, the good questions to find. */
  good_total: number;
}

export interface ISessionLockRow {
  status: SessionStatusTypes;
  hints_used: number;
  hints_shown: number[];
  wrong_answers: number;
  close_answers: number;
}

export interface ISessionQuestionRow {
  id: string;
  seq: number;
  question_no: number | null;
  parent_no: number | null;
  raw_text: string;
  state: AnswerStateTypes;
  fact_id: string | null;
  answer_text: string | null;
  is_key: boolean | null;
}

export interface ISessionFactRow {
  fact_id: string;
  answer_text: string;
  short_fact: string;
  tests_words: string[];
}

export interface IHunchRow {
  id: string;
  hunch_text: string;
  checked_by_no: number | null;
}

export interface IOthersRow {
  solves: number;
  median_questions: number | null;
}

export interface IIdRow {
  id: string;
}

export interface IStartSessionReqObj {
  caseId: string;
  userId?: string;
  coachingOn: boolean;
}

export interface IInsertSessionReqObj {
  caseId: string;
  userId: string;
  coachingOn: boolean;
}

export interface ISessionReqObj {
  sessionId: string;
}

export interface IUserReqObj {
  userId: string;
}

export interface IAskQuestionReqObj extends ISessionReqObj {
  question: string;
  /** The counted question this one branches from. */
  parentNo: number | null;
}

export interface IQuestionReqObj extends ISessionReqObj {
  seq: number;
}

export interface IConcludeReqObj extends ISessionReqObj {
  conclusion: string;
}

export interface ISessionFactReqObj {
  caseId: string;
  factId: string;
}

export interface IInsertQuestionReqObj extends ISessionReqObj {
  seq: number;
  questionNo: number | null;
  parentNo: number | null;
  question: string;
  state: AnswerStateTypes;
  factId: string | null;
  tier: ClassifierTierTypes;
}

export interface IInsertHunchReqObj extends ISessionReqObj {
  hunchText: string;
}

export interface ICheckHunchesReqObj {
  hunchIds: string[];
  questionNo: number;
}

export interface IFlagReqObj {
  questionId: string;
}

export interface IEndSessionReqObj extends ISessionReqObj {
  status: SessionStatusTypes;
  score: number;
}

export interface IOthersReqObj {
  caseId: string;
}

export interface IStartedSession {
  sessionId: string;
  userId: string;
  caseId: string;
  status: SessionStatusTypes;
}

export interface IAnswer {
  seq: number;
  questionNo: number | null;
  parentNo: number | null;
  question: string;
  state: AnswerStateTypes;
  /** Pre written text from the case file. Null when no fact applies. */
  fact: { id: string; answer: string; shortFact: string } | null;
  /** Set on a repeat: the question that already revealed this fact. */
  repeatOfNo: number | null;
  /** Set on a guess: what was saved to the hunches. */
  hunch: { id: string; text: string } | null;
  checkedHunchIds: string[];
}

export interface IPickHintReqObj {
  hints: ICaseHint[];
  shown: number[];
  foundFactIds: string[];
}

export interface IShowHintReqObj {
  sessionId: string;
  hintIndex: number;
}

export interface IHint {
  hintNo: number;
  hint: string;
  hintsLeft: number;
}

export interface IGrade {
  result: GradeTypes;
  message: string;
}

export interface IConclusionResult extends IGrade {
  wrongAnswers: number;
  closeAnswers: number;
  /** Only once solved. */
  score: number | null;
}

export interface IEndedSession {
  status: SessionStatusTypes;
  score: number;
}

export interface IScoreReqObj {
  kind: CaseKindTypes;
  goodFound: number;
  goodTotal: number;
  questions: number;
  par: number;
  wrongAnswers: number;
  closeAnswers: number;
  guesses: number;
  hintsUsed: number;
  hunchesChecked: number;
}

export interface IHasKeywordReqObj {
  normText: string;
  keyword: string;
}

export interface IMatchGroupsReqObj {
  normText: string;
  groups: string[][];
}

export interface IGradeByRubricReqObj {
  conclusion: string;
  rubric: IRubric;
}

export interface IGraderPromptReqObj {
  kind: CaseKindTypes;
  observation: string;
  hiddenCause: string;
}

export interface IToGradeReqObj {
  choice: string;
}

export interface IHunchTextReqObj {
  question: string;
}

export interface IFindCheckedHunchesReqObj {
  hunches: IHunchRow[];
  testsWords: string[];
}

export interface IStateReqObj {
  state: AnswerStateTypes;
}

export interface IMarkReqObj {
  question: ISessionQuestionRow;
}

export interface IQuestionsReqObj {
  questions: ISessionQuestionRow[];
}

export interface IStatsReqObj {
  session: ISessionRow;
  questions: ISessionQuestionRow[];
  hunches: IHunchRow[];
}

export interface ISessionStats {
  questions: number;
  par: number;
  deadEnds: number;
  notCounted: number;
  guesses: number;
  hunches: number;
  hunchesChecked: number;
  hintsUsed: number;
  hintsTotal: number;
  wrongAnswers: number;
  closeAnswers: number;
  /** Distinct lead facts found. For statements, good questions asked. */
  goodFound: number;
  goodTotal: number;
  score: number;
}

export interface IFeedbackReqObj {
  kind: CaseKindTypes;
  solved: boolean;
  stats: ISessionStats;
  questions: ISessionQuestionRow[];
}

export interface IShape {
  branches: number;
  depth: number;
  note: string;
}

export interface IToOthersReqObj {
  row: IOthersRow;
}

export interface IOthers {
  solves: number;
  medianQuestions: number;
}

export interface IToDebriefReqObj extends IStatsReqObj {
  others: IOthersRow;
  goodQuestionRows: IGoodQuestionRow[];
}

export interface IGoodQuestionRow {
  fact_id: string;
  good_question: string | null;
  why: string | null;
  answer_text: string;
}

export interface IGoodQuestion {
  question: string;
  why: string;
  answer: string;
  /** The player's counted question that found it, or null when missed. */
  foundByNo: number | null;
  yourWording: string | null;
}

export interface ICaseIdReqObj {
  caseId: string;
}

export interface IPathStep {
  seq: number;
  questionNo: number | null;
  parentNo: number | null;
  question: string;
  state: AnswerStateTypes;
  answer: string | null;
  mark: QuestionMarkTypes | null;
}

export interface IDebrief {
  caseId: string;
  title: string;
  kind: CaseKindTypes;
  status: SessionStatusTypes;
  cause: string;
  stats: ISessionStats;
  path: IPathStep[];
  hunches: { text: string; checkedByNo: number | null }[];
  /** Spoiler free: one mark per counted question, in order. */
  shareSquares: QuestionMarkTypes[];
  shape: IShape;
  didWell: string[];
  workOnNext: string[];
  strongPath: string[];
  /** The point of the case, stated plainly. Null when the case has none (most mysteries). */
  lesson: { trap: string; rule: string } | null;
  /** Statement cases only: every good question, found or missed. Empty for mysteries. */
  goodQuestions: IGoodQuestion[];
  /** Null until enough people have solved the case. */
  others: IOthers | null;
}
