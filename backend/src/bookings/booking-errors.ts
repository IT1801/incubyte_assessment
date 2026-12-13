import { ConflictError } from '../shared/errors.js';

export function notEnoughSeats(): ConflictError {
  return new ConflictError('NOT_ENOUGH_SEATS', 'Not enough seats are available');
}
