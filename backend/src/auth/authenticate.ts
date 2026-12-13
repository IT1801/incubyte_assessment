import type { RequestHandler } from 'express';
import type { Config } from '../config.js';
import type { Clock } from '../shared/clock.js';
import { verifyAccessToken } from './access-tokens.js';
import { sessionExpired } from './auth-errors.js';

export type AuthenticateDeps = { config: Config; clock: Clock };

const BEARER_TOKEN = /^Bearer (\S+)$/;

export function createAuthenticate({ config, clock }: AuthenticateDeps): RequestHandler {
  return async (req, _res, next) => {
    const token = BEARER_TOKEN.exec(req.headers.authorization ?? '')?.[1];
    if (!token) {
      next(sessionExpired());
      return;
    }
    try {
      await verifyAccessToken(token, config.JWT_SECRET, clock);
    } catch {
      next(sessionExpired());
      return;
    }
    next();
  };
}
