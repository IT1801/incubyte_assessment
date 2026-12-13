import type { Db, DbTransaction } from '../db/client.js';
import { eventNotFound, eventStarted } from '../events/event-errors.js';
import { findEventById, releaseSeats, reserveSeats } from '../events/events.repository.js';
import type { Clock } from '../shared/clock.js';
import { alreadyCancelled, bookingNotFound, notEnoughSeats, notYourBooking } from './booking-errors.js';
import {
  cancelConfirmedBookingBeforeEventStarts,
  cancelConfirmedBookingsOfEvent,
  findBookingWithEvent, insertBooking,
  listBookingsWithEventsOfUser,
} from './bookings.repository.js';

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

export async function cancelBooking({ db, clock }: BookingsDeps, userId: string, bookingId: string) {
  await db.transaction(async (tx) => {
    const cancelled = await cancelConfirmedBookingBeforeEventStarts(tx, { bookingId, userId, now: clock.now() });
    if (!cancelled) return rejectFailedCancellation(db, userId, bookingId);
    await releaseSeats(tx, cancelled.eventId, cancelled.tickets);
  });
  const cancelled = await findBookingWithEvent(db, bookingId);
  if (!cancelled) throw bookingNotFound();
  return cancelled;
}

async function rejectFailedCancellation(db: Db, userId: string, bookingId: string): Promise<never> {
  const found = await findBookingWithEvent(db, bookingId);
  if (!found) throw bookingNotFound();
  if (found.booking.userId !== userId) throw notYourBooking();
  if (found.booking.status === 'cancelled') throw alreadyCancelled();
  throw eventStarted();
}
