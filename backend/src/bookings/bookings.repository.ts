import { and, desc, eq } from 'drizzle-orm';
import type { Db, DbTransaction } from '../db/client.js';
import { events } from '../events/events.tables.js';
import { bookings } from './bookings.tables.js';

type NewBooking = typeof bookings.$inferInsert;

export async function insertBooking(tx: DbTransaction, row: NewBooking) {
  const [booking] = await tx.insert(bookings).values(row).returning();
  if (!booking) throw new Error('Booking insert returned no row');
  return booking;
}

export async function cancelConfirmedBookingsOfEvent(tx: DbTransaction, eventId: string, reason: string) {
  await tx
    .update(bookings)
    .set({ status: 'cancelled', cancelReason: reason })
    .where(and(eq(bookings.eventId, eventId), eq(bookings.status, 'confirmed')));
}

export async function listBookingsWithEventsOfUser(db: Db, userId: string) {
  return db
    .select({ booking: bookings, event: events })
    .from(bookings)
    .innerJoin(events, eq(bookings.eventId, events.id))
    .where(eq(bookings.userId, userId))
    .orderBy(desc(bookings.bookedAt), desc(bookings.id));
}
