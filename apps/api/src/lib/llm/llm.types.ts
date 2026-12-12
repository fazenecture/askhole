export interface ILlmChooseReqObj {
  /** Stable per case, so providers can cache it. */
  system: string;
  user: string;
  /** The model must answer with exactly one of these. */
  options: string[];
}

export interface ILlmUsage {
  inputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  outputTokens: number;
}

export interface ILlmChooseResult {
  choice: string;
  usage: ILlmUsage;
}

/** The only surface the app knows about. Swap providers by writing another one of these. */
export interface ILlmAdapter {
  choose(req: ILlmChooseReqObj): Promise<ILlmChooseResult>;
}

/** The provider failed or declined. Nothing was decided, so nothing may be cached or counted. */
export class LlmUnavailableError extends Error {}
