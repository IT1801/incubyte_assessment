import { delay, http, HttpResponse, type JsonBodyType } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { server } from '../../test/msw-server';
import { createApiClient } from './api-client';
import { refresh } from './auth-api';
import type { AuthSession } from './types';

const refreshedSession: AuthSession = {
  accessToken: 'fresh-token',
  user: { id: 'user-1', name: 'Ana Silva', email: 'ana@example.com', role: 'user' },
};

const expiredResponse = () =>
  HttpResponse.json({ error: { code: 'SESSION_EXPIRED', message: 'Your session has expired.' } }, { status: 401 });

function protectedResource(url: string, data: JsonBodyType, seenAuthorization: string[]) {
  return http.get(url, ({ request }) => {
    const authorization = request.headers.get('Authorization') ?? '';
    seenAuthorization.push(authorization);
    return authorization === 'Bearer fresh-token' ? HttpResponse.json(data) : expiredResponse();
  });
}

describe('api-client', () => {
  it('refreshes once for concurrent requests rejected with an expired token and retries each exactly once', async () => {
    const seenEventsAuthorization: string[] = [];
    const seenOtherAuthorization: string[] = [];
    let refreshCalls = 0;
    server.use(
      protectedResource('/api/events', [{ id: 'event-1' }], seenEventsAuthorization),
      protectedResource('/api/other', { other: true }, seenOtherAuthorization),
      http.post('/api/auth/refresh', async () => {
        refreshCalls += 1;
        await delay(20);
        return HttpResponse.json(refreshedSession);
      }),
    );
    const onRefreshed = vi.fn();
    const onSessionEnded = vi.fn();
    const client = createApiClient({ refresh, onRefreshed, onSessionEnded });
    client.setAccessToken('expired-token');

    const results = await Promise.all([client.getJson('/api/events'), client.getJson('/api/other')]);
    const later = await client.getJson('/api/events');

    expect({
      results,
      later,
      refreshCalls,
      seenAuthorization: { '/api/events': seenEventsAuthorization, '/api/other': seenOtherAuthorization },
      onRefreshedCalls: onRefreshed.mock.calls,
      onSessionEndedCalls: onSessionEnded.mock.calls.length,
    }).toEqual({
      results: [[{ id: 'event-1' }], { other: true }],
      later: [{ id: 'event-1' }],
      refreshCalls: 1,
      seenAuthorization: {
        '/api/events': ['Bearer expired-token', 'Bearer fresh-token', 'Bearer fresh-token'],
        '/api/other': ['Bearer expired-token', 'Bearer fresh-token'],
      },
      onRefreshedCalls: [[refreshedSession]],
      onSessionEndedCalls: 0,
    });
  });
});
