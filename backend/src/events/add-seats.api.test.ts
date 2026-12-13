import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { signInAs, testClock, testConfig } from '../../test/api-setup.js';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createEvent } from '../../test/factories.js';
import { createApp } from '../app.js';
import { createDb } from '../db/client.js';
import { events } from './events.tables.js';

const { db, pool } = createDb(TEST_DATABASE_URL);
const app = createApp({ db, clock: testClock, config: testConfig });

async function seatsOf(id: string): Promise<number | undefined> {
  const [row] = await db.select().from(events).where(eq(events.id, id));
  return row?.seatsAvailable;
}

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await pool.end();
});

describe('POST /api/events/:id/add-seats', () => {
  it('lets an admin add seats, answering 200 with the event and the seat count increased', async () => {
    const event = await createEvent(db, { seatsAvailable: 120 });
    const admin = await signInAs(db, 'admin');

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', admin.authorization)
      .send({ seats: 50 });

    expect({ status: response.status, body: response.body }).toEqual({
      status: 200,
      body: {
        id: event.id,
        code: 'ROCK-2026',
        name: 'Rock Night',
        venue: 'Arena One',
        category: 'concert',
        startsAt: event.startsAt.toISOString(),
        price: 1499.5,
        seatsAvailable: 170,
      },
    });
    expect(await seatsOf(event.id)).toBe(170);
  });

  it('rejects a seat count that is not a whole number of at least 1 with 400 VALIDATION_FAILED, leaving seats unchanged', async () => {
    const event = await createEvent(db, { seatsAvailable: 120 });
    const admin = await signInAs(db, 'admin');
    const invalidBodies = [{ seats: 0 }, { seats: -5 }, { seats: 1.5 }, { seats: '10' }, {}];

    const responses = [];
    for (const body of invalidBodies) {
      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', admin.authorization)
        .send(body);
      responses.push({ status: response.status, code: response.body.error?.code, fields: Object.keys(response.body.error?.fields ?? {}) });
    }

    expect(responses).toEqual(invalidBodies.map(() => ({ status: 400, code: 'VALIDATION_FAILED', fields: ['seats'] })));
    expect(await seatsOf(event.id)).toBe(120);
  });

  it('refuses a started event with 409 EVENT_STARTED, a non-admin with 403 FORBIDDEN and an unknown id with 404 NOT_FOUND, seats unchanged', async () => {
    const started = await createEvent(db, { code: 'STARTED', startsAt: new Date(testClock.now().getTime() - 3600_000), seatsAvailable: 10 });
    const upcoming = await createEvent(db, { code: 'UPCOMING', seatsAvailable: 10 });
    const admin = await signInAs(db, 'admin');
    const user = await signInAs(db, 'user');
    const addSeats = (id: string, authorization: string) =>
      request(app).post(`/api/events/${id}/add-seats`).set('Authorization', authorization).send({ seats: 5 });

    const onStarted = await addSeats(started.id, admin.authorization);
    const asUser = await addSeats(upcoming.id, user.authorization);
    const unknown = await addSeats('00000000-0000-4000-8000-000000000099', admin.authorization);

    const errorOf = (code: string) => ({ error: { code, message: expect.any(String) } });
    expect([onStarted, asUser, unknown].map((r) => ({ status: r.status, body: r.body }))).toEqual([
      { status: 409, body: errorOf('EVENT_STARTED') },
      { status: 403, body: errorOf('FORBIDDEN') },
      { status: 404, body: errorOf('NOT_FOUND') },
    ]);
    expect([await seatsOf(started.id), await seatsOf(upcoming.id)]).toEqual([10, 10]);
  });
});
