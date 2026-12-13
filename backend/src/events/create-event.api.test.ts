import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { signInAs, testClock, testConfig } from '../../test/api-setup.js';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createApp } from '../app.js';
import { createDb } from '../db/client.js';
import { events } from './events.tables.js';

const { db, pool } = createDb(TEST_DATABASE_URL);
const app = createApp({ db, clock: testClock, config: testConfig });

const validBody = {
  code: 'ROCK-2026',
  name: 'Rock Night',
  venue: 'Arena One',
  category: 'concert',
  startsAt: '2026-03-14T14:00:00.000Z',
  price: 1499.5,
  seatsAvailable: 120,
};

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await pool.end();
});

describe('POST /api/events', () => {
  it('lets an admin create an event, answering 201 with the event and storing the price in paise', async () => {
    const admin = await signInAs(db, 'admin');

    const response = await request(app).post('/api/events').set('Authorization', admin.authorization).send(validBody);

    const stored = await db.select().from(events);
    expect({ status: response.status, body: response.body }).toEqual({
      status: 201,
      body: { id: expect.any(String), ...validBody },
    });
    expect(stored).toEqual([
      expect.objectContaining({ id: response.body.id, code: 'ROCK-2026', priceMinor: 149950, seatsAvailable: 120 }),
    ]);
  });

  it('rejects a non-admin with 403 FORBIDDEN and creates no event', async () => {
    const user = await signInAs(db, 'user');

    const response = await request(app).post('/api/events').set('Authorization', user.authorization).send(validBody);

    expect({ status: response.status, body: response.body, stored: await db.select().from(events) }).toEqual({
      status: 403,
      body: { error: { code: 'FORBIDDEN', message: expect.any(String) } },
      stored: [],
    });
  });
});
