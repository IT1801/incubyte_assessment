import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from '../auth/auth.tables.js';
import { events } from '../events/events.tables.js';

export const BOOKING_STATUSES = ['confirmed', 'cancelled'] as const;

export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id),
    tickets: integer('tickets').notNull(),
    totalMinor: integer('total_minor').notNull(),
    bookedAt: timestamp('booked_at', { withTimezone: true }).notNull(),
    status: text('status', { enum: BOOKING_STATUSES }).notNull().default('confirmed'),
    cancelReason: text('cancel_reason'),
  },
  (table) => [
    check('bookings_tickets_positive', sql`${table.tickets} >= 1`),
    check('bookings_total_minor_not_negative', sql`${table.totalMinor} >= 0`),
    index('bookings_user_id_idx').on(table.userId),
    index('bookings_event_id_idx').on(table.eventId),
  ],
);
