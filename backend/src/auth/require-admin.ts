import type { RequestHandler } from 'express';
import { forbidden } from './auth-errors.js';
import { currentUser } from './authenticate.js';

export const requireAdmin: RequestHandler = (_req, res, next) => {
  next(currentUser(res).role === 'admin' ? undefined : forbidden());
};
