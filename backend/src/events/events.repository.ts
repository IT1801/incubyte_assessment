import { asc, gt } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { events, type NewEvent } from './events.tables.js';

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
  const [event] = await db.insert(events).values(row).returning();
  if (!event) throw new Error('Event insert returned no row');
  return event;
}
