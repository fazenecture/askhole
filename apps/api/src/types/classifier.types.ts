import type { AnswerStateTypes, CaseKindTypes } from './case.types.js';

export enum ClassifierTierTypes {
  Rules = 1,
  Cache = 2,
  Embedding = 3,
  Llm = 4,
}

export enum PhrasingSourceTypes {
  Seed = 'seed',
  Model = 'model',
}

export interface IClassifierCaseRow {
  id: string;
  kind: CaseKindTypes;
  observation: string;
}

/** Deliberately has no answer text: the classifier only ever sees ids and descriptions. */
export interface IClassifierFactRow {
  fact_id: string;
  description: string;
  is_lead: boolean;
  is_key: boolean;
}

export interface IFactMatchRow {
  fact_id: string;
  similarity: number;
}

export interface ICacheRow {
  state: AnswerStateTypes;
  fact_id: string | null;
}

export interface IPhrasingRow {
  fact_id: string;
  phrasing: string;
}

/** What a tier decides, before the repeat check. */
export interface IVerdict {
  state: AnswerStateTypes;
  factId: string | null;
}

export interface IClassifyResult extends IVerdict {
  tier: ClassifierTierTypes;
}

export interface IClassifyReqObj {
  caseId: string;
  question: string;
  revealedFactIds: string[];
}

export interface IClassifierCaseReqObj {
  caseId: string;
}

export interface INormTextReqObj {
  text: string;
}

export interface ICacheReqObj {
  caseId: string;
  normText: string;
}

export interface IInsertCacheReqObj extends ICacheReqObj {
  verdict: IVerdict;
}

export interface IFactMatchReqObj {
  caseId: string;
  embedding: number[];
}

export interface IRevealedPhrasingsReqObj {
  caseId: string;
  factIds: string[];
}

export interface IMatchRevealedReqObj {
  normText: string;
  phrasings: IPhrasingRow[];
}

export interface IInsertLearnedPhrasingReqObj {
  caseId: string;
  factId: string;
  phrasing: string;
  embedding: number[];
}

export interface IMatchRulesReqObj {
  normText: string;
  observation: string;
}

export interface IPickEmbeddingMatchReqObj {
  normText: string;
  matches: IFactMatchRow[];
  facts: IClassifierFactRow[];
}

export interface IFactVerdictReqObj {
  fact: IClassifierFactRow;
}

export interface IBuildPromptReqObj {
  kind: CaseKindTypes;
  observation: string;
  facts: IClassifierFactRow[];
}

export interface IToVerdictReqObj {
  match: string;
  facts: IClassifierFactRow[];
}

export interface IApplyRepeatReqObj {
  verdict: IVerdict;
  tier: ClassifierTierTypes;
  revealedFactIds: string[];
}
