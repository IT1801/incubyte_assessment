import { integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { CATEGORIES } from './category.js';

export const events = pgTable('events', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  venue: text('venue').notNull(),
  category: text('category', { enum: CATEGORIES }).notNull(),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
  priceMinor: integer('price_minor').notNull(),
  seatsAvailable: integer('seats_available').notNull(),
});
