import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { signInAs, testClock, testConfig } from '../../test/api-setup.js';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createApp } from '../app.js';
import { createDb } from '../db/client.js';
import { events } from './events.tables.js';

const { db, pool } = createDb(TEST_DATABASE_URL);
const app = createApp({ db, clock: testClock, config: testConfig });

const validBody = {
  code: 'ROCK-2026',
  name: 'Rock Night',
  venue: 'Arena One',
  category: 'concert',
  startsAt: '2026-03-14T14:00:00.000Z',
  price: 1499.5,
  seatsAvailable: 120,
};

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await pool.end();
});

describe('POST /api/events', () => {
  it('lets an admin create an event, answering 201 with the event and storing the price in paise', async () => {
    const admin = await signInAs(db, 'admin');

    const response = await request(app).post('/api/events').set('Authorization', admin.authorization).send(validBody);

    const stored = await db.select().from(events);
    expect({ status: response.status, body: response.body }).toEqual({
      status: 201,
      body: { id: expect.any(String), ...validBody },
    });
    expect(stored).toEqual([
      expect.objectContaining({ id: response.body.id, code: 'ROCK-2026', priceMinor: 149950, seatsAvailable: 120 }),
    ]);
  });

  it('rejects a non-admin with 403 FORBIDDEN and creates no event', async () => {
    const user = await signInAs(db, 'user');

    const response = await request(app).post('/api/events').set('Authorization', user.authorization).send(validBody);

    expect({ status: response.status, body: response.body, stored: await db.select().from(events) }).toEqual({
      status: 403,
      body: { error: { code: 'FORBIDDEN', message: expect.any(String) } },
      stored: [],
    });
  });

  it('rejects invalid input with 400 VALIDATION_FAILED naming the field, and creates no event', async () => {
    const admin = await signInAs(db, 'admin');
    const invalid: Array<[string, Record<string, unknown>]> = [
      ['code', { code: 'AB' }],
      ['code', { code: 'A'.repeat(21) }],
      ['code', { code: 'ROCK_2026' }],
      ['name', { name: '   ' }],
      ['name', { name: undefined }],
      ['venue', { venue: '' }],
      ['category', { category: 'party' }],
      ['price', { price: -1 }],
      ['price', { price: 10.999 }],
      ['price', { price: '10' }],
      ['seatsAvailable', { seatsAvailable: 1.5 }],
      ['seatsAvailable', { seatsAvailable: -1 }],
      ['startsAt', { startsAt: 'not-a-date' }],
      ['startsAt', { startsAt: testClock.now().toISOString() }],
      ['startsAt', { startsAt: '2026-02-28T10:00:00.000Z' }],
    ];

    const outcomes = [];
    for (const [field, override] of invalid) {
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', admin.authorization)
        .send({ ...validBody, ...override });
      outcomes.push({
        override,
        status: response.status,
        code: response.body.error?.code,
        fields: Object.keys(response.body.error?.fields ?? {}),
        expectedField: field,
      });
    }

    expect(outcomes).toEqual(
      invalid.map(([field, override]) => ({
        override,
        status: 400,
        code: 'VALIDATION_FAILED',
        fields: [field],
        expectedField: field,
      })),
    );
    expect(await db.select().from(events)).toEqual([]);
  });

  it('accepts the boundary values: 3 and 20 character codes, free event, zero seats, one second in the future', async () => {
    const admin = await signInAs(db, 'admin');
    const boundaries = [
      { code: 'ABC', price: 0, seatsAvailable: 0 },
      { code: 'A-'.repeat(10), startsAt: '2026-03-01T10:00:01.000Z', price: 19.99 },
    ];

    const statuses = [];
    for (const override of boundaries) {
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', admin.authorization)
        .send({ ...validBody, ...override });
      statuses.push(response.status);
    }

    expect(statuses).toEqual([201, 201]);
    expect((await db.select().from(events)).map((event) => event.priceMinor).sort((a, b) => a - b)).toEqual([0, 1999]);
  });

  it('stores the code in uppercase and rejects a code already used in any letter case with 409 EVENT_CODE_TAKEN', async () => {
    const admin = await signInAs(db, 'admin');

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', admin.authorization)
      .send({ ...validBody, code: 'rock-2026' });
    const duplicate = await request(app)
      .post('/api/events')
      .set('Authorization', admin.authorization)
      .send({ ...validBody, code: 'Rock-2026', name: 'Second Rock Night' });

    expect({ created: [created.status, created.body.code], duplicate: [duplicate.status, duplicate.body] }).toEqual({
      created: [201, 'ROCK-2026'],
      duplicate: [
        409,
        { error: { code: 'EVENT_CODE_TAKEN', message: expect.any(String), fields: { code: expect.any(String) } } },
      ],
    });
    expect((await db.select().from(events)).map((event) => [event.code, event.name])).toEqual([
      ['ROCK-2026', 'Rock Night'],
    ]);
  });
});
