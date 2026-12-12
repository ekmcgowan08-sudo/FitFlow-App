import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from './client';
import { saveSession, loadSession } from './session';
import type { AuthUser, TokenPair } from './types';

const USER: AuthUser = { id: 'user-1', email: 'member@fitflow.example' };
const TOKENS: TokenPair = {
  accessToken: 'access-1',
  refreshToken: 'refresh-1',
  tokenType: 'Bearer',
  accessTokenExpiresIn: 900,
  refreshTokenExpiresAt: new Date(Date.now() + 1000).toISOString(),
};

function jsonResponse(status: number, body?: unknown) {
  return new Response(body !== undefined ? JSON.stringify(body) : undefined, {
    status,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
  });
}

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  // client.ts navigates with `window.location.href = '/login'` on an
  // unrecoverable 401 - jsdom doesn't implement real navigation (it logs
  // "Not implemented: navigation" but doesn't throw), so this stub both
  // silences that noise and gives the assertions below something real to
  // check instead of jsdom's always-unchanged default href.
  vi.stubGlobal('location', { href: '' });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('apiFetch', () => {
  it('sends no Authorization header when there is no session', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { ok: true }));
    vi.stubGlobal('fetch', fetchMock);

    await apiFetch('/v1/healthz');

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.Authorization).toBeUndefined();
  });

  it('sends the stored access token as a Bearer header when a session exists', async () => {
    saveSession(TOKENS, USER);
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { ok: true }));
    vi.stubGlobal('fetch', fetchMock);

    await apiFetch('/v1/users/me');

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.Authorization).toBe('Bearer access-1');
  });

  it('omits undefined query values but serializes the rest', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, {}));
    vi.stubGlobal('fetch', fetchMock);

    await apiFetch('/v1/goals', { query: { status: 'active', page: 2, category: undefined } });

    const [url] = fetchMock.mock.calls[0];
    const parsed = new URL(url);
    expect(parsed.searchParams.get('status')).toBe('active');
    expect(parsed.searchParams.get('page')).toBe('2');
    expect(parsed.searchParams.has('category')).toBe(false);
  });

  it('returns undefined for a 204 response without reading a body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(204));
    vi.stubGlobal('fetch', fetchMock);

    const result = await apiFetch('/v1/goals/goal-1');

    expect(result).toBeUndefined();
  });

  it('throws an ApiError carrying the API error shape on a non-401 failure', async () => {
    saveSession(TOKENS, USER);
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(400, { error: { code: 'VALIDATION_ERROR', message: 'bad input', details: { fieldErrors: { email: ['invalid'] } } } }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiFetch('/v1/goals', { method: 'POST', body: {} })).rejects.toMatchObject({
      name: 'ApiError',
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'bad input',
      fieldErrors: { email: ['invalid'] },
    });
  });

  it('on a 401, refreshes once and transparently retries the original request', async () => {
    saveSession(TOKENS, USER);
    const fetchMock = vi
      .fn()
      // Original request -> 401
      .mockResolvedValueOnce(jsonResponse(401, { error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }))
      // Refresh call -> new tokens
      .mockResolvedValueOnce(
        jsonResponse(200, { accessToken: 'access-2', refreshToken: 'refresh-2', tokenType: 'Bearer', accessTokenExpiresIn: 900, refreshTokenExpiresAt: TOKENS.refreshTokenExpiresAt }),
      )
      // Retried original request -> succeeds
      .mockResolvedValueOnce(jsonResponse(200, { id: 'goal-1' }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await apiFetch('/v1/goals/goal-1');

    expect(result).toEqual({ id: 'goal-1' });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    // The retried request (3rd call) carries the newly-refreshed token.
    const retryInit = fetchMock.mock.calls[2][1];
    expect(retryInit.headers.Authorization).toBe('Bearer access-2');
    expect(loadSession()?.accessToken).toBe('access-2');
  });

  it('clears the session and redirects to /login when the refresh itself fails', async () => {
    saveSession(TOKENS, USER);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(401, { error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }))
      // Refresh call itself fails (expired/reused refresh token).
      .mockResolvedValueOnce(jsonResponse(401, { error: { code: 'UNAUTHORIZED', message: 'Refresh token has expired' } }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiFetch('/v1/goals/goal-1')).rejects.toMatchObject({ name: 'ApiError', status: 401 });

    expect(loadSession()).toBeNull();
    expect(window.location.href).toBe('/login');
  });

  it('dedupes concurrent refreshes: two simultaneous 401s trigger only one /auth/refresh call', async () => {
    saveSession(TOKENS, USER);
    let refreshCalls = 0;
    const fetchMock = vi.fn((url: string, init: RequestInit) => {
      if (url.includes('/auth/refresh')) {
        refreshCalls += 1;
        return Promise.resolve(
          jsonResponse(200, {
            accessToken: 'access-2',
            refreshToken: 'refresh-2',
            tokenType: 'Bearer',
            accessTokenExpiresIn: 900,
            refreshTokenExpiresAt: TOKENS.refreshTokenExpiresAt,
          }),
        );
      }
      // Every /v1/goals/* call 401s unless it already carries the
      // post-refresh token - i.e. only a retried call succeeds.
      const auth = (init.headers as Record<string, string>).Authorization;
      if (auth === 'Bearer access-2') {
        return Promise.resolve(jsonResponse(200, { ok: true }));
      }
      return Promise.resolve(jsonResponse(401, { error: { code: 'UNAUTHORIZED', message: 'x' } }));
    });
    vi.stubGlobal('fetch', fetchMock);

    const [a, b] = await Promise.all([apiFetch('/v1/goals/goal-1'), apiFetch('/v1/goals/goal-2')]);

    expect(a).toEqual({ ok: true });
    expect(b).toEqual({ ok: true });
    expect(refreshCalls).toBe(1);
  });
});
