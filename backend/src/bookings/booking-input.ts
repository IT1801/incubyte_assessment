import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z.number().int('Must be a whole number').min(1, 'Must be at least 1').max(100_000, 'Must be at most 100000'),
});
