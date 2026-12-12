import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createApp } from '../app.js';
import { parseConfig } from '../config.js';
import { createDb } from '../db/client.js';
import { fixedClock } from '../shared/clock.js';

const { db, pool } = createDb(TEST_DATABASE_URL);
const config = parseConfig({ DATABASE_URL: TEST_DATABASE_URL, JWT_SECRET: 'test-secret-'.padEnd(32, 'x') });
const signInTime = new Date('2026-03-01T10:00:00Z');

function appAt(secondsAfterSignIn: number) {
  const clock = fixedClock(new Date(signInTime.getTime() + secondsAfterSignIn * 1000));
  return createApp({ db, clock, config });
}

async function signedInAccessToken(): Promise<string> {
  const response = await request(appAt(0))
    .post('/api/auth/register')
    .send({ name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' });
  return response.body.accessToken;
}

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await pool.end();
});

describe('access token lifetime on protected requests', () => {
  it('accepts an access token at 14m59s old and rejects it with 401 SESSION_EXPIRED at 15m01s old', async () => {
    const accessToken = await signedInAccessToken();

    const almostExpired = await request(appAt(14 * 60 + 59))
      .get('/api/events')
      .set('Authorization', `Bearer ${accessToken}`);
    const expired = await request(appAt(15 * 60 + 1))
      .get('/api/events')
      .set('Authorization', `Bearer ${accessToken}`);

    expect({
      almostExpired: { status: almostExpired.status },
      expired: { status: expired.status, body: expired.body },
    }).toEqual({
      almostExpired: { status: 200 },
      expired: { status: 401, body: { error: { code: 'SESSION_EXPIRED', message: expect.any(String) } } },
    });
  });
});
