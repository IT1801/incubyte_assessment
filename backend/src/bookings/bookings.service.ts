import type { Db, DbTransaction } from '../db/client.js';
import { eventNotFound, eventStarted } from '../events/event-errors.js';
import { findEventById, reserveSeats } from '../events/events.repository.js';
import type { Clock } from '../shared/clock.js';
import { notEnoughSeats } from './booking-errors.js';
import { cancelConfirmedBookingsOfEvent, insertBooking, listBookingsWithEventsOfUser } from './bookings.repository.js';

export const EVENT_CANCELLED_REASON = 'Event cancelled';

export type BookingsDeps = { db: Db; clock: Clock };

export function bookTickets({ db, clock }: BookingsDeps, userId: string, eventId: string, tickets: number) {
  return db.transaction(async (tx) => {
    const now = clock.now();
    const reserved = await reserveSeats(tx, eventId, now, tickets);
    if (!reserved) return rejectFailedReservation(db, eventId, now);
    return insertBooking(tx, {
      userId,
      eventId,
      tickets,
      totalMinor: reserved.priceMinor * tickets,
      bookedAt: now,
    });
  });
}

async function rejectFailedReservation(db: Db, eventId: string, now: Date): Promise<never> {
  const event = await findEventById(db, eventId);
  if (!event) throw eventNotFound();
  throw event.startsAt <= now ? eventStarted() : notEnoughSeats();
}

export async function cancelBookingsOfDeletedEvent(eventId: string, tx: DbTransaction): Promise<void> {
  await cancelConfirmedBookingsOfEvent(tx, eventId, EVENT_CANCELLED_REASON);
}

export function listMyBookings({ db }: BookingsDeps, userId: string) {
  return listBookingsWithEventsOfUser(db, userId);
}
