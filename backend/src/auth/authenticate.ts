import type { Response, RequestHandler } from 'express';
import type { Config } from '../config.js';
import type { Clock } from '../shared/clock.js';
import { type AccessTokenClaims, verifyAccessToken } from './access-tokens.js';
import { sessionExpired } from './auth-errors.js';

export type AuthenticateDeps = { config: Config; clock: Clock };

const BEARER_TOKEN = /^Bearer (\S+)$/;

export function createAuthenticate({ config, clock }: AuthenticateDeps): RequestHandler {
  return async (req, res, next) => {
    const token = BEARER_TOKEN.exec(req.headers.authorization ?? '')?.[1];
    if (!token) {
      next(sessionExpired());
      return;
    }
    try {
      res.locals.auth = await verifyAccessToken(token, config.JWT_SECRET, clock);
    } catch {
      next(sessionExpired());
      return;
    }
    next();
  };
}

export function currentUser(res: Response): AccessTokenClaims {
  return res.locals.auth;
}
