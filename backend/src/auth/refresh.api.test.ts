import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { decodeJwt } from 'jose';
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
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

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

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await pool.end();
});

describe('POST /api/auth/refresh', () => {
  it('exchanges a valid refresh token for a new access token and a new rotated refresh token', async () => {
    const registered = await request(appAt(signInTime))
      .post('/api/auth/register')
      .send({ name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' });
    const userId = registered.body.user.id;
    const oldRefreshToken = refreshTokenValueFrom(registered);
    const refreshTime = new Date(signInTime.getTime() + ONE_HOUR_MS);

    const response = await request(appAt(refreshTime))
      .post('/api/auth/refresh')
      .set('Cookie', `refresh_token=${oldRefreshToken}`);

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({ id: userId, name: 'Ana Silva', email: 'ana@example.com', role: 'user' });
    const claims = decodeJwt(response.body.accessToken);
    expect(claims.sub).toBe(userId);
    expect(claims.role).toBe('user');
    expect(claims.iat).toBe(refreshTime.getTime() / 1000);
    const cookie = refreshCookieFrom(response);
    expect(cookie).toMatch(/^refresh_token=[^;]+;/);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/api/auth');
    const newRefreshToken = refreshTokenValueFrom(response);
    expect(newRefreshToken).not.toBe(oldRefreshToken);
    const storedTokens = await db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, sha256(newRefreshToken)));
    expect(storedTokens).toHaveLength(1);
    expect(storedTokens[0]?.userId).toBe(userId);
    expect(storedTokens[0]?.expiresAt).toEqual(new Date(refreshTime.getTime() + SEVEN_DAYS_MS));
    const events = await request(appAt(refreshTime))
      .get('/api/events')
      .set('Authorization', `Bearer ${response.body.accessToken}`);
    expect(events.status).toBe(200);
  });

  it('rejects a refresh token that has already been exchanged as an expired session', async () => {
    const registered = await request(appAt(signInTime))
      .post('/api/auth/register')
      .send({ name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' });
    const originalCookie = `refresh_token=${refreshTokenValueFrom(registered)}`;
    const firstExchange = await request(appAt(new Date(signInTime.getTime() + ONE_HOUR_MS)))
      .post('/api/auth/refresh')
      .set('Cookie', originalCookie);
    expect(firstExchange.status).toBe(200);

    const reuse = await request(appAt(new Date(signInTime.getTime() + 2 * ONE_HOUR_MS)))
      .post('/api/auth/refresh')
      .set('Cookie', originalCookie);

    expect({ status: reuse.status, body: reuse.body, refreshCookie: refreshCookieFrom(reuse) }).toEqual({
      status: 401,
      body: { error: { code: 'SESSION_EXPIRED', message: expect.any(String) } },
      refreshCookie: undefined,
    });
  });
});
