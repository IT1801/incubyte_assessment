import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ONE_DAY_MS, signInAs, testClock, testConfig } from '../../test/api-setup.js';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createEvent } from '../../test/factories.js';
import { createApp } from '../app.js';
import { createDb } from '../db/client.js';
import { events } from '../events/events.tables.js';
import { bookings } from './bookings.tables.js';

const { db, pool } = createDb(TEST_DATABASE_URL, 20);
const app = createApp({ db, clock: testClock, config: testConfig });

async function seatsOf(eventId: string): Promise<number | undefined> {
  const [row] = await db.select().from(events).where(eq(events.id, eventId));
  return row?.seatsAvailable;
}

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await pool.end();
});

describe('POST /api/events/:id/book', () => {
  it('books tickets for a user: 201 with the booking at the current price, and seats drop by the ticket count', async () => {
    const event = await createEvent(db, { priceMinor: 149950, seatsAvailable: 10 });
    const user = await signInAs(db, 'user');

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', user.authorization)
      .send({ tickets: 2 });

    expect({ status: response.status, body: response.body }).toEqual({
      status: 201,
      body: {
        id: expect.any(String),
        eventId: event.id,
        tickets: 2,
        totalPrice: 2999,
        bookedAt: testClock.now().toISOString(),
        status: 'confirmed',
      },
    });
    expect(await seatsOf(event.id)).toBe(8);
    expect(await db.select().from(bookings)).toEqual([
      expect.objectContaining({
        id: response.body.id,
        userId: user.id,
        eventId: event.id,
        tickets: 2,
        totalMinor: 299900,
        status: 'confirmed',
        cancelReason: null,
      }),
    ]);
  });

  it('rejects a ticket count that is not a whole number of at least 1 with 400 VALIDATION_FAILED, seats unchanged', async () => {
    const event = await createEvent(db, { seatsAvailable: 10 });
    const user = await signInAs(db, 'user');
    const invalidBodies = [{ tickets: 0 }, { tickets: -1 }, { tickets: 1.5 }, { tickets: '2' }, {}];

    const responses = [];
    for (const body of invalidBodies) {
      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', user.authorization)
        .send(body);
      responses.push({ status: response.status, code: response.body.error?.code, fields: Object.keys(response.body.error?.fields ?? {}) });
    }

    expect(responses).toEqual(invalidBodies.map(() => ({ status: 400, code: 'VALIDATION_FAILED', fields: ['tickets'] })));
    expect(await seatsOf(event.id)).toBe(10);
    expect(await db.select().from(bookings)).toEqual([]);
  });

  it('rejects a ticket count too large for the database with 400 VALIDATION_FAILED instead of a server error', async () => {
    const event = await createEvent(db, { seatsAvailable: 10 });
    const user = await signInAs(db, 'user');

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', user.authorization)
      .send({ tickets: 3_000_000_000 });

    expect({ status: response.status, code: response.body.error?.code }).toEqual({ status: 400, code: 'VALIDATION_FAILED' });
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('answers 401 without an access token and books nothing', async () => {
    const event = await createEvent(db, { seatsAvailable: 10 });

    const response = await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 });

    expect(response.status).toBe(401);
    expect(await seatsOf(event.id)).toBe(10);
    expect(await db.select().from(bookings)).toEqual([]);
  });

  it('rejects more tickets than seats with 409 NOT_ENOUGH_SEATS leaving seats unchanged, but sells exactly the remaining seats', async () => {
    const event = await createEvent(db, { seatsAvailable: 3 });
    const user = await signInAs(db, 'user');
    const book = (tickets: number) =>
      request(app).post(`/api/events/${event.id}/book`).set('Authorization', user.authorization).send({ tickets });

    const tooMany = await book(4);
    const seatsAfterRejection = await seatsOf(event.id);
    const bookingsAfterRejection = await db.select().from(bookings);
    const exactlyAll = await book(3);
    const soldOut = await book(1);

    expect({ status: tooMany.status, body: tooMany.body }).toEqual({
      status: 409,
      body: { error: { code: 'NOT_ENOUGH_SEATS', message: expect.any(String) } },
    });
    expect({ seats: seatsAfterRejection, bookings: bookingsAfterRejection }).toEqual({ seats: 3, bookings: [] });
    expect(exactlyAll.status).toBe(201);
    expect({ status: soldOut.status, code: soldOut.body.error.code, seats: await seatsOf(event.id) }).toEqual({
      status: 409,
      code: 'NOT_ENOUGH_SEATS',
      seats: 0,
    });
  });

  it('refuses a started event with 409 EVENT_STARTED and a deleted or unknown event with 404 NOT_FOUND, seats unchanged', async () => {
    const now = testClock.now().getTime();
    const started = await createEvent(db, { code: 'STARTED', startsAt: new Date(now - ONE_DAY_MS), seatsAvailable: 10 });
    const startingNow = await createEvent(db, { code: 'NOW', startsAt: new Date(now), seatsAvailable: 10 });
    const deleted = await createEvent(db, { code: 'GONE', seatsAvailable: 10, deletedAt: new Date(now) });
    const user = await signInAs(db, 'user');
    const book = (eventId: string) =>
      request(app).post(`/api/events/${eventId}/book`).set('Authorization', user.authorization).send({ tickets: 1 });

    const responses = [
      await book(started.id),
      await book(startingNow.id),
      await book(deleted.id),
      await book('00000000-0000-4000-8000-000000000099'),
      await book('not-a-uuid'),
    ];

    const errorOf = (code: string) => ({ error: { code, message: expect.any(String) } });
    expect(responses.map((r) => ({ status: r.status, body: r.body }))).toEqual([
      { status: 409, body: errorOf('EVENT_STARTED') },
      { status: 409, body: errorOf('EVENT_STARTED') },
      { status: 404, body: errorOf('NOT_FOUND') },
      { status: 404, body: errorOf('NOT_FOUND') },
      { status: 404, body: errorOf('NOT_FOUND') },
    ]);
    expect([await seatsOf(started.id), await seatsOf(startingNow.id), await seatsOf(deleted.id)]).toEqual([10, 10, 10]);
    expect(await db.select().from(bookings)).toEqual([]);
  });

  it('lets exactly one of many simultaneous requests win the last seat; the rest get NOT_ENOUGH_SEATS and seats never go below 0', async () => {
    const event = await createEvent(db, { seatsAvailable: 1 });
    const buyers = await Promise.all(Array.from({ length: 10 }, (_, i) => signInAs(db, 'user', `buyer${i}@example.com`)));

    const responses = await Promise.all(
      buyers.map((buyer) =>
        request(app).post(`/api/events/${event.id}/book`).set('Authorization', buyer.authorization).send({ tickets: 1 }),
      ),
    );

    expect(responses.filter((r) => r.status === 201)).toHaveLength(1);
    const losers = responses.filter((r) => r.status !== 201);
    expect(losers.map((r) => [r.status, r.body.error.code])).toEqual(Array(9).fill([409, 'NOT_ENOUGH_SEATS']));
    expect(await seatsOf(event.id)).toBe(0);
    expect(await db.select().from(bookings)).toHaveLength(1);
  });

  it('never oversells when simultaneous multi-ticket requests compete for the remaining seats', async () => {
    const event = await createEvent(db, { seatsAvailable: 5 });
    const buyers = await Promise.all(Array.from({ length: 8 }, (_, i) => signInAs(db, 'user', `buyer${i}@example.com`)));

    const responses = await Promise.all(
      buyers.map((buyer) =>
        request(app).post(`/api/events/${event.id}/book`).set('Authorization', buyer.authorization).send({ tickets: 2 }),
      ),
    );

    const sold = (await db.select().from(bookings)).reduce((total, booking) => total + booking.tickets, 0);
    expect(responses.filter((r) => r.status === 201)).toHaveLength(2);
    expect(responses.filter((r) => r.status === 409)).toHaveLength(6);
    expect({ sold, seats: await seatsOf(event.id) }).toEqual({ sold: 4, seats: 1 });
  });

  it('lets the same user book the same event more than once as separate bookings, and lets an admin book too', async () => {
    const event = await createEvent(db, { seatsAvailable: 10 });
    const user = await signInAs(db, 'user');
    const admin = await signInAs(db, 'admin');
    const book = (authorization: string) =>
      request(app).post(`/api/events/${event.id}/book`).set('Authorization', authorization).send({ tickets: 2 });

    const first = await book(user.authorization);
    const second = await book(user.authorization);
    const byAdmin = await book(admin.authorization);

    expect([first.status, second.status, byAdmin.status]).toEqual([201, 201, 201]);
    expect(new Set([first.body.id, second.body.id, byAdmin.body.id]).size).toBe(3);
    expect((await db.select().from(bookings)).map((b) => b.userId).sort()).toEqual([user.id, user.id, admin.id].sort());
    expect(await seatsOf(event.id)).toBe(4);
  });

  it('keeps an existing booking total unchanged when the event price is changed later', async () => {
    const event = await createEvent(db, { code: 'ROCK-2026', priceMinor: 100000, seatsAvailable: 10 });
    const user = await signInAs(db, 'user');
    const admin = await signInAs(db, 'admin');
    const before = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', user.authorization)
      .send({ tickets: 3 });

    const edit = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', admin.authorization)
      .send({ code: 'ROCK-2026', name: 'Rock Night', venue: 'Arena One', category: 'concert', startsAt: '2026-04-02T18:30:00.000Z', price: 2500 });
    const after = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', user.authorization)
      .send({ tickets: 1 });

    expect([before.body.totalPrice, edit.status, after.body.totalPrice]).toEqual([3000, 200, 2500]);
    const [firstBooking] = await db.select().from(bookings).where(eq(bookings.id, before.body.id));
    expect(firstBooking?.totalMinor).toBe(300000);
  });
});
