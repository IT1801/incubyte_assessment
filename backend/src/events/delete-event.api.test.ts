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

  it('rejects a non-admin with 403 FORBIDDEN and answers 404 NOT_FOUND for unknown or already-deleted events', async () => {
    const event = await createEvent(db);
    const user = await signInAs(db, 'user');
    const admin = await signInAs(db, 'admin');
    const remove = (id: string, authorization: string) =>
      request(app).delete(`/api/events/${id}`).set('Authorization', authorization);

    const asUser = await remove(event.id, user.authorization);
    const stillThere = await db.select().from(events).where(eq(events.id, event.id));
    const first = await remove(event.id, admin.authorization);
    const second = await remove(event.id, admin.authorization);
    const unknown = await remove('00000000-0000-4000-8000-000000000099', admin.authorization);

    const errorOf = (code: string) => ({ error: { code, message: expect.any(String) } });
    expect({ status: asUser.status, body: asUser.body }).toEqual({ status: 403, body: errorOf('FORBIDDEN') });
    expect(stillThere[0]?.deletedAt).toBeNull();
    expect(first.status).toBe(204);
    expect([second, unknown].map((r) => ({ status: r.status, body: r.body }))).toEqual([
      { status: 404, body: errorOf('NOT_FOUND') },
      { status: 404, body: errorOf('NOT_FOUND') },
    ]);
  });
});
