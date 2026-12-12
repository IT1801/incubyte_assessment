import type { Db } from '../db/client.js';
import { events } from './events.tables.js';

export async function listUpcomingEvents(db: Db) {
  return db.select().from(events);
}
