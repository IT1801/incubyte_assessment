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

    const clearingCookie = refreshCookieFrom(logout) ?? '';
    const attributes = clearingCookie.split(';').map((part) => part.trim());
    const expiresAttribute = attributes.find((part) => part.startsWith('Expires=')) ?? '';
    const expiresAt = new Date(expiresAttribute.slice('Expires='.length));
    expect({
      status: logout.status,
      valueIsEmpty: /^refresh_token=;/.test(clearingCookie),
      expiresNoLaterThanLogout: expiresAt.getTime() <= logoutTime.getTime(),
      path: attributes.includes('Path=/api/auth'),
      httpOnly: attributes.includes('HttpOnly'),
      secure: attributes.includes('Secure'),
      sameSiteStrict: attributes.includes('SameSite=Strict'),
    }).toEqual({
      status: 204,
      valueIsEmpty: true,
      expiresNoLaterThanLogout: true,
      path: true,
      httpOnly: true,
      secure: true,
      sameSiteStrict: true,
    });
  });
});
