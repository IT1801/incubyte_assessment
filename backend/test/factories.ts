import type { Db } from '../src/db/client.js';
import { events } from '../src/events/events.tables.js';

type NewEvent = typeof events.$inferInsert;

const ONE_DAY_AFTER_TEST_CLOCK = new Date('2026-03-02T10:00:00Z');

export async function createEvent(db: Db, overrides: Partial<NewEvent> = {}) {
  const [event] = await db
    .insert(events)
    .values({
      code: 'ROCK-2026',
      name: 'Rock Night',
      venue: 'Arena One',
      category: 'concert',
      startsAt: ONE_DAY_AFTER_TEST_CLOCK,
      priceMinor: 149950,
      seatsAvailable: 120,
      ...overrides,
    })
    .returning();
  if (!event) throw new Error('Event insert returned no row');
  return event;
}
