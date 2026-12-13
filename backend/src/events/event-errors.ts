import { ConflictError, NotFoundError } from '../shared/errors.js';

export function eventNotFound(): NotFoundError {
  return new NotFoundError('Event not found');
}

export function eventStarted(): ConflictError {
  return new ConflictError('EVENT_STARTED', 'This event has already started');
}
