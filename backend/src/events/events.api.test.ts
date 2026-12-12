import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createEvent } from '../../test/factories.js';
import { createApp } from '../app.js';
import { issueAccessToken } from '../auth/access-tokens.js';
import { parseConfig } from '../config.js';
import { createDb } from '../db/client.js';
import { fixedClock } from '../shared/clock.js';

const { db, pool } = createDb(TEST_DATABASE_URL);
const config = parseConfig({ DATABASE_URL: TEST_DATABASE_URL, JWT_SECRET: 'test-secret-'.padEnd(32, 'x') });
const clock = fixedClock(new Date('2026-03-01T10:00:00Z'));
const app = createApp({ db, clock, config });

async function signedInAccessToken(): Promise<string> {
  const response = await request(app)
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

describe('GET /api/events', () => {
  it('returns 200 with an empty list to a signed-in user when there are no events', async () => {
    const accessToken = await signedInAccessToken();

    const response = await request(app).get('/api/events').set('Authorization', `Bearer ${accessToken}`);

    expect({ status: response.status, body: response.body }).toEqual({ status: 200, body: [] });
  });

  it('returns an upcoming event with all its fields to a signed-in user', async () => {
    const event = await createEvent(db, {
      startsAt: new Date('2026-03-14T14:00:00.000Z'),
      priceMinor: 149950,
      seatsAvailable: 42,
    });
    const accessToken = await signedInAccessToken();

    const response = await request(app).get('/api/events').set('Authorization', `Bearer ${accessToken}`);

    expect({ status: response.status, body: response.body }).toEqual({
      status: 200,
      body: [
        {
          id: event.id,
          code: 'ROCK-2026',
          name: 'Rock Night',
          venue: 'Arena One',
          category: 'concert',
          startsAt: '2026-03-14T14:00:00.000Z',
          price: 1499.5,
          seatsAvailable: 42,
        },
      ],
    });
  });

  it('returns only events starting strictly after now, excluding past events and one starting exactly now', async () => {
    const now = clock.now().getTime();
    await createEvent(db, { code: 'PAST-2026', name: 'Yesterday Gig', startsAt: new Date(now - 24 * 60 * 60 * 1000) });
    await createEvent(db, { code: 'NOW-2026', name: 'Right Now Show', startsAt: new Date(now) });
    await createEvent(db, { code: 'SOON-2026', name: 'One Second Later', startsAt: new Date(now + 1000) });
    const accessToken = await signedInAccessToken();

    const response = await request(app).get('/api/events').set('Authorization', `Bearer ${accessToken}`);

    expect({ status: response.status, codes: response.body.map((event: { code: string }) => event.code) }).toEqual({
      status: 200,
      codes: ['SOON-2026'],
    });
  });

  it('orders upcoming events by start time, soonest first', async () => {
    const now = clock.now().getTime();
    const oneDay = 24 * 60 * 60 * 1000;
    await createEvent(db, { code: 'IN-3-DAYS', name: 'Alpha Expo', startsAt: new Date(now + 3 * oneDay) });
    await createEvent(db, { code: 'IN-1-DAY', name: 'Zeta Fest', startsAt: new Date(now + oneDay) });
    await createEvent(db, { code: 'IN-2-DAYS', name: 'Mango Live', startsAt: new Date(now + 2 * oneDay) });
    const accessToken = await signedInAccessToken();

    const response = await request(app).get('/api/events').set('Authorization', `Bearer ${accessToken}`);

    expect({ status: response.status, codes: response.body.map((event: { code: string }) => event.code) }).toEqual({
      status: 200,
      codes: ['IN-1-DAY', 'IN-2-DAYS', 'IN-3-DAYS'],
    });
  });

  it('orders events with the same start time by name, A to Z', async () => {
    const sameStart = new Date(clock.now().getTime() + 24 * 60 * 60 * 1000);
    await createEvent(db, { code: 'AA-MANGO', name: 'Mango Live', startsAt: sameStart });
    await createEvent(db, { code: 'MM-ZETA', name: 'Zeta Fest', startsAt: sameStart });
    await createEvent(db, { code: 'ZZ-ALPHA', name: 'Alpha Expo', startsAt: sameStart });
    const accessToken = await signedInAccessToken();

    const response = await request(app).get('/api/events').set('Authorization', `Bearer ${accessToken}`);

    expect({ status: response.status, names: response.body.map((event: { name: string }) => event.name) }).toEqual({
      status: 200,
      names: ['Alpha Expo', 'Mango Live', 'Zeta Fest'],
    });
  });

  it('still lists a sold-out upcoming event, with 0 seats available', async () => {
    const now = clock.now().getTime();
    const oneDay = 24 * 60 * 60 * 1000;
    await createEvent(db, { code: 'SOLD-OUT', name: 'Packed Show', startsAt: new Date(now + oneDay), seatsAvailable: 0 });
    await createEvent(db, { code: 'HAS-SEATS', name: 'Roomy Show', startsAt: new Date(now + 2 * oneDay), seatsAvailable: 5 });
    const accessToken = await signedInAccessToken();

    const response = await request(app).get('/api/events').set('Authorization', `Bearer ${accessToken}`);

    expect({
      status: response.status,
      events: response.body.map((event: { code: string; seatsAvailable: number }) => ({
        code: event.code,
        seatsAvailable: event.seatsAvailable,
      })),
    }).toEqual({
      status: 200,
      events: [
        { code: 'SOLD-OUT', seatsAvailable: 0 },
        { code: 'HAS-SEATS', seatsAvailable: 5 },
      ],
    });
  });

  it('rejects a request without an access token with 401 SESSION_EXPIRED', async () => {
    const response = await request(app).get('/api/events');

    expect({ status: response.status, body: response.body }).toEqual({
      status: 401,
      body: { error: { code: 'SESSION_EXPIRED', message: expect.any(String) } },
    });
  });

  it('rejects an access token signed with another secret with 401 SESSION_EXPIRED', async () => {
    const forgedAccessToken = await issueAccessToken(
      { userId: '00000000-0000-4000-8000-000000000001', role: 'user' },
      'another-secret-'.padEnd(32, 'y'),
      clock,
    );

    const response = await request(app).get('/api/events').set('Authorization', `Bearer ${forgedAccessToken}`);

    expect({ status: response.status, body: response.body }).toEqual({
      status: 401,
      body: { error: { code: 'SESSION_EXPIRED', message: expect.any(String) } },
    });
  });
});
