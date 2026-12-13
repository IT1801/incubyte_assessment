import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ONE_DAY_MS, signInAs, testClock, testConfig } from '../../test/api-setup.js';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createBooking, createEvent } from '../../test/factories.js';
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

async function bookingState(bookingId: string) {
  const [row] = await db.select().from(bookings).where(eq(bookings.id, bookingId));
  return { status: row?.status, cancelReason: row?.cancelReason };
}

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await pool.end();
});

describe('POST /api/bookings/:id/cancel', () => {
  it('lets the owner cancel a booking before the event starts: 200 with the booking, tickets returned to the seats', async () => {
    const event = await createEvent(db, { seatsAvailable: 8 });
    const user = await signInAs(db, 'user');
    const booking = await createBooking(db, { userId: user.id, eventId: event.id, tickets: 2, totalMinor: 299900 });

    const response = await request(app).post(`/api/bookings/${booking.id}/cancel`).set('Authorization', user.authorization);

    expect({ status: response.status, body: response.body }).toEqual({
      status: 200,
      body: {
        id: booking.id,
        tickets: 2,
        totalPrice: 2999,
        bookedAt: booking.bookedAt.toISOString(),
        status: 'cancelled',
        cancelReason: null,
        event: {
          id: event.id,
          code: 'ROCK-2026',
          name: 'Rock Night',
          venue: 'Arena One',
          category: 'concert',
          startsAt: event.startsAt.toISOString(),
        },
      },
    });
    expect(await bookingState(booking.id)).toEqual({ status: 'cancelled', cancelReason: null });
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('answers 401 without an access token and leaves the booking confirmed', async () => {
    const event = await createEvent(db, { seatsAvailable: 8 });
    const user = await signInAs(db, 'user');
    const booking = await createBooking(db, { userId: user.id, eventId: event.id, tickets: 2, totalMinor: 299900 });

    const response = await request(app).post(`/api/bookings/${booking.id}/cancel`);

    expect(response.status).toBe(401);
    expect(await bookingState(booking.id)).toEqual({ status: 'confirmed', cancelReason: null });
    expect(await seatsOf(event.id)).toBe(8);
  });

  it('refuses with 403 for someone else\'s booking, 404 for an unknown one, 409 ALREADY_CANCELLED and 409 EVENT_STARTED, seats unchanged every time', async () => {
    const upcoming = await createEvent(db, { code: 'UPCOMING', seatsAvailable: 8 });
    const started = await createEvent(db, { code: 'STARTED', startsAt: new Date(testClock.now().getTime() - ONE_DAY_MS), seatsAvailable: 8 });
    const ana = await signInAs(db, 'user', 'ana@example.com');
    const ben = await signInAs(db, 'user', 'ben@example.com');
    const anasBooking = await createBooking(db, { userId: ana.id, eventId: upcoming.id });
    const alreadyCancelled = await createBooking(db, { userId: ana.id, eventId: upcoming.id, status: 'cancelled', cancelReason: 'Event cancelled' });
    const startedBooking = await createBooking(db, { userId: ana.id, eventId: started.id });
    const cancel = (bookingId: string, authorization: string) =>
      request(app).post(`/api/bookings/${bookingId}/cancel`).set('Authorization', authorization);

    const responses = [
      await cancel(anasBooking.id, ben.authorization),
      await cancel('00000000-0000-4000-8000-000000000099', ana.authorization),
      await cancel('not-a-uuid', ana.authorization),
      await cancel(alreadyCancelled.id, ana.authorization),
      await cancel(startedBooking.id, ana.authorization),
    ];

    const errorOf = (code: string) => ({ error: { code, message: expect.any(String) } });
    expect(responses.map((r) => ({ status: r.status, body: r.body }))).toEqual([
      { status: 403, body: errorOf('FORBIDDEN') },
      { status: 404, body: errorOf('NOT_FOUND') },
      { status: 404, body: errorOf('NOT_FOUND') },
      { status: 409, body: errorOf('ALREADY_CANCELLED') },
      { status: 409, body: errorOf('EVENT_STARTED') },
    ]);
    expect([await seatsOf(upcoming.id), await seatsOf(started.id)]).toEqual([8, 8]);
    expect(await bookingState(anasBooking.id)).toEqual({ status: 'confirmed', cancelReason: null });
    expect(await bookingState(alreadyCancelled.id)).toEqual({ status: 'cancelled', cancelReason: 'Event cancelled' });
    expect(await bookingState(startedBooking.id)).toEqual({ status: 'confirmed', cancelReason: null });
  });

  it('lets exactly one of two simultaneous cancels of the same booking succeed and returns the seats once', async () => {
    const event = await createEvent(db, { seatsAvailable: 8 });
    const user = await signInAs(db, 'user');
    const booking = await createBooking(db, { userId: user.id, eventId: event.id, tickets: 2 });

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app).post(`/api/bookings/${booking.id}/cancel`).set('Authorization', user.authorization),
      ),
    );

    expect(responses.filter((r) => r.status === 200)).toHaveLength(1);
    expect(responses.filter((r) => r.status !== 200).map((r) => [r.status, r.body.error.code])).toEqual(
      Array(4).fill([409, 'ALREADY_CANCELLED']),
    );
    expect(await seatsOf(event.id)).toBe(10);
    expect(await bookingState(booking.id)).toEqual({ status: 'cancelled', cancelReason: null });
  });
});
