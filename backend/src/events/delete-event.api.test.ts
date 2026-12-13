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

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await pool.end();
});

describe('DELETE /api/events/:id', () => {
  it('soft-deletes the event with 204, hides it from the upcoming list, and makes it uneditable (404)', async () => {
    const doomed = await createEvent(db, { code: 'DOOMED', name: 'Doomed Show' });
    await createEvent(db, { code: 'KEPT', name: 'Kept Show' });
    const admin = await signInAs(db, 'admin');

    const deleted = await request(app).delete(`/api/events/${doomed.id}`).set('Authorization', admin.authorization);
    const list = await request(app).get('/api/events').set('Authorization', admin.authorization);
    const edit = await request(app)
      .put(`/api/events/${doomed.id}`)
      .set('Authorization', admin.authorization)
      .send({ code: 'DOOMED', name: 'Revived', venue: 'Arena One', category: 'concert', startsAt: '2026-04-02T18:30:00.000Z', price: 10 });
    const addSeats = await request(app)
      .post(`/api/events/${doomed.id}/add-seats`)
      .set('Authorization', admin.authorization)
      .send({ seats: 5 });

    expect({ status: deleted.status, body: deleted.body }).toEqual({ status: 204, body: {} });
    expect(list.body.map((event: { code: string }) => event.code)).toEqual(['KEPT']);
    expect([edit.status, addSeats.status]).toEqual([404, 404]);
    const [row] = await db.select().from(events).where(eq(events.id, doomed.id));
    expect(row).toMatchObject({ name: 'Doomed Show', seatsAvailable: 120, deletedAt: testClock.now() });
  });
});
