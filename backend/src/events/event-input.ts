import { z } from 'zod';
import { CATEGORIES } from './category.js';

export const createEventSchema = z.object({
  code: z.string(),
  name: z.string(),
  venue: z.string(),
  category: z.enum(CATEGORIES),
  startsAt: z.coerce.date(),
  price: z.number(),
  seatsAvailable: z.number(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
