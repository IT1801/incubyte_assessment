import { UnauthorizedError } from '../shared/errors.js';

export function sessionExpired(): UnauthorizedError {
  return new UnauthorizedError('SESSION_EXPIRED', 'Please sign in to continue.');
}

export function invalidCredentials(): UnauthorizedError {
  return new UnauthorizedError('INVALID_CREDENTIALS', 'Invalid email or password');
}
