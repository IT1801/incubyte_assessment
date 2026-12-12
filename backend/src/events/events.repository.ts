import { asc, gt } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { events } from './events.tables.js';

type NewEvent = typeof events.$inferInsert;

export async function listUpcomingEvents(db: Db, now: Date) {
  return db
    .select()
    .from(events)
    .where(gt(events.startsAt, now))
    .orderBy(asc(events.startsAt), asc(events.name));
}

export async function insertEvents(db: Db, rows: NewEvent[]) {
  await db.insert(events).values(rows);
}
