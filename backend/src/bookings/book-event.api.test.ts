import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { signInAs, testClock, testConfig } from '../../test/api-setup.js';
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
});
