import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TEST_DATABASE_URL } from '../test/db.js';
import { createApp } from './app.js';
import { parseConfig } from './config.js';
import type { Db } from './db/client.js';
import { fixedClock } from './shared/clock.js';

const config = parseConfig({ DATABASE_URL: TEST_DATABASE_URL, JWT_SECRET: 'test-secret-'.padEnd(32, 'x') });
const clock = fixedClock(new Date('2026-03-01T10:00:00Z'));
const validRegistration = { name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' };

afterEach(() => {
  vi.restoreAllMocks();
});

describe('app error responses', () => {
  it('turns an unexpected error into a generic 500 INTERNAL_ERROR, logged server-side without leaking details', async () => {
    const databaseFailure = new Error('connection refused by db-host-internal:5432');
    const failingDb = {
      insert: () => {
        throw databaseFailure;
      },
    } as unknown as Db;
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = createApp({ db: failingDb, clock, config });

    const response = await request(app).post('/api/auth/register').send(validRegistration);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' },
    });
    expect(response.text).not.toContain('db-host-internal');
    expect(response.text).not.toMatch(/\s+at \S+ \(/);
    expect(logError).toHaveBeenCalledWith(expect.anything(), databaseFailure);
  });

  it('rejects a malformed JSON body with 400 in the standard error shape', async () => {
    const app = createApp({ db: {} as Db, clock, config });

    const response = await request(app)
      .post('/api/auth/register')
      .set('Content-Type', 'application/json')
      .send('{"name": "Ana", ');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: { code: 'MALFORMED_JSON', message: 'Request body must be valid JSON' },
    });
  });
});
