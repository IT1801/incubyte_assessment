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
});
