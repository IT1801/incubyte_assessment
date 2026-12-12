import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { decodeJwt } from 'jose';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createApp } from '../app.js';
import { parseConfig } from '../config.js';
import { createDb } from '../db/client.js';
import { refreshTokens, users } from './auth.tables.js';
import { fixedClock } from '../shared/clock.js';

const { db, pool } = createDb(TEST_DATABASE_URL);
const config = parseConfig({ DATABASE_URL: TEST_DATABASE_URL, JWT_SECRET: 'test-secret-'.padEnd(32, 'x') });
const clock = fixedClock(new Date('2026-03-01T10:00:00Z'));
const app = createApp({ db, clock, config });
const registeredUser = { name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' };
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

async function registerUser(): Promise<string> {
  const response = await request(app).post('/api/auth/register').send(registeredUser);
  return response.body.user.id;
}

function refreshCookieFrom(response: request.Response): string | undefined {
  return response.get('Set-Cookie')?.find((cookie) => cookie.startsWith('refresh_token='));
}

function refreshTokenValueFrom(response: request.Response): string {
  const [nameAndValue = ''] = refreshCookieFrom(response)?.split(';') ?? [];
  return decodeURIComponent(nameAndValue.slice('refresh_token='.length));
}

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await pool.end();
});

describe('POST /api/auth/login', () => {
  it('returns 200 with the user and an access token for that user and role', async () => {
    const userId = await registerUser();

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ana@example.com', password: 'correct-horse' });

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({ id: userId, name: 'Ana Silva', email: 'ana@example.com', role: 'user' });
    const claims = decodeJwt(response.body.accessToken);
    expect(claims.sub).toBe(userId);
    expect(claims.role).toBe('user');
    expect(claims.iat).toBe(clock.now().getTime() / 1000);
    expect((claims.exp ?? 0) - (claims.iat ?? 0)).toBe(15 * 60);
  });

  it('rejects a wrong password with 401 INVALID_CREDENTIALS and sets no refresh cookie', async () => {
    await registerUser();

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ana@example.com', password: 'wrong-horse' });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
    });
    const cookies = response.get('Set-Cookie') ?? [];
    expect(cookies.some((cookie) => cookie.startsWith('refresh_token='))).toBe(false);
    expect(response.body.accessToken).toBeUndefined();
  });

  it('rejects an unknown email with the same 401 response as a wrong password', async () => {
    await registerUser();

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'correct-horse' });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
    });
    const cookies = response.get('Set-Cookie') ?? [];
    expect(cookies.some((cookie) => cookie.startsWith('refresh_token='))).toBe(false);
  });

  it('starts a new session: sets the refresh cookie and stores its SHA-256 hash for the user, expiring in 7 days', async () => {
    const userId = await registerUser();

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ana@example.com', password: 'correct-horse' });

    const cookie = refreshCookieFrom(response);
    expect(cookie).toMatch(/^refresh_token=[^;]+;/);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/api/auth');
    const tokenHash = createHash('sha256').update(refreshTokenValueFrom(response)).digest('hex');
    const sessionTokens = await db.select().from(refreshTokens).where(eq(refreshTokens.tokenHash, tokenHash));
    expect(sessionTokens).toHaveLength(1);
    expect(sessionTokens[0]?.userId).toBe(userId);
    expect(sessionTokens[0]?.expiresAt).toEqual(new Date(clock.now().getTime() + SEVEN_DAYS_MS));
    expect(await db.select().from(refreshTokens)).toHaveLength(2);
  });

  it('matches the email ignoring case', async () => {
    const userId = await registerUser();

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ANA@Example.COM', password: 'correct-horse' });

    expect(response.status).toBe(200);
    expect(response.body.user.id).toBe(userId);
    expect(response.body.user.email).toBe('ana@example.com');
  });

  it('never returns the password or its hash, on success or failure', async () => {
    await registerUser();

    const success = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ana@example.com', password: 'correct-horse' });
    const failure = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ana@example.com', password: 'wrong-horse' });

    for (const [response, sentPassword] of [
      [success, 'correct-horse'],
      [failure, 'wrong-horse'],
    ] as const) {
      expect(response.text).not.toContain(sentPassword);
      expect(response.text).not.toMatch(/"password(Hash)?"\s*:/i);
      expect(response.text).not.toMatch(/\$argon2/);
    }
  });

  it('rejects a body without an email and password with 400 VALIDATION_FAILED naming both fields', async () => {
    const response = await request(app).post('/api/auth/login').send({});

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_FAILED',
        message: expect.any(String),
        fields: { email: expect.any(String), password: expect.any(String) },
      },
    });
    expect(refreshCookieFrom(response)).toBeUndefined();
  });

  it('lets a registered user log in after the backend restarts', async () => {
    const before = createDb(TEST_DATABASE_URL);
    try {
      await request(createApp({ db: before.db, clock, config })).post('/api/auth/register').send(registeredUser);
    } finally {
      await before.pool.end();
    }

    const after = createDb(TEST_DATABASE_URL);
    try {
      const response = await request(createApp({ db: after.db, clock, config }))
        .post('/api/auth/login')
        .send({ email: 'ana@example.com', password: 'correct-horse' });

      expect(response.status).toBe(200);
      expect(response.body.user.email).toBe('ana@example.com');
      expect(await after.db.select({ email: users.email }).from(users)).toEqual([{ email: 'ana@example.com' }]);
    } finally {
      await after.pool.end();
    }
  });
});
