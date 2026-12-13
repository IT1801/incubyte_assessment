import type { Db } from '../src/db/client.js';
import { bookings } from '../src/bookings/bookings.tables.js';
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

type NewBooking = typeof bookings.$inferInsert;

export async function createBooking(db: Db, overrides: Pick<NewBooking, 'userId' | 'eventId'> & Partial<NewBooking>) {
  const [booking] = await db
    .insert(bookings)
    .values({ tickets: 2, totalMinor: 299900, bookedAt: new Date('2026-03-01T09:00:00Z'), ...overrides })
    .returning();
  if (!booking) throw new Error('Booking insert returned no row');
  return booking;
}
