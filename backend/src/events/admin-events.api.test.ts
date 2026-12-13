import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ONE_DAY_MS, signInAs, testClock, testConfig } from '../../test/api-setup.js';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createEvent } from '../../test/factories.js';
import { createApp } from '../app.js';
import { createDb } from '../db/client.js';

const { db, pool } = createDb(TEST_DATABASE_URL);
const app = createApp({ db, clock: testClock, config: testConfig });
const now = testClock.now().getTime();

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await pool.end();
});

describe('GET /api/admin/events', () => {
  it('lists every non-deleted event for an admin, past ones included with isPast, soonest first', async () => {
    const past = await createEvent(db, { code: 'PAST', name: 'Past Show', startsAt: new Date(now - ONE_DAY_MS), seatsAvailable: 0 });
    const startingNow = await createEvent(db, { code: 'NOW', name: 'Now Show', startsAt: new Date(now) });
    const later = await createEvent(db, { code: 'LATER', name: 'Later Show', startsAt: new Date(now + 2 * ONE_DAY_MS) });
    const soon = await createEvent(db, { code: 'SOON', name: 'Soon Show', startsAt: new Date(now + ONE_DAY_MS) });
    await createEvent(db, { code: 'GONE', name: 'Gone Show', startsAt: new Date(now + ONE_DAY_MS), deletedAt: new Date(now) });
    const admin = await signInAs(db, 'admin');

    const response = await request(app).get('/api/admin/events').set('Authorization', admin.authorization);

    expect({ status: response.status, body: response.body }).toEqual({
      status: 200,
      body: [
        { id: past.id, code: 'PAST', name: 'Past Show', venue: 'Arena One', category: 'concert', startsAt: past.startsAt.toISOString(), price: 1499.5, seatsAvailable: 0, isPast: true },
        { id: startingNow.id, code: 'NOW', name: 'Now Show', venue: 'Arena One', category: 'concert', startsAt: startingNow.startsAt.toISOString(), price: 1499.5, seatsAvailable: 120, isPast: true },
        { id: soon.id, code: 'SOON', name: 'Soon Show', venue: 'Arena One', category: 'concert', startsAt: soon.startsAt.toISOString(), price: 1499.5, seatsAvailable: 120, isPast: false },
        { id: later.id, code: 'LATER', name: 'Later Show', venue: 'Arena One', category: 'concert', startsAt: later.startsAt.toISOString(), price: 1499.5, seatsAvailable: 120, isPast: false },
      ],
    });
  });

  it('rejects a non-admin with 403 FORBIDDEN and a request without a token with 401 SESSION_EXPIRED', async () => {
    const user = await signInAs(db, 'user');

    const asUser = await request(app).get('/api/admin/events').set('Authorization', user.authorization);
    const anonymous = await request(app).get('/api/admin/events');

    expect([asUser, anonymous].map((r) => ({ status: r.status, code: r.body.error.code }))).toEqual([
      { status: 403, code: 'FORBIDDEN' },
      { status: 401, code: 'SESSION_EXPIRED' },
    ]);
  });
});
