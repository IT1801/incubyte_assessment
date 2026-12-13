import { ConflictError, ForbiddenError, NotFoundError } from '../shared/errors.js';

export function notEnoughSeats(): ConflictError {
  return new ConflictError('NOT_ENOUGH_SEATS', 'Not enough seats are available');
}

export function bookingNotFound(): NotFoundError {
  return new NotFoundError('Booking not found');
}

export function notYourBooking(): ForbiddenError {
  return new ForbiddenError('You can only cancel your own bookings.');
}

export function alreadyCancelled(): ConflictError {
  return new ConflictError('ALREADY_CANCELLED', 'This booking is already cancelled');
}
