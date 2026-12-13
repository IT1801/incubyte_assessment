import { z } from 'zod';
import { CATEGORIES } from './category.js';

const CODE_PATTERN = /^[A-Za-z0-9-]{3,20}$/;
const requiredText = z.string().trim().min(1, 'Required');

function hasAtMostTwoDecimals(value: number): boolean {
  return Math.abs(value * 100 - Math.round(value * 100)) < 1e-7;
}

function startsInTheFuture(now: Date) {
  return z.iso
    .datetime({ offset: true, message: 'Must be a valid date and time' })
    .pipe(z.coerce.date())
    .refine((startsAt) => startsAt > now, 'Must be in the future');
}

export function createEventSchema(now: Date) {
  return z.object({
    code: z.string().regex(CODE_PATTERN, 'Must be 3-20 letters, digits or hyphens'),
    name: requiredText,
    venue: requiredText,
    category: z.enum(CATEGORIES, 'Must be concert, conference, sports or theatre'),
    startsAt: startsInTheFuture(now),
    price: z.number().min(0, 'Must be 0 or more').refine(hasAtMostTwoDecimals, 'At most 2 decimals'),
    seatsAvailable: z.number().int('Must be a whole number').min(0, 'Must be 0 or more'),
  });
}

export type CreateEventInput = z.infer<ReturnType<typeof createEventSchema>>;

export function updateEventSchema(now: Date) {
  return createEventSchema(now).omit({ seatsAvailable: true });
}

export type UpdateEventInput = z.infer<ReturnType<typeof updateEventSchema>>;

export const addSeatsSchema = z.object({
  seats: z.number().int('Must be a whole number').min(1, 'Must be at least 1'),
});
