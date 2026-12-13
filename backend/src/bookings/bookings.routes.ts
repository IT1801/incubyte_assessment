import { Router } from 'express';
import { type AuthenticateDeps, createAuthenticate, currentUser } from '../auth/authenticate.js';
import { parseBody, parseIdParam } from '../shared/validation.js';
import { bookTicketsSchema } from './booking-input.js';
import { type BookingsDeps, bookTickets } from './bookings.service.js';
import type { bookings } from './bookings.tables.js';

type BookingsRoutesDeps = AuthenticateDeps & BookingsDeps;
type BookingRow = typeof bookings.$inferSelect;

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
