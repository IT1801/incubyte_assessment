import { verify } from '@node-rs/argon2';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createApp } from '../app.js';
import { parseConfig } from '../config.js';
import { createDb } from '../db/client.js';
import { users } from './auth.tables.js';
import { fixedClock } from '../shared/clock.js';

const { db, pool } = createDb(TEST_DATABASE_URL);
const config = parseConfig({ DATABASE_URL: TEST_DATABASE_URL, JWT_SECRET: 'test-secret-'.padEnd(32, 'x') });
const clock = fixedClock(new Date('2026-03-01T10:00:00Z'));
const app = createApp({ db, clock, config });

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
});
