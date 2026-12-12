import { Router } from 'express';
import { authenticate } from '../auth/authenticate.js';

export function createEventsRouter(): Router {
  const router = Router();
  router.get('/', authenticate, (_req, res) => {
    res.status(200).json([]);
  });
  return router;
}
