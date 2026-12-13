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

const changes = {
  code: 'jazz-2026',
  name: 'Jazz Evening',
  venue: 'Blue Hall',
  category: 'theatre',
  startsAt: '2026-04-02T18:30:00.000Z',
  price: 799,
};

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await pool.end();
});

describe('PUT /api/events/:id', () => {
  it('lets an admin change the editable fields, answering 200 with the event and leaving seats unchanged even if sent', async () => {
    const event = await createEvent(db, { seatsAvailable: 120 });
    const admin = await signInAs(db, 'admin');

    const response = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', admin.authorization)
      .send({ ...changes, seatsAvailable: 5 });

    expect({ status: response.status, body: response.body }).toEqual({
      status: 200,
      body: { id: event.id, ...changes, code: 'JAZZ-2026', price: 799, seatsAvailable: 120 },
    });
    const [stored] = await db.select().from(events).where(eq(events.id, event.id));
    expect(stored).toMatchObject({ code: 'JAZZ-2026', priceMinor: 79900, seatsAvailable: 120 });
  });

  it('rejects a code used by another event in any letter case with 409 EVENT_CODE_TAKEN, but allows keeping its own code', async () => {
    await createEvent(db, { code: 'ROCK-2026', name: 'Rock Night' });
    const jazz = await createEvent(db, { code: 'JAZZ-2026', name: 'Jazz Evening' });
    const admin = await signInAs(db, 'admin');

    const taken = await request(app)
      .put(`/api/events/${jazz.id}`)
      .set('Authorization', admin.authorization)
      .send({ ...changes, code: 'rock-2026' });
    const unchanged = await db.select().from(events).where(eq(events.id, jazz.id));
    const ownCode = await request(app)
      .put(`/api/events/${jazz.id}`)
      .set('Authorization', admin.authorization)
      .send({ ...changes, code: 'Jazz-2026', name: 'Renamed Jazz' });

    expect({ status: taken.status, body: taken.body }).toEqual({
      status: 409,
      body: { error: { code: 'EVENT_CODE_TAKEN', message: expect.any(String), fields: { code: expect.any(String) } } },
    });
    expect(unchanged).toEqual([jazz]);
    expect({ status: ownCode.status, code: ownCode.body.code, name: ownCode.body.name }).toEqual({
      status: 200,
      code: 'JAZZ-2026',
      name: 'Renamed Jazz',
    });
  });

  it('rejects a start time that is not in the future with 400, and refuses to edit an event that has already started with 409 EVENT_STARTED', async () => {
    const upcoming = await createEvent(db, { code: 'UPCOMING' });
    const startedAnHourAgo = await createEvent(db, { code: 'STARTED-1', startsAt: new Date(testClock.now().getTime() - 3600_000) });
    const startingNow = await createEvent(db, { code: 'STARTED-2', startsAt: testClock.now() });
    const admin = await signInAs(db, 'admin');
    const put = (id: string, body: object) =>
      request(app).put(`/api/events/${id}`).set('Authorization', admin.authorization).send(body);

    const pastStart = await put(upcoming.id, { ...changes, startsAt: '2026-02-28T10:00:00.000Z' });
    const started = await put(startedAnHourAgo.id, changes);
    const startingExactlyNow = await put(startingNow.id, changes);

    expect({ status: pastStart.status, code: pastStart.body.error.code, fields: Object.keys(pastStart.body.error.fields) }).toEqual({
      status: 400,
      code: 'VALIDATION_FAILED',
      fields: ['startsAt'],
    });
    const startedError = { status: 409, body: { error: { code: 'EVENT_STARTED', message: expect.any(String) } } };
    expect({ status: started.status, body: started.body }).toEqual(startedError);
    expect({ status: startingExactlyNow.status, body: startingExactlyNow.body }).toEqual(startedError);
    expect(await db.select().from(events).where(eq(events.id, startedAnHourAgo.id))).toEqual([startedAnHourAgo]);
    expect(await db.select().from(events).where(eq(events.id, upcoming.id))).toEqual([upcoming]);
  });

  it('rejects a non-admin with 403 FORBIDDEN without changing the event, and answers 404 NOT_FOUND for an unknown id', async () => {
    const event = await createEvent(db);
    const user = await signInAs(db, 'user');
    const admin = await signInAs(db, 'admin');

    const asUser = await request(app).put(`/api/events/${event.id}`).set('Authorization', user.authorization).send(changes);
    const unknown = await request(app)
      .put('/api/events/00000000-0000-4000-8000-000000000099')
      .set('Authorization', admin.authorization)
      .send(changes);
    const malformedId = await request(app).put('/api/events/not-a-uuid').set('Authorization', admin.authorization).send(changes);

    expect({ status: asUser.status, body: asUser.body }).toEqual({
      status: 403,
      body: { error: { code: 'FORBIDDEN', message: expect.any(String) } },
    });
    const notFound = { status: 404, body: { error: { code: 'NOT_FOUND', message: expect.any(String) } } };
    expect({ status: unknown.status, body: unknown.body }).toEqual(notFound);
    expect({ status: malformedId.status, body: malformedId.body }).toEqual(notFound);
    expect(await db.select().from(events)).toEqual([event]);
  });
});
