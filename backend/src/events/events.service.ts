import type { Db } from '../db/client.js';
import type { Clock } from '../shared/clock.js';
import type { CreateEventInput, UpdateEventInput } from './event-input.js';
import { insertEvent, updateEventById, listUpcomingEvents } from './events.repository.js';

export type EventsServiceDeps = { db: Db; clock: Clock };

export function listUpcoming({ db, clock }: EventsServiceDeps) {
  return listUpcomingEvents(db, clock.now());
}

export async function updateEvent({ db }: EventsServiceDeps, id: string, input: UpdateEventInput) {
  const updated = await updateEventById(db, id, {
    code: input.code.toUpperCase(),
    name: input.name,
    venue: input.venue,
    category: input.category,
    startsAt: input.startsAt,
    priceMinor: Math.round(input.price * 100),
  });
  if (!updated) throw new Error('Event update returned no row');
  return updated;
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
