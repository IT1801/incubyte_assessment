import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ONE_DAY_MS, signInAs, testClock, testConfig } from '../../test/api-setup.js';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createBooking, createEvent } from '../../test/factories.js';
import { createApp } from '../app.js';
import { createDb } from '../db/client.js';

const { db, pool } = createDb(TEST_DATABASE_URL);
const app = createApp({ db, clock: testClock, config: testConfig });

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await pool.end();
});

describe('GET /api/bookings/me', () => {
  it("returns only the caller's bookings, newest first, with their event and cancellation details", async () => {
    const rock = await createEvent(db, { code: 'ROCK', name: 'Rock Night', startsAt: new Date('2026-03-14T14:00:00.000Z') });
    const jazz = await createEvent(db, { code: 'JAZZ', name: 'Jazz Evening', venue: 'Blue Hall', category: 'theatre', startsAt: new Date('2026-04-02T18:30:00.000Z') });
    const ana = await signInAs(db, 'user', 'ana@example.com');
    const ben = await signInAs(db, 'user', 'ben@example.com');
    const oldest = await createBooking(db, { userId: ana.id, eventId: rock.id, tickets: 2, totalMinor: 299900, bookedAt: new Date('2026-02-20T09:00:00Z') });
    const newest = await createBooking(db, {
      userId: ana.id,
      eventId: jazz.id,
      tickets: 1,
      totalMinor: 79900,
      bookedAt: new Date('2026-02-25T09:00:00Z'),
      status: 'cancelled',
      cancelReason: 'Event cancelled',
    });
    await createBooking(db, { userId: ben.id, eventId: rock.id, bookedAt: new Date('2026-02-26T09:00:00Z') });

    const response = await request(app).get('/api/bookings/me').set('Authorization', ana.authorization);

    expect({ status: response.status, body: response.body }).toEqual({
      status: 200,
      body: [
        {
          id: newest.id,
          tickets: 1,
          totalPrice: 799,
          bookedAt: '2026-02-25T09:00:00.000Z',
          status: 'cancelled',
          cancelReason: 'Event cancelled',
          event: { id: jazz.id, code: 'JAZZ', name: 'Jazz Evening', venue: 'Blue Hall', category: 'theatre', startsAt: '2026-04-02T18:30:00.000Z' },
        },
        {
          id: oldest.id,
          tickets: 2,
          totalPrice: 2999,
          bookedAt: '2026-02-20T09:00:00.000Z',
          status: 'confirmed',
          cancelReason: null,
          event: { id: rock.id, code: 'ROCK', name: 'Rock Night', venue: 'Arena One', category: 'concert', startsAt: '2026-03-14T14:00:00.000Z' },
        },
      ],
    });
  });

  it('returns an empty list for a user with no bookings, still shows bookings of deleted and started events, and requires a token', async () => {
    const gone = await createEvent(db, { code: 'GONE', deletedAt: new Date(testClock.now().getTime()) });
    const past = await createEvent(db, { code: 'PAST', startsAt: new Date(testClock.now().getTime() - ONE_DAY_MS) });
    const ana = await signInAs(db, 'user', 'ana@example.com');
    const ben = await signInAs(db, 'user', 'ben@example.com');
    await createBooking(db, { userId: ana.id, eventId: gone.id });
    await createBooking(db, { userId: ana.id, eventId: past.id });

    const empty = await request(app).get('/api/bookings/me').set('Authorization', ben.authorization);
    const full = await request(app).get('/api/bookings/me').set('Authorization', ana.authorization);
    const anonymous = await request(app).get('/api/bookings/me');

    expect({ status: empty.status, body: empty.body }).toEqual({ status: 200, body: [] });
    expect(full.body.map((b: { event: { code: string } }) => b.event.code).sort()).toEqual(['GONE', 'PAST']);
    expect([anonymous.status, anonymous.body.error.code]).toEqual([401, 'SESSION_EXPIRED']);
  });
});
