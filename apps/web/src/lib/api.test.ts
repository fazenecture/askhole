import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiErrorTypes, toApiError } from './api';

const USER_KEY = 'askhole.userId';
const fetchMock = vi.fn<typeof fetch>();
let stored: Map<string, string>;

const reply = ({ status = 200, body }: { status?: number; body: unknown }): Response =>
  new Response(JSON.stringify(body), { status });
const sentBody = ({ call }: { call: number }): unknown => JSON.parse(String(fetchMock.mock.calls[call][1]?.body));

beforeEach(() => {
  stored = new Map();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
});

describe('errors', () => {
  it.each([
    [429, {}, ApiErrorTypes.RateLimited],
    [503, {}, ApiErrorTypes.ModelUnavailable],
    [409, { code: 'caseOver' }, ApiErrorTypes.CaseOver],
    [409, { code: 'questionCap' }, ApiErrorTypes.QuestionCap],
    [409, { code: 'noHintsLeft' }, ApiErrorTypes.NoHintsLeft],
    [409, { code: 'notOver' }, ApiErrorTypes.NotOver],
    [404, {}, ApiErrorTypes.NotFound],
    [400, {}, ApiErrorTypes.BadInput],
    [500, {}, ApiErrorTypes.Server],
    [502, null, ApiErrorTypes.Server],
  ])('%i %j becomes %s', (status, body, type) => {
    const error = toApiError({ status, body });
    expect(error.type).toBe(type);
    expect(error.message.length).toBeGreaterThan(10);
  });

  it('keeps the server message where it knows more', () => {
    const body = { error: 'Too many tries in a row. Try again in a minute.' };
    expect(toApiError({ status: 429, body }).message).toBe(body.error);
    expect(toApiError({ status: 500, body: { error: 'stack trace' } }).message).not.toContain('stack');
  });

  it('is offline when the API cannot be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(api.fetchCases()).rejects.toMatchObject({ type: ApiErrorTypes.Offline });
  });

  it('survives an error page that is not JSON', async () => {
    fetchMock.mockResolvedValue(new Response('<html>Bad gateway</html>', { status: 502 }));
    await expect(api.fetchCases()).rejects.toMatchObject({ type: ApiErrorTypes.Server });
  });
});

describe('the anonymous player', () => {
  const session = { sessionId: 's', userId: 'u1', caseId: 'bus', status: 'active' };

  it('is remembered from the first case and sent with the next', async () => {
    fetchMock.mockImplementation(async () => reply({ status: 201, body: { session } }));
    await api.startSession({ caseId: 'bus', coachingOn: true });
    expect(sentBody({ call: 0 })).toEqual({ coachingOn: true });
    expect(stored.get(USER_KEY)).toBe('u1');
    await api.startSession({ caseId: 'bus', coachingOn: false });
    expect(sentBody({ call: 1 })).toEqual({ coachingOn: false, userId: 'u1' });
  });

  it('starts over when the API no longer knows them', async () => {
    stored.set(USER_KEY, 'gone');
    fetchMock
      .mockResolvedValueOnce(reply({ status: 404, body: { error: 'Player not found', code: 'playerNotFound' } }))
      .mockResolvedValueOnce(reply({ status: 201, body: { session } }));
    expect(await api.startSession({ caseId: 'bus', coachingOn: false })).toEqual(session);
    expect(sentBody({ call: 1 })).toEqual({ coachingOn: false });
    expect(stored.get(USER_KEY)).toBe('u1');
  });

  it('is kept through any other failure', async () => {
    stored.set(USER_KEY, 'u1');
    fetchMock.mockResolvedValue(reply({ status: 429, body: {} }));
    await expect(api.startSession({ caseId: 'bus', coachingOn: false })).rejects.toMatchObject({ type: ApiErrorTypes.RateLimited });
    expect(stored.get(USER_KEY)).toBe('u1');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
