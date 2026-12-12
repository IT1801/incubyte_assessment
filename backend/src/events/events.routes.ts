import { Router } from 'express';

export function createEventsRouter(): Router {
  const router = Router();
  router.get('/', (_req, res) => {
    res.status(200).json([]);
  });
  return router;
}
