import { and, asc, eq, gt, gte, ilike, inArray, isNull, lte, or, sql, type SQL } from 'drizzle-orm';
import type { Db, DbTransaction } from '../db/client.js';
import { ConflictError } from '../shared/errors.js';
import { violatesConstraint } from '../shared/db-errors.js';
import type { Category } from './category.js';
import { events, EVENTS_CODE_UNIQUE_INDEX, type NewEvent } from './events.tables.js';

export type EventFilters = {
  q?: string;
  category?: Category[];
  from?: Date;
  to?: Date;
  minPrice?: number;
  maxPrice?: number;
};

export async function listUpcomingEvents(db: Db, now: Date, filters: EventFilters = {}) {
  return db
    .select()
    .from(events)
    .where(and(gt(events.startsAt, now), isNull(events.deletedAt), ...toConditions(filters)))
    .orderBy(asc(events.startsAt), asc(events.name));
}

function toConditions({ q, category, from, to, minPrice, maxPrice }: EventFilters): Array<SQL | undefined> {
  const pattern = q ? `%${q.replace(/[\\%_]/g, '\\$&')}%` : undefined;
  return [
    pattern ? or(ilike(events.name, pattern), ilike(events.venue, pattern)) : undefined,
    category?.length ? inArray(events.category, category) : undefined,
    from ? gte(events.startsAt, from) : undefined,
    to ? lte(events.startsAt, to) : undefined,
    minPrice === undefined ? undefined : gte(events.priceMinor, minPrice),
    maxPrice === undefined ? undefined : lte(events.priceMinor, maxPrice),
  ];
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
  const [event] = await db.select().from(events).where(and(eq(events.id, id), isNull(events.deletedAt)));
  return event;
}

export async function updateUpcomingEventById(db: Db, id: string, now: Date, changes: Partial<NewEvent>) {
  const [event] = await db
    .update(events)
    .set(changes)
    .where(and(eq(events.id, id), gt(events.startsAt, now), isNull(events.deletedAt)))
    .returning()
    .catch(rejectTakenCode);
  return event;
}

export async function addSeatsToUpcomingEvent(db: Db, id: string, now: Date, seats: number) {
  const [event] = await db
    .update(events)
    .set({ seatsAvailable: sql`${events.seatsAvailable} + ${seats}` })
    .where(and(eq(events.id, id), gt(events.startsAt, now), isNull(events.deletedAt)))
    .returning();
  return event;
}

export async function softDeleteEvent(db: DbTransaction, id: string, now: Date) {
  const [event] = await db
    .update(events)
    .set({ deletedAt: now })
    .where(and(eq(events.id, id), isNull(events.deletedAt)))
    .returning({ startsAt: events.startsAt });
  return event;
}

export async function listAllEvents(db: Db) {
  return db.select().from(events).where(isNull(events.deletedAt)).orderBy(asc(events.startsAt), asc(events.name));
}

export async function reserveSeats(db: DbTransaction, id: string, now: Date, seats: number) {
  const [event] = await db
    .update(events)
    .set({ seatsAvailable: sql`${events.seatsAvailable} - ${seats}` })
    .where(
      and(
        eq(events.id, id),
        gte(events.seatsAvailable, seats),
        gt(events.startsAt, now),
        isNull(events.deletedAt),
      ),
    )
    .returning({ priceMinor: events.priceMinor });
  return event;
}

export async function releaseSeats(db: DbTransaction, id: string, seats: number): Promise<void> {
  await db
    .update(events)
    .set({ seatsAvailable: sql`${events.seatsAvailable} + ${seats}` })
    .where(eq(events.id, id));
}
