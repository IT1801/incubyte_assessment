import type { RequestHandler } from 'express';
import { UnauthorizedError } from '../shared/errors.js';

const BEARER_TOKEN = /^Bearer \S+$/;

export const authenticate: RequestHandler = (req, _res, next) => {
  if (!BEARER_TOKEN.test(req.headers.authorization ?? '')) {
    next(new UnauthorizedError('SESSION_EXPIRED', 'Please sign in to continue.'));
    return;
  }
  next();
};
