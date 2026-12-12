import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createEvent } from '../../test/factories.js';
import { createDb } from '../db/client.js';
import { events } from './events.tables.js';

const CHECK_VIOLATION = '23514';
const UNIQUE_VIOLATION = '23505';

const { db, pool } = createDb(TEST_DATABASE_URL);

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await resetDb(db);
  await pool.end();
});

describe('events table', () => {
  it('the database rejects an event with negative seats available', async () => {
    const insertOutcome = await createEvent(db, { seatsAvailable: -1 }).then(
      () => 'inserted',
      (error: unknown) => (error as { cause?: { code?: string } }).cause?.code,
    );
    const storedEvents = await db.select().from(events);

    expect({ insertOutcome, storedEventCount: storedEvents.length }).toEqual({
      insertOutcome: CHECK_VIOLATION,
      storedEventCount: 0,
    });
  });

  it('the database rejects an event with a negative price', async () => {
    const insertOutcome = await createEvent(db, { priceMinor: -1 }).then(
      () => 'inserted',
      (error: unknown) => (error as { cause?: { code?: string } }).cause?.code,
    );
    const storedEvents = await db.select().from(events);

    expect({ insertOutcome, storedEventCount: storedEvents.length }).toEqual({
      insertOutcome: CHECK_VIOLATION,
      storedEventCount: 0,
    });
  });

  it('the database rejects a second event with an existing code', async () => {
    await createEvent(db, { code: 'ROCK-2026' });

    const insertOutcome = await createEvent(db, {
      code: 'ROCK-2026',
      name: 'Another show',
    }).then(
      () => 'inserted',
      (error: unknown) => (error as { cause?: { code?: string } }).cause?.code,
    );
    const storedEvents = await db.select().from(events);

    expect({ insertOutcome, storedEventCount: storedEvents.length }).toEqual({
      insertOutcome: UNIQUE_VIOLATION,
      storedEventCount: 1,
    });
  });
});
