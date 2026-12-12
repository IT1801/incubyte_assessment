import { decodeJwt } from 'jose';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createApp } from '../app.js';
import { parseConfig } from '../config.js';
import { createDb } from '../db/client.js';
import { fixedClock } from '../shared/clock.js';

const { db, pool } = createDb(TEST_DATABASE_URL);
const config = parseConfig({ DATABASE_URL: TEST_DATABASE_URL, JWT_SECRET: 'test-secret-'.padEnd(32, 'x') });
const clock = fixedClock(new Date('2026-03-01T10:00:00Z'));
const app = createApp({ db, clock, config });
const registeredUser = { name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' };

async function registerUser(): Promise<string> {
  const response = await request(app).post('/api/auth/register').send(registeredUser);
  return response.body.user.id;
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
});
