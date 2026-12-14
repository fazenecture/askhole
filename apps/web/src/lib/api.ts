import type {
  ErrorCode, IAnswer, ICase, IConclusion, IDebrief, IEndedSession, IHint, IStartedSession,
} from './api.types';
import { loadUserId, saveUserId } from './storage';

export enum ApiErrorTypes {
  RateLimited = 'rateLimited',
  QuestionCap = 'questionCap',
  CaseOver = 'caseOver',
  NotOver = 'notOver',
  NoHintsLeft = 'noHintsLeft',
  NoHintNeeded = 'noHintNeeded',
  ModelUnavailable = 'modelUnavailable',
  NotFound = 'notFound',
  BadInput = 'badInput',
  Offline = 'offline',
  Server = 'server',
}

interface IApiErrorReqObj {
  type: ApiErrorTypes;
  message: string;
  code?: ErrorCode;
}

/** Every failed call ends up as one of these. The message is always fit to show to a player. */
export class ApiError extends Error {
  readonly type: ApiErrorTypes;
  readonly code?: ErrorCode;

  constructor({ type, message, code }: IApiErrorReqObj) {
    super(message);
    this.type = type;
    this.code = code;
  }
}

interface IRequestReqObj {
  method: 'GET' | 'POST';
  path: string;
  body?: unknown;
}

interface IToApiErrorReqObj {
  status: number;
  body: unknown;
}

interface ISessionReqObj {
  sessionId: string;
}

/** Claude can take a few tries on the server, so this is longer than any answer should need. */
const TIMEOUT_MS = 45_000;

const FRIENDLY: Record<ApiErrorTypes, string> = {
  [ApiErrorTypes.RateLimited]: "You're going very fast. Take a breath and try again in a minute.",
  [ApiErrorTypes.QuestionCap]: "That's the most questions one case allows. Write your conclusion or give up.",
  [ApiErrorTypes.CaseOver]: 'This case is already finished. Your debrief is ready.',
  [ApiErrorTypes.NotOver]: "This case isn't finished yet. Solve it or give up to see the debrief.",
  [ApiErrorTypes.NoHintsLeft]: "You've used every hint for this case.",
  [ApiErrorTypes.NoHintNeeded]: "You've already found what the hints point to. No points taken. Try writing your conclusion.",
  [ApiErrorTypes.ModelUnavailable]:
    "We couldn't check that just now. It wasn't counted and cost you nothing. Try again in a moment.",
  [ApiErrorTypes.NotFound]: "We couldn't find that. It may have been removed.",
  [ApiErrorTypes.BadInput]: "That didn't go through. Check what you wrote and try again.",
  [ApiErrorTypes.Offline]: "We can't reach Askhole right now. Check your connection and try again.",
  [ApiErrorTypes.Server]: 'Something went wrong on our side. Please try again.',
};

/** Here the server's message says more than ours, such as how long to wait or which limit was hit. */
const SERVER_KNOWS_BEST = [ApiErrorTypes.RateLimited, ApiErrorTypes.QuestionCap];

const CODE_TYPES: Partial<Record<ErrorCode, ApiErrorTypes>> = {
  caseOver: ApiErrorTypes.CaseOver,
  questionCap: ApiErrorTypes.QuestionCap,
  noHintsLeft: ApiErrorTypes.NoHintsLeft,
  noHintNeeded: ApiErrorTypes.NoHintNeeded,
  notOver: ApiErrorTypes.NotOver,
};

const STATUS_TYPES: Record<number, ApiErrorTypes> = {
  400: ApiErrorTypes.BadInput,
  404: ApiErrorTypes.NotFound,
  409: ApiErrorTypes.CaseOver,
  429: ApiErrorTypes.RateLimited,
  503: ApiErrorTypes.ModelUnavailable,
};

export const toApiError = ({ status, body }: IToApiErrorReqObj): ApiError => {
  const { error, code } = (body && typeof body === 'object' ? body : {}) as { error?: unknown; code?: ErrorCode };
  const type = (code && CODE_TYPES[code]) ?? STATUS_TYPES[status] ?? ApiErrorTypes.Server;
  const useServer = SERVER_KNOWS_BEST.includes(type) && typeof error === 'string' && error !== '';
  return new ApiError({ type, code, message: useServer ? error : FRIENDLY[type] });
};

