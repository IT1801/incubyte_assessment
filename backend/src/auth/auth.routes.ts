import { Router } from 'express';
import { register, type AuthDeps } from './auth.service.js';

export function createAuthRouter(deps: AuthDeps): Router {
  const router = Router();
  router.post('/register', async (req, res) => {
    const { name, email, password } = req.body;
    res.status(201).json(await register(deps, { name, email, password }));
  });
  return router;
}
