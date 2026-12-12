import { Router } from 'express';
import { type AuthenticateDeps, createAuthenticate } from '../auth/authenticate.js';

export function createEventsRouter(deps: AuthenticateDeps): Router {
  const router = Router();
  router.get('/', createAuthenticate(deps), (_req, res) => {
    res.status(200).json([]);
  });
  return router;
}
