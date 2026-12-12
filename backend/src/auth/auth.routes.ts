import { Router } from 'express';
import { register, type AuthDeps } from './auth.service.js';
import { setRefreshCookie } from './refresh-cookie.js';

export function createAuthRouter(deps: AuthDeps): Router {
  const router = Router();
  router.post('/register', async (req, res) => {
    const { name, email, password } = req.body;
    const { accessToken, user, refreshToken } = await register(deps, { name, email, password });
    setRefreshCookie(res, refreshToken, deps.config.COOKIE_SECURE);
    res.status(201).json({ accessToken, user });
  });
  return router;
}
