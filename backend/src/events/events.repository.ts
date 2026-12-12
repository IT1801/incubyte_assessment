import { asc, gt } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { events } from './events.tables.js';

export async function listUpcomingEvents(db: Db, now: Date) {
  return db
    .select()
    .from(events)
    .where(gt(events.startsAt, now))
    .orderBy(asc(events.startsAt), asc(events.name));
}
