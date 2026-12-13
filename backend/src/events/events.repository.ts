import { and, asc, eq, gt, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { ConflictError } from '../shared/errors.js';
import { violatesConstraint } from '../shared/db-errors.js';
import { events, EVENTS_CODE_UNIQUE_INDEX, type NewEvent } from './events.tables.js';

export async function listUpcomingEvents(db: Db, now: Date) {
  return db
    .select()
    .from(events)
    .where(gt(events.startsAt, now))
    .orderBy(asc(events.startsAt), asc(events.name));
}

export async function insertEventsSkippingExistingCodes(db: Db, rows: NewEvent[]) {
  const added = await db
    .insert(events)
    .values(rows)
    .onConflictDoNothing({ target: events.code })
    .returning({ id: events.id });
  return added.length;
}

export async function insertEvent(db: Db, row: NewEvent) {
  const [event] = await db
    .insert(events)
    .values(row)
    .returning()
    .catch(rejectTakenCode);
  if (!event) throw new Error('Event insert returned no row');
  return event;
}

function rejectTakenCode(error: unknown): never {
  if (!violatesConstraint(error, EVENTS_CODE_UNIQUE_INDEX)) throw error;
  throw new ConflictError('EVENT_CODE_TAKEN', 'That event code is already in use', {
    code: 'That event code is already in use',
  });
}

export async function findEventById(db: Db, id: string) {
  const [event] = await db.select().from(events).where(eq(events.id, id));
  return event;
}

export async function updateUpcomingEventById(db: Db, id: string, now: Date, changes: Partial<NewEvent>) {
  const [event] = await db
    .update(events)
    .set(changes)
    .where(and(eq(events.id, id), gt(events.startsAt, now)))
    .returning()
    .catch(rejectTakenCode);
  return event;
}

export async function addSeatsToUpcomingEvent(db: Db, id: string, now: Date, seats: number) {
  const [event] = await db
    .update(events)
    .set({ seatsAvailable: sql`${events.seatsAvailable} + ${seats}` })
    .where(and(eq(events.id, id), gt(events.startsAt, now)))
    .returning();
  return event;
}
