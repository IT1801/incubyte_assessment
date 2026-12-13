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
});
