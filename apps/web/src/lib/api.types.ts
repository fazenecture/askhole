/**
 * The API's own types, so the two can't drift apart. Types only: nothing from apps/api is bundled.
 * JSON has no enums, so each enum becomes the union of its values.
 */
import type { IPublicCase as IApiCase } from '../../../api/src/types/case.types';
import type {
  ErrorCodeTypes,
  IAnswer as IApiAnswer,
  IConclusionResult as IApiConclusion,
  IDebrief as IApiDebrief,
  IEndedSession as IApiEndedSession,
  IHint as IApiHint,
  IStartedSession as IApiStartedSession,
} from '../../../api/src/types/session.types';

type Wire<T> = T extends string
  ? `${T}`
  : T extends (infer Item)[]
    ? Wire<Item>[]
    : T extends object
      ? { [Key in keyof T]: Wire<T[Key]> }
      : T;

export type ICase = Wire<IApiCase>;
export type IAnswer = Wire<IApiAnswer>;
export type IConclusion = Wire<IApiConclusion>;
export type IDebrief = Wire<IApiDebrief>;
export type IEndedSession = Wire<IApiEndedSession>;
export type IHint = Wire<IApiHint>;
export type IStartedSession = Wire<IApiStartedSession>;
export type IPathStep = IDebrief['path'][number];
export type AnswerState = IAnswer['state'];
export type QuestionMark = IDebrief['shareSquares'][number];
export type ErrorCode = `${ErrorCodeTypes}`;
