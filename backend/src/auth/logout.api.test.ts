import { createHash } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createApp } from '../app.js';
import { parseConfig } from '../config.js';
import { createDb } from '../db/client.js';
import { refreshTokens } from './auth.tables.js';
import { fixedClock } from '../shared/clock.js';

const { db, pool } = createDb(TEST_DATABASE_URL);
const config = parseConfig({ DATABASE_URL: TEST_DATABASE_URL, JWT_SECRET: 'test-secret-'.padEnd(32, 'x') });
const signInTime = new Date('2026-03-01T10:00:00Z');
const ONE_HOUR_MS = 60 * 60 * 1000;

function appAt(clockTime: Date) {
  return createApp({ db, clock: fixedClock(clockTime), config });
}

function refreshCookieFrom(response: request.Response): string | undefined {
  return response.get('Set-Cookie')?.find((cookie) => cookie.startsWith('refresh_token='));
}

function refreshTokenValueFrom(response: request.Response): string {
  const [nameAndValue = ''] = refreshCookieFrom(response)?.split(';') ?? [];
  return decodeURIComponent(nameAndValue.slice('refresh_token='.length));
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function clearedRefreshCookieChecks(response: request.Response, respondedAt: Date) {
  const clearingCookie = refreshCookieFrom(response) ?? '';
  const attributes = clearingCookie.split(';').map((part) => part.trim());
  const expiresAttribute = attributes.find((part) => part.startsWith('Expires=')) ?? '';
  const expiresAt = new Date(expiresAttribute.slice('Expires='.length));
  return {
    status: response.status,
    valueIsEmpty: /^refresh_token=;/.test(clearingCookie),
    expiresNoLaterThanResponse: expiresAt.getTime() <= respondedAt.getTime(),
    path: attributes.includes('Path=/api/auth'),
    httpOnly: attributes.includes('HttpOnly'),
    secure: attributes.includes('Secure'),
    sameSiteStrict: attributes.includes('SameSite=Strict'),
  };
}

const CLEARED_REFRESH_COOKIE = {
  status: 204,
  valueIsEmpty: true,
  expiresNoLaterThanResponse: true,
  path: true,
  httpOnly: true,
  secure: true,
  sameSiteStrict: true,
};

async function storedTokenStates() {
  const rows = await db.select().from(refreshTokens);
  return rows.map(({ tokenHash, revokedAt, rotatedAt }) => ({ tokenHash, revokedAt, rotatedAt }));
}

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await pool.end();
});

