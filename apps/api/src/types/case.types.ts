export enum CaseCategoryTypes {
  DailyLife = 'dailyLife',
  Product = 'product',
  Trading = 'trading',
  Business = 'business',
  Work = 'work',
  Money = 'money',
  Shopping = 'shopping',
}

/** A mystery asks why something odd happens. A statement asks what is really behind something someone said. */
export enum CaseKindTypes {
  Mystery = 'mystery',
  Statement = 'statement',
}

export enum DifficultyTypes {
  Easy = 'easy',
  Medium = 'medium',
  Hard = 'hard',
}

export enum AnswerStateTypes {
  Useful = 'useful',
  NoLead = 'noLead',
  TooBroad = 'tooBroad',
  Guess = 'guess',
  CantCheck = 'cantCheck',
  Repeat = 'repeat',
}

export interface IRubric {
  solve: string[][];
  partial: string[][];
  partialMessage: string;
}

export interface ICaseFactFile {
  id: string;
  description: string;
  answer: string;
  shortFact: string;
  isLead: boolean;
  isKey: boolean;
  /** Statement cases: on every lead fact, the question a sharp person would ask to find it. */
  goodQuestion?: string;
  /** Statement cases: on every lead fact, one line on why the question matters. */
  why?: string;
  tests: string[];
  phrasings: string[];
}

export interface ICaseFile {
  id: string;
  title: string;
  kind: CaseKindTypes;
  category: CaseCategoryTypes;
  difficulty: DifficultyTypes;
  par: number;
  observation: string;
  roleLine: string;
  shortLabel: string;
  /** Statement cases: the trap the claim sets, and a rule to reuse. Shown first in the debrief. */
  trap?: string;
  rule?: string;
  hiddenCause: string;
  rubric: IRubric;
  hints: ICaseHint[];
  idealPath: string[];
  published: boolean;
  facts: ICaseFactFile[];
}

/** A nudge toward one fact. It is skipped once the player has found that fact. */
export interface ICaseHint {
  text: string;
  factId: string;
}

export interface ICaseRow {
  id: string;
  title: string;
  kind: CaseKindTypes;
  category: CaseCategoryTypes;
  difficulty: DifficultyTypes;
  par: number;
  observation: string;
  role_line: string;
  short_label: string;
  hidden_cause: string;
  trap: string | null;
  rule: string | null;
  rubric: IRubric;
  hints: ICaseHint[];
  ideal_path: string[];
  is_published: boolean;
  /** Counted from the lead facts when read for players; absent on write. */
  good_total?: number;
}

export interface IPublicCase {
  id: string;
  title: string;
  kind: CaseKindTypes;
  category: CaseCategoryTypes;
  difficulty: DifficultyTypes;
  par: number;
  observation: string;
  roleLine: string;
  shortLabel: string;
  hintCount: number;
  /** How many good questions the case holds. */
  goodTotal: number;
}

export interface ICaseReqObj {
  caseId: string;
}

export interface ICaseFileReqObj {
  caseFile: ICaseFile;
}

export interface IInsertFactReqObj {
  caseId: string;
  fact: ICaseFactFile;
  sortOrder: number;
}

export interface IInsertPhrasingReqObj {
  caseId: string;
  factId: string;
  phrasing: string;
  embedding: number[];
}

export interface IDeleteFactsReqObj {
  caseId: string;
  keepFactIds: string[];
}

export interface IParseCaseFileReqObj {
  raw: unknown;
}

export interface IToPublicCaseReqObj {
  row: ICaseRow;
}
