import { Router } from 'express';
import { type AuthenticateDeps, createAuthenticate } from '../auth/authenticate.js';
import { requireAdmin } from '../auth/require-admin.js';
import { parseBody, parseIdParam } from '../shared/validation.js';
import { addSeatsSchema, createEventSchema, searchEventsSchema, updateEventSchema } from './event-input.js';
import { addSeats, listAllForAdmin, createEvent, deleteEvent, listUpcoming, updateEvent, type EventsServiceDeps } from './events.service.js';

type EventsDeps = AuthenticateDeps & EventsServiceDeps;
type EventRow = Awaited<ReturnType<typeof listUpcoming>>[number];

export function createEventsRouter(deps: EventsDeps): Router {
  const router = Router();
  const authenticate = createAuthenticate(deps);
  router.get('/', authenticate, async (_req, res) => {
    const rows = await listUpcoming(deps);
    res.status(200).json(rows.map(toEventResponse));
  });
  router.get('/search', authenticate, async (req, res) => {
    const rows = await listUpcoming(deps, parseBody(searchEventsSchema, req.query));
    res.status(200).json(rows.map(toEventResponse));
  });
  router.post('/', authenticate, requireAdmin, async (req, res) => {
    const created = await createEvent(deps, parseBody(createEventSchema(deps.clock.now()), req.body));
    res.status(201).json(toEventResponse(created));
  });
  router.put('/:id', authenticate, requireAdmin, async (req, res) => {
    const input = parseBody(updateEventSchema(deps.clock.now()), req.body);
    const updated = await updateEvent(deps, parseIdParam(req.params.id, 'Event not found'), input);
    res.status(200).json(toEventResponse(updated));
  });
  router.post('/:id/add-seats', authenticate, requireAdmin, async (req, res) => {
    const { seats } = parseBody(addSeatsSchema, req.body);
    const updated = await addSeats(deps, parseIdParam(req.params.id, 'Event not found'), seats);
    res.status(200).json(toEventResponse(updated));
  });
  router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
    await deleteEvent(deps, parseIdParam(req.params.id, 'Event not found'));
    res.status(204).end();
  });
  return router;
}

function toEventResponse(row: EventRow) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    startsAt: row.startsAt,
    price: row.priceMinor / 100,
    seatsAvailable: row.seatsAvailable,
  };
}

export function createAdminEventsRouter(deps: EventsDeps): Router {
  const router = Router();
  router.get('/', createAuthenticate(deps), requireAdmin, async (_req, res) => {
    const rows = await listAllForAdmin(deps);
    res.status(200).json(rows.map((row) => ({ ...toEventResponse(row), isPast: row.isPast })));
  });
  return router;
}
