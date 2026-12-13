import { sql } from 'drizzle-orm';
import { check, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { CATEGORIES } from './category.js';

export const EVENTS_CODE_UNIQUE_INDEX = 'events_code_unique';

export const events = pgTable(
  'events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: text('code').notNull(),
    name: text('name').notNull(),
    venue: text('venue').notNull(),
    category: text('category', { enum: CATEGORIES }).notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    priceMinor: integer('price_minor').notNull(),
    seatsAvailable: integer('seats_available').notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    check('events_seats_available_not_negative', sql`${table.seatsAvailable} >= 0`),
    check('events_price_minor_not_negative', sql`${table.priceMinor} >= 0`),
    uniqueIndex(EVENTS_CODE_UNIQUE_INDEX).on(table.code),
  ],
);

export type NewEvent = typeof events.$inferInsert;
