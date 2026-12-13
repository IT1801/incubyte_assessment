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

const { db, pool } = createDb(TEST_DATABASE_URL);
const app = createApp({ db, clock: testClock, config: testConfig });

async function statusOf(bookingId: string) {
  const [row] = await db.select().from(bookings).where(eq(bookings.id, bookingId));
  return { status: row?.status, cancelReason: row?.cancelReason };
}

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await pool.end();
});

describe('deleting an event with bookings', () => {
  it('cancels the confirmed bookings of an upcoming event with reason "Event cancelled" without returning seats', async () => {
    const doomed = await createEvent(db, { code: 'DOOMED', seatsAvailable: 8 });
    const other = await createEvent(db, { code: 'OTHER', seatsAvailable: 8 });
    const user = await signInAs(db, 'user');
    const admin = await signInAs(db, 'admin');
    const confirmed = await createBooking(db, { userId: user.id, eventId: doomed.id });
    const alreadyCancelled = await createBooking(db, {
      userId: user.id,
      eventId: doomed.id,
      status: 'cancelled',
      cancelReason: 'Changed my mind',
    });
    const otherEventBooking = await createBooking(db, { userId: user.id, eventId: other.id });

    const response = await request(app).delete(`/api/events/${doomed.id}`).set('Authorization', admin.authorization);

    expect(response.status).toBe(204);
    expect(await statusOf(confirmed.id)).toEqual({ status: 'cancelled', cancelReason: 'Event cancelled' });
    expect(await statusOf(alreadyCancelled.id)).toEqual({ status: 'cancelled', cancelReason: 'Changed my mind' });
    expect(await statusOf(otherEventBooking.id)).toEqual({ status: 'confirmed', cancelReason: null });
    const [doomedRow] = await db.select().from(events).where(eq(events.id, doomed.id));
    expect(doomedRow?.seatsAvailable).toBe(8);
  });

  it('leaves the bookings of an event that has already started unchanged when it is deleted', async () => {
    const started = await createEvent(db, { startsAt: new Date(testClock.now().getTime() - ONE_DAY_MS) });
    const user = await signInAs(db, 'user');
    const admin = await signInAs(db, 'admin');
    const booking = await createBooking(db, { userId: user.id, eventId: started.id });

    const response = await request(app).delete(`/api/events/${started.id}`).set('Authorization', admin.authorization);

    expect(response.status).toBe(204);
    expect(await statusOf(booking.id)).toEqual({ status: 'confirmed', cancelReason: null });
  });
});
