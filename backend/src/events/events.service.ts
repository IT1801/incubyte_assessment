import type { Db, DbTransaction } from '../db/client.js';
import type { Clock } from '../shared/clock.js';
import type { CreateEventInput, SearchEventsInput, UpdateEventInput } from './event-input.js';
import { eventNotFound, eventStarted } from './event-errors.js';
import { addSeatsToUpcomingEvent, listAllEvents, findEventById, insertEvent, softDeleteEvent, updateUpcomingEventById, listUpcomingEvents } from './events.repository.js';

export type OnEventDeleted = (eventId: string, tx: DbTransaction) => Promise<void>;

export type EventsServiceDeps = { db: Db; clock: Clock; onEventDeleted: OnEventDeleted };

export function listUpcoming({ db, clock }: EventsServiceDeps, filters?: SearchEventsInput) {
  return listUpcomingEvents(db, clock.now(), filters);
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
  return updated ?? rejectUnchangedEvent(db, id);
}

export async function addSeats({ db, clock }: EventsServiceDeps, id: string, seats: number) {
  const updated = await addSeatsToUpcomingEvent(db, id, clock.now(), seats);
  return updated ?? rejectUnchangedEvent(db, id);
}

async function rejectUnchangedEvent(db: Db, id: string): Promise<never> {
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

export async function deleteEvent({ db, clock, onEventDeleted }: EventsServiceDeps, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const now = clock.now();
    const deleted = await softDeleteEvent(tx, id, now);
    if (!deleted) throw eventNotFound();
    if (deleted.startsAt > now) await onEventDeleted(id, tx);
  });
}

export async function listAllForAdmin({ db, clock }: EventsServiceDeps) {
  const now = clock.now();
  const rows = await listAllEvents(db);
  return rows.map((row) => ({ ...row, isPast: row.startsAt <= now }));
}
