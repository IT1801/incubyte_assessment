import { and, eq } from 'drizzle-orm';
import type { DbTransaction } from '../db/client.js';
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
