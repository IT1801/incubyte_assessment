import { Router } from 'express';
import { type AuthenticateDeps, createAuthenticate } from '../auth/authenticate.js';
import type { Db } from '../db/client.js';
import { listUpcomingEvents } from './events.repository.js';

type EventsDeps = AuthenticateDeps & { db: Db };
type EventRow = Awaited<ReturnType<typeof listUpcomingEvents>>[number];

export function createEventsRouter(deps: EventsDeps): Router {
  const router = Router();
  router.get('/', createAuthenticate(deps), async (_req, res) => {
    const rows = await listUpcomingEvents(deps.db, deps.clock.now());
    res.status(200).json(rows.map(toEventResponse));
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
