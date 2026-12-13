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

  it('surfaces the error without refreshing again when the retried request is still rejected', async () => {
    let eventsAttempts = 0;
    let refreshCalls = 0;
    server.use(
      http.get('/api/events', () => {
        eventsAttempts += 1;
        return expiredResponse();
      }),
      http.post('/api/auth/refresh', () => {
        refreshCalls += 1;
        return HttpResponse.json(refreshedSession);
      }),
    );
    const client = createApiClient({ refresh, onRefreshed: vi.fn(), onSessionEnded: vi.fn() });
    client.setAccessToken('expired-token');

    const error = await client.getJson('/api/events').catch((caught: unknown) => caught);

    expect({ error, refreshCalls, eventsAttempts }).toEqual({
      error: expect.objectContaining({ status: 401, code: 'SESSION_EXPIRED' }),
      refreshCalls: 1,
      eventsAttempts: 2,
    });
  });

  it('surfaces a network error during the refresh without ending the session', async () => {
    server.use(
      http.get('/api/events', () => expiredResponse()),
      http.post('/api/auth/refresh', () => HttpResponse.error()),
    );
    const onSessionEnded = vi.fn();
    const client = createApiClient({ refresh, onRefreshed: vi.fn(), onSessionEnded });
    client.setAccessToken('expired-token');

    const error = await client.getJson('/api/events').catch((caught: unknown) => caught);

    expect({ error, onSessionEndedCalls: onSessionEnded.mock.calls.length }).toEqual({
      error: expect.objectContaining({ code: 'NETWORK_ERROR' }),
      onSessionEndedCalls: 0,
    });
  });

  it('posts a JSON body with the bearer token and retries once with a fresh token after an expired one', async () => {
    const seen: { authorization: string; body: unknown }[] = [];
    server.use(
      http.post('/api/events/event-1/book', async ({ request }) => {
        const authorization = request.headers.get('Authorization') ?? '';
        seen.push({ authorization, body: await request.json() });
        return authorization === 'Bearer fresh-token' ? HttpResponse.json({ id: 'booking-1' }, { status: 201 }) : expiredResponse();
      }),
      http.post('/api/auth/refresh', () => HttpResponse.json(refreshedSession)),
    );
    const client = createApiClient({ refresh, onRefreshed: vi.fn(), onSessionEnded: vi.fn() });
    client.setAccessToken('expired-token');

    const result = await client.postJson('/api/events/event-1/book', { tickets: 2 });

    expect({ result, seen }).toEqual({
      result: { id: 'booking-1' },
      seen: [
        { authorization: 'Bearer expired-token', body: { tickets: 2 } },
        { authorization: 'Bearer fresh-token', body: { tickets: 2 } },
      ],
    });
  });

  it('puts a JSON body with the bearer token', async () => {
    let seen: { method: string; authorization: string | null; body: unknown } | undefined;
    server.use(
      http.put('/api/events/event-1', async ({ request }) => {
        seen = { method: request.method, authorization: request.headers.get('Authorization'), body: await request.json() };
        return HttpResponse.json({ id: 'event-1' });
      }),
    );
    const client = createApiClient({ refresh, onRefreshed: vi.fn(), onSessionEnded: vi.fn() });
    client.setAccessToken('access-token');

    const result = await client.putJson('/api/events/event-1', { name: 'Renamed' });

    expect({ result, seen }).toEqual({
      result: { id: 'event-1' },
      seen: { method: 'PUT', authorization: 'Bearer access-token', body: { name: 'Renamed' } },
    });
  });

  it('deletes with the bearer token and accepts an empty 204 response, retrying once after an expired token', async () => {
    const seenAuthorization: string[] = [];
    server.use(
      http.delete('/api/events/event-1', ({ request }) => {
        const authorization = request.headers.get('Authorization') ?? '';
        seenAuthorization.push(authorization);
        return authorization === 'Bearer fresh-token' ? new HttpResponse(null, { status: 204 }) : expiredResponse();
      }),
      http.post('/api/auth/refresh', () => HttpResponse.json(refreshedSession)),
    );
    const client = createApiClient({ refresh, onRefreshed: vi.fn(), onSessionEnded: vi.fn() });
    client.setAccessToken('expired-token');

    await expect(client.deleteResource('/api/events/event-1')).resolves.toBeUndefined();

    expect(seenAuthorization).toEqual(['Bearer expired-token', 'Bearer fresh-token']);
  });
});