/** Turns anything thrown into something we can show. */
export const asApiError = ({ err }: { err: unknown }): ApiError => {
  if (err instanceof ApiError) return err;
  console.error(err);
  return new ApiError({ type: ApiErrorTypes.Server, message: FRIENDLY[ApiErrorTypes.Server] });
};

const readApiUrl = (): string => {
  const url = process.env.NEXT_PUBLIC_API_URL;
  if (url) return url.replace(/\/+$/, '');
  if (process.env.NODE_ENV === 'production') throw new Error('NEXT_PUBLIC_API_URL is not set');
  return 'http://localhost:4000';
};
const API_URL = readApiUrl();

const request = async <T>({ method, path, body }: IRequestReqObj): Promise<T> => {
  let res: Response;
  let json: unknown;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // A proxy in the way may answer with HTML. The status still tells us enough.
    json = await res.json().catch(() => null);
  } catch {
    throw new ApiError({ type: ApiErrorTypes.Offline, message: FRIENDLY[ApiErrorTypes.Offline] });
  }
  if (!res.ok || json === null) throw toApiError({ status: res.ok ? 500 : res.status, body: json });
  return json as T;
};

const sessionPath = ({ sessionId }: ISessionReqObj): string => `/sessions/${encodeURIComponent(sessionId)}`;

/** The only place the web app talks to the API. */
export const api = {
  async fetchCases(): Promise<ICase[]> {
    return (await request<{ cases: ICase[] }>({ method: 'GET', path: '/cases' })).cases;
  },

  async fetchCase({ caseId }: { caseId: string }): Promise<ICase> {
    return (await request<{ case: ICase }>({ method: 'GET', path: `/cases/${encodeURIComponent(caseId)}` })).case;
  },

  /** Starts as the player this browser already knows, and remembers the player when there was none. */
  async startSession({ caseId, coachingOn }: { caseId: string; coachingOn: boolean }): Promise<IStartedSession> {
    const start = async ({ userId }: { userId: string | null }): Promise<IStartedSession> => {
      const { session } = await request<{ session: IStartedSession }>({
        method: 'POST',
        path: `/cases/${encodeURIComponent(caseId)}/sessions`,
        body: { coachingOn, ...(userId ? { userId } : {}) },
      });
      saveUserId({ userId: session.userId });
      return session;
    };
    const userId = loadUserId();
    try {
      return await start({ userId });
    } catch (err) {
      // The stored player no longer exists, so begin again as a new one.
      if (!userId || !(err instanceof ApiError) || err.code !== 'playerNotFound') throw err;
      saveUserId({ userId: null });
      return start({ userId: null });
    }
  },

  async askQuestion({
    sessionId, question, parentNo,
  }: ISessionReqObj & { question: string; parentNo: number | null }): Promise<IAnswer> {
    const path = `${sessionPath({ sessionId })}/questions`;
    return (await request<{ answer: IAnswer }>({ method: 'POST', path, body: { question, parentNo } })).answer;
  },

  /** Returns the thank you line to show. */
  async flagAnswer({ sessionId, seq }: ISessionReqObj & { seq: number }): Promise<string> {
    const path = `${sessionPath({ sessionId })}/questions/${seq}/flag`;
    return (await request<{ message: string }>({ method: 'POST', path })).message;
  },

  /** Never repeats something the player already found; the server skips those hints. */
  async takeHint({ sessionId }: ISessionReqObj): Promise<IHint> {
    return (await request<{ hint: IHint }>({ method: 'POST', path: `${sessionPath({ sessionId })}/hints` })).hint;
  },

  async conclude({ sessionId, conclusion }: ISessionReqObj & { conclusion: string }): Promise<IConclusion> {
    const path = `${sessionPath({ sessionId })}/conclusions`;
    return (await request<{ conclusion: IConclusion }>({ method: 'POST', path, body: { conclusion } })).conclusion;
  },

  async giveUp({ sessionId }: ISessionReqObj): Promise<IEndedSession> {
    const path = `${sessionPath({ sessionId })}/give-up`;
    return (await request<{ session: IEndedSession }>({ method: 'POST', path })).session;
  },

  async fetchDebrief({ sessionId }: ISessionReqObj): Promise<IDebrief> {
    const path = `${sessionPath({ sessionId })}/debrief`;
    return (await request<{ debrief: IDebrief }>({ method: 'GET', path })).debrief;
  },
};
