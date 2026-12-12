import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createApp } from '../app.js';
import { parseConfig } from '../config.js';
import { createDb } from '../db/client.js';
import { fixedClock } from '../shared/clock.js';

const { db, pool } = createDb(TEST_DATABASE_URL);
const config = parseConfig({ DATABASE_URL: TEST_DATABASE_URL, JWT_SECRET: 'test-secret-'.padEnd(32, 'x') });
const app = createApp({ db, clock: fixedClock(new Date('2026-03-01T10:00:00Z')), config });

const validRegistration = { name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' };

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await pool.end();
});

describe('POST /api/auth/register validation', () => {
  it('rejects a blank name with 400 VALIDATION_FAILED and a name field error', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ ...validRegistration, name: '   ' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_FAILED',
        message: expect.any(String),
        fields: { name: 'Name is required' },
      },
    });
  });

  it('rejects an email that is not a valid address with an email field error', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ ...validRegistration, email: 'ana.example.com' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_FAILED');
    expect(response.body.error.fields).toEqual({ email: 'Enter a valid email address' });
  });

  it('rejects a password shorter than 8 characters with a password field error', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ ...validRegistration, password: '1234567' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_FAILED');
    expect(response.body.error.fields).toEqual({ password: 'Password must be at least 8 characters' });
  });
});
