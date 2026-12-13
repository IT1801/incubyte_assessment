import type { Db } from '../db/client.js';
import type { Clock } from '../shared/clock.js';
import type { CreateEventInput } from './event-input.js';
import { insertEvent, listUpcomingEvents } from './events.repository.js';

export type EventsServiceDeps = { db: Db; clock: Clock };

export function listUpcoming({ db, clock }: EventsServiceDeps) {
  return listUpcomingEvents(db, clock.now());
}

export function createEvent({ db }: EventsServiceDeps, input: CreateEventInput) {
  return insertEvent(db, {
    code: input.code.toUpperCase(),
    name: input.name,
    venue: input.venue,
    category: input.category,
    startsAt: input.startsAt,
    priceMinor: Math.round(input.price * 100),
    seatsAvailable: input.seatsAvailable,
  });
}
