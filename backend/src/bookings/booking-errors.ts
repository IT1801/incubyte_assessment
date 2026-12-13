import { ConflictError, NotFoundError } from '../shared/errors.js';

export function notEnoughSeats(): ConflictError {
  return new ConflictError('NOT_ENOUGH_SEATS', 'Not enough seats are available');
}

export function bookingNotFound(): NotFoundError {
  return new NotFoundError('Booking not found');
}
