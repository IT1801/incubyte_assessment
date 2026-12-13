import { Router } from 'express';
import { type AuthenticateDeps, createAuthenticate, currentUser } from '../auth/authenticate.js';
import { parseBody, parseIdParam } from '../shared/validation.js';
import { bookTicketsSchema } from './booking-input.js';
import { type BookingsDeps, bookTickets, cancelBooking, listMyBookings } from './bookings.service.js';
import type { events } from '../events/events.tables.js';
import type { bookings } from './bookings.tables.js';

type BookingsRoutesDeps = AuthenticateDeps & BookingsDeps;
type BookingRow = typeof bookings.$inferSelect;
type EventRow = typeof events.$inferSelect;

export function createBookEventRouter(deps: BookingsRoutesDeps): Router {
  const router = Router();
  router.post('/:id/book', createAuthenticate(deps), async (req, res) => {
    const { tickets } = parseBody(bookTicketsSchema, req.body);
    const eventId = parseIdParam(req.params.id, 'Event not found');
    const booking = await bookTickets(deps, currentUser(res).userId, eventId, tickets);
    res.status(201).json(toBookingResponse(booking));
  });
  return router;
}

export function createMyBookingsRouter(deps: BookingsRoutesDeps): Router {
  const router = Router();
  router.get('/me', createAuthenticate(deps), async (_req, res) => {
    const rows = await listMyBookings(deps, currentUser(res).userId);
    res.status(200).json(rows.map(({ booking, event }) => toMyBookingResponse(booking, event)));
  });
  router.post('/:id/cancel', createAuthenticate(deps), async (req, res) => {
    const bookingId = parseIdParam(req.params.id, 'Booking not found');
    const { booking, event } = await cancelBooking(deps, currentUser(res).userId, bookingId);
    res.status(200).json(toMyBookingResponse(booking, event));
  });
  return router;
}

function toMyBookingResponse(booking: BookingRow, event: EventRow) {
  return {
    id: booking.id,
    tickets: booking.tickets,
    totalPrice: booking.totalMinor / 100,
    bookedAt: booking.bookedAt,
    status: booking.status,
    cancelReason: booking.cancelReason,
    event: {
      id: event.id,
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      startsAt: event.startsAt,
    },
  };
}

function toBookingResponse(row: BookingRow) {
  return {
    id: row.id,
    eventId: row.eventId,
    tickets: row.tickets,
    totalPrice: row.totalMinor / 100,
    bookedAt: row.bookedAt,
    status: row.status,
  };
}
