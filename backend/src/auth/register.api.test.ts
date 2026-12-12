import { createHash } from 'node:crypto';
import { verify } from '@node-rs/argon2';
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
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const validRegistration = { name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' };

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

describe('POST /api/auth/register', () => {
  it('returns 201 with an access token and the new user', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' });

    expect(response.status).toBe(201);
    expect(response.body.accessToken).toEqual(expect.any(String));
    expect(response.body.user).toEqual({
      id: expect.any(String),
      name: 'Ana Silva',
      email: 'ana@example.com',
      role: 'user',
    });
  });

  it('sets the refresh-token cookie as HttpOnly, Secure, SameSite=Strict and scoped to /api/auth', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' });

    const refreshCookie = response.get('Set-Cookie')?.find((cookie) => cookie.startsWith('refresh_token='));
    expect(refreshCookie).toMatch(/^refresh_token=[^;]+;/);
    expect(refreshCookie).toContain('HttpOnly');
    expect(refreshCookie).toContain('Secure');
    expect(refreshCookie).toContain('SameSite=Strict');
    expect(refreshCookie).toContain('Path=/api/auth');
  });

  it('ignores a role sent in the request and creates a "user"', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse', role: 'admin' });

    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe('user');
  });

  it('accepts a password of exactly 8 characters', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ana Silva', email: 'ana@example.com', password: '12345678' });

    expect(response.status).toBe(201);
  });

  it('rejects an email already registered in a different case with 409 EMAIL_TAKEN', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' });

    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ana Again', email: 'Ana@Example.com', password: 'another-horse' });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: {
        code: 'EMAIL_TAKEN',
        message: expect.any(String),
        fields: { email: 'Email already registered' },
      },
    });
  });

  it('stores the password only as an argon2id hash', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' });

    const [stored] = await db.select({ passwordHash: users.passwordHash }).from(users);
    expect(stored?.passwordHash).not.toContain('correct-horse');
    expect(stored?.passwordHash).toMatch(/^\$argon2id\$/);
    expect(await verify(stored?.passwordHash ?? '', 'correct-horse')).toBe(true);
  });

  it('never returns the password or its hash in the response', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' });

    expect(response.text).not.toContain('correct-horse');
    expect(response.text).not.toMatch(/password/i);
  });

  it('stores one refresh token per registration: the SHA-256 of the cookie value, expiring 7 days from now', async () => {
    const response = await request(app).post('/api/auth/register').send(validRegistration);

    const storedTokens = await db.select().from(refreshTokens);
    const cookieValue = refreshTokenValueFrom(response);
    expect(storedTokens).toHaveLength(1);
    expect(storedTokens[0]?.userId).toBe(response.body.user.id);
    expect(storedTokens[0]?.tokenHash).toBe(createHash('sha256').update(cookieValue).digest('hex'));
    expect(storedTokens[0]?.expiresAt).toEqual(new Date(clock.now().getTime() + SEVEN_DAYS_MS));
  });

  it('issues an access token for the new user and role that expires 15 minutes after issue', async () => {
    const response = await request(app).post('/api/auth/register').send(validRegistration);

    const claims = decodeJwt(response.body.accessToken);
    expect(claims.sub).toBe(response.body.user.id);
    expect(claims.role).toBe('user');
    expect(claims.iat).toBe(clock.now().getTime() / 1000);
    expect((claims.exp ?? 0) - (claims.iat ?? 0)).toBe(15 * 60);
  });

  it('sets the refresh cookie to expire 7 days from now', async () => {
    const response = await request(app).post('/api/auth/register').send(validRegistration);

    const expiresAttribute = refreshCookieFrom(response)?.match(/Expires=([^;]+)/)?.[1] ?? '';
    expect(new Date(expiresAttribute)).toEqual(new Date(clock.now().getTime() + SEVEN_DAYS_MS));
  });

  it('omits Secure from the refresh cookie when COOKIE_SECURE is false', async () => {
    const insecureConfig = { ...config, COOKIE_SECURE: false };
    const insecureApp = createApp({ db, clock, config: insecureConfig });

    const response = await request(insecureApp).post('/api/auth/register').send(validRegistration);

    expect(refreshCookieFrom(response)).toMatch(/^refresh_token=/);
    expect(refreshCookieFrom(response)).not.toContain('Secure');
  });
});