describe('POST /api/auth/logout', () => {
  it('revokes the current refresh token so a later refresh with it is rejected as an expired session', async () => {
    const registered = await request(appAt(signInTime))
      .post('/api/auth/register')
      .send({ name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' });
    const refreshToken = refreshTokenValueFrom(registered);
    const sessionCookie = `refresh_token=${refreshToken}`;
    const logoutTime = new Date(signInTime.getTime() + ONE_HOUR_MS);

    const logout = await request(appAt(logoutTime)).post('/api/auth/logout').set('Cookie', sessionCookie);
    const tokensAfterLogout = await storedTokenStates();
    const laterRefresh = await request(appAt(new Date(logoutTime.getTime() + ONE_HOUR_MS)))
      .post('/api/auth/refresh')
      .set('Cookie', sessionCookie);
    const tokensAfterRejectedRefresh = await storedTokenStates();

    const revokedByLogoutOnly = [{ tokenHash: sha256(refreshToken), revokedAt: logoutTime, rotatedAt: null }];
    expect({
      logout: { status: logout.status, body: logout.body },
      tokensAfterLogout,
      laterRefresh: {
        status: laterRefresh.status,
        body: laterRefresh.body,
        refreshTokenIssued: refreshTokenValueFrom(laterRefresh) !== '',
      },
      tokensAfterRejectedRefresh,
    }).toEqual({
      logout: { status: 204, body: {} },
      tokensAfterLogout: revokedByLogoutOnly,
      laterRefresh: {
        status: 401,
        body: { error: { code: 'SESSION_EXPIRED', message: 'Please sign in to continue.' } },
        refreshTokenIssued: false,
      },
      tokensAfterRejectedRefresh: revokedByLogoutOnly,
    });
  });

  it('clears the refresh-token cookie with the same attributes it was issued with so the browser drops it', async () => {
    const registered = await request(appAt(signInTime))
      .post('/api/auth/register')
      .send({ name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' });
    const logoutTime = new Date(signInTime.getTime() + ONE_HOUR_MS);

    const logout = await request(appAt(logoutTime))
      .post('/api/auth/logout')
      .set('Cookie', `refresh_token=${refreshTokenValueFrom(registered)}`);

    expect(clearedRefreshCookieChecks(logout, logoutTime)).toEqual(CLEARED_REFRESH_COOKIE);
  });

  it("revokes only the logged-out session, leaving the same user's other sessions and other users signed in", async () => {
    const anaRegistered = await request(appAt(signInTime))
      .post('/api/auth/register')
      .send({ name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' });
    const anaLoggedIn = await request(appAt(signInTime))
      .post('/api/auth/login')
      .send({ email: 'ana@example.com', password: 'correct-horse' });
    const benRegistered = await request(appAt(signInTime))
      .post('/api/auth/register')
      .send({ name: 'Ben Okafor', email: 'ben@example.com', password: 'battery-staple' });
    const anaTokenA = refreshTokenValueFrom(anaRegistered);
    const anaTokenB = refreshTokenValueFrom(anaLoggedIn);
    const benToken = refreshTokenValueFrom(benRegistered);
    const logoutTime = new Date(signInTime.getTime() + ONE_HOUR_MS);

    await request(appAt(logoutTime)).post('/api/auth/logout').set('Cookie', `refresh_token=${anaTokenA}`);
    const tokensAfterLogout = await storedTokenStates();
    const afterLogout = appAt(new Date(logoutTime.getTime() + ONE_HOUR_MS));
    const refreshWith = (token: string) =>
      request(afterLogout).post('/api/auth/refresh').set('Cookie', `refresh_token=${token}`);
    const anaSessionBRefresh = await refreshWith(anaTokenB);
    const benRefresh = await refreshWith(benToken);
    const loggedOutSessionRefresh = await refreshWith(anaTokenA);
    const anaSessionBNextRefresh = await refreshWith(refreshTokenValueFrom(anaSessionBRefresh));

    const stateOf = (token: string) => tokensAfterLogout.find(({ tokenHash }) => tokenHash === sha256(token));
    expect({
      tokensAfterLogout: {
        anaSessionA: stateOf(anaTokenA),
        anaSessionB: stateOf(anaTokenB),
        benSession: stateOf(benToken),
      },
      anaSessionBRefresh: {
        status: anaSessionBRefresh.status,
        user: anaSessionBRefresh.body.user,
        hasAccessToken: typeof anaSessionBRefresh.body.accessToken === 'string',
      },
      benRefresh: { status: benRefresh.status, email: benRefresh.body.user?.email },
      loggedOutSessionRefresh: { status: loggedOutSessionRefresh.status, code: loggedOutSessionRefresh.body.error?.code },
      anaSessionBNextRefresh: { status: anaSessionBNextRefresh.status, email: anaSessionBNextRefresh.body.user?.email },
    }).toEqual({
      tokensAfterLogout: {
        anaSessionA: { tokenHash: sha256(anaTokenA), revokedAt: logoutTime, rotatedAt: null },
        anaSessionB: { tokenHash: sha256(anaTokenB), revokedAt: null, rotatedAt: null },
        benSession: { tokenHash: sha256(benToken), revokedAt: null, rotatedAt: null },
      },
      anaSessionBRefresh: {
        status: 200,
        user: { id: anaRegistered.body.user.id, name: 'Ana Silva', email: 'ana@example.com', role: 'user' },
        hasAccessToken: true,
      },
      benRefresh: { status: 200, email: 'ben@example.com' },
      loggedOutSessionRefresh: { status: 401, code: 'SESSION_EXPIRED' },
      anaSessionBNextRefresh: { status: 200, email: 'ana@example.com' },
    });
  });

  it('succeeds and clears the cookie even when the refresh token is missing, empty, unknown, revoked, expired or already rotated', async () => {
    const registered = await request(appAt(signInTime))
      .post('/api/auth/register')
      .send({ name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' });
    const issuedToken = refreshTokenValueFrom(registered);
    const firstLogoutTime = new Date(signInTime.getTime() + ONE_HOUR_MS);
    const secondLogoutTime = new Date(firstLogoutTime.getTime() + ONE_HOUR_MS);
    const logoutAt = (time: Date, cookie?: string) => {
      const call = request(appAt(time)).post('/api/auth/logout');
      return cookie === undefined ? call : call.set('Cookie', cookie);
    };

    const noCookie = await logoutAt(firstLogoutTime);
    const emptyCookie = await logoutAt(firstLogoutTime, 'refresh_token=');
    const tokensBeforeUnknown = await storedTokenStates();
    const unknownToken = await logoutAt(firstLogoutTime, 'refresh_token=never-issued-token');
    const tokensAfterUnknown = await storedTokenStates();
    await logoutAt(firstLogoutTime, `refresh_token=${issuedToken}`);
    const alreadyRevoked = await logoutAt(secondLogoutTime, `refresh_token=${issuedToken}`);
    const revokedTokenState = (await storedTokenStates()).find(({ tokenHash }) => tokenHash === sha256(issuedToken));

    const loggedIn = await request(appAt(signInTime))
      .post('/api/auth/login')
      .send({ email: 'ana@example.com', password: 'correct-horse' });
    const eightDaysLater = new Date(signInTime.getTime() + 8 * 24 * ONE_HOUR_MS);
    const expiredToken = await logoutAt(eightDaysLater, `refresh_token=${refreshTokenValueFrom(loggedIn)}`);

    const secondLogin = await request(appAt(signInTime))
      .post('/api/auth/login')
      .send({ email: 'ana@example.com', password: 'correct-horse' });
    const staleToken = refreshTokenValueFrom(secondLogin);
    const rotated = await request(appAt(firstLogoutTime))
      .post('/api/auth/refresh')
      .set('Cookie', `refresh_token=${staleToken}`);
    const staleRotatedToken = await logoutAt(secondLogoutTime, `refresh_token=${staleToken}`);
    const currentSessionRefresh = await request(appAt(secondLogoutTime))
      .post('/api/auth/refresh')
      .set('Cookie', `refresh_token=${refreshTokenValueFrom(rotated)}`);

    expect({
      noCookie: clearedRefreshCookieChecks(noCookie, firstLogoutTime),
      emptyCookie: clearedRefreshCookieChecks(emptyCookie, firstLogoutTime),
      unknownToken: clearedRefreshCookieChecks(unknownToken, firstLogoutTime),
      unknownTokenChangesNoRows: tokensAfterUnknown,
      alreadyRevoked: clearedRefreshCookieChecks(alreadyRevoked, secondLogoutTime),
      alreadyRevokedKeepsFirstRevocationTime: revokedTokenState?.revokedAt,
      expiredToken: clearedRefreshCookieChecks(expiredToken, eightDaysLater),
      staleRotatedToken: clearedRefreshCookieChecks(staleRotatedToken, secondLogoutTime),
      currentSessionStillRefreshes: currentSessionRefresh.status,
    }).toEqual({
      noCookie: CLEARED_REFRESH_COOKIE,
      emptyCookie: CLEARED_REFRESH_COOKIE,
      unknownToken: CLEARED_REFRESH_COOKIE,
      unknownTokenChangesNoRows: tokensBeforeUnknown,
      alreadyRevoked: CLEARED_REFRESH_COOKIE,
      alreadyRevokedKeepsFirstRevocationTime: firstLogoutTime,
      expiredToken: CLEARED_REFRESH_COOKIE,
      staleRotatedToken: CLEARED_REFRESH_COOKIE,
      currentSessionStillRefreshes: 200,
    });
  });
});
