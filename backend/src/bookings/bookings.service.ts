import type { Db } from '../db/client.js';
import { reserveSeats } from '../events/events.repository.js';
import type { Clock } from '../shared/clock.js';
import { notEnoughSeats } from './booking-errors.js';
import { insertBooking } from './bookings.repository.js';

export type BookingsDeps = { db: Db; clock: Clock };

export function bookTickets({ db, clock }: BookingsDeps, userId: string, eventId: string, tickets: number) {
  return db.transaction(async (tx) => {
    const now = clock.now();
    const reserved = await reserveSeats(tx, eventId, now, tickets);
    if (!reserved) throw notEnoughSeats();
    return insertBooking(tx, {
      userId,
      eventId,
      tickets,
      totalMinor: reserved.priceMinor * tickets,
      bookedAt: now,
    });
  });
}
