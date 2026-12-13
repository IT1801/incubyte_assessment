import { z } from 'zod';
import { NotFoundError, ValidationError, type FieldErrors } from './errors.js';

export function parseIdParam(param: unknown, notFoundMessage: string): string {
  const parsed = z.uuid().safeParse(param);
  if (!parsed.success) throw new NotFoundError(notFoundMessage);
  return parsed.data;
}

export function parseBody<Schema extends z.ZodType>(schema: Schema, body: unknown): z.infer<Schema> {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new ValidationError(toFieldErrors(parsed.error));
  return parsed.data;
}

function toFieldErrors(error: z.ZodError): FieldErrors {
  const fields: FieldErrors = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? 'body');
    fields[field] ??= issue.message;
  }
  return fields;
}
