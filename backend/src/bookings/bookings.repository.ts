import type { DbTransaction } from '../db/client.js';
import { bookings } from './bookings.tables.js';

type NewBooking = typeof bookings.$inferInsert;

export async function insertBooking(tx: DbTransaction, row: NewBooking) {
  const [booking] = await tx.insert(bookings).values(row).returning();
  if (!booking) throw new Error('Booking insert returned no row');
  return booking;
}
