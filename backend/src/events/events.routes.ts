import { Router } from 'express';
import { type AuthenticateDeps, createAuthenticate } from '../auth/authenticate.js';
import { requireAdmin } from '../auth/require-admin.js';
import { parseBody } from '../shared/validation.js';
import { createEventSchema } from './event-input.js';
import { createEvent, listUpcoming, type EventsServiceDeps } from './events.service.js';

type EventsDeps = AuthenticateDeps & EventsServiceDeps;
type EventRow = Awaited<ReturnType<typeof listUpcoming>>[number];

export function createEventsRouter(deps: EventsDeps): Router {
  const router = Router();
  const authenticate = createAuthenticate(deps);
  router.get('/', authenticate, async (_req, res) => {
    const rows = await listUpcoming(deps);
    res.status(200).json(rows.map(toEventResponse));
  });
  router.post('/', authenticate, requireAdmin, async (req, res) => {
    const created = await createEvent(deps, parseBody(createEventSchema(deps.clock.now()), req.body));
    res.status(201).json(toEventResponse(created));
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
