import type { Db } from '../db/client.js';
import type { Clock } from '../shared/clock.js';
import type { CreateEventInput, UpdateEventInput } from './event-input.js';
import { eventNotFound, eventStarted } from './event-errors.js';
import { findEventById, insertEvent, updateUpcomingEventById, listUpcomingEvents } from './events.repository.js';

export type EventsServiceDeps = { db: Db; clock: Clock };

export function listUpcoming({ db, clock }: EventsServiceDeps) {
  return listUpcomingEvents(db, clock.now());
}

export async function updateEvent({ db, clock }: EventsServiceDeps, id: string, input: UpdateEventInput) {
  const updated = await updateUpcomingEventById(db, id, clock.now(), {
    code: input.code.toUpperCase(),
    name: input.name,
    venue: input.venue,
    category: input.category,
    startsAt: input.startsAt,
    priceMinor: Math.round(input.price * 100),
  });
  if (updated) return updated;
  throw (await findEventById(db, id)) ? eventStarted() : eventNotFound();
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
