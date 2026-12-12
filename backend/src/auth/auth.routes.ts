import { Router } from 'express';
import { z } from 'zod';
import { parseBody } from '../shared/validation.js';
import { login, register, type AuthDeps } from './auth.service.js';
import { setRefreshCookie } from './refresh-cookie.js';

const loginSchema = z.object({
  email: z.string(),
  password: z.string(),
});

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  email: z.email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export function createAuthRouter(deps: AuthDeps): Router {
  const router = Router();
  router.post('/register', async (req, res) => {
    const input = parseBody(registerSchema, req.body);
    const { accessToken, user, refreshToken } = await register(deps, input);
    setRefreshCookie(res, refreshToken, deps.config.COOKIE_SECURE);
    res.status(201).json({ accessToken, user });
  });
  router.post('/login', async (req, res) => {
    const input = parseBody(loginSchema, req.body);
    const { accessToken, user, refreshToken } = await login(deps, input);
    setRefreshCookie(res, refreshToken, deps.config.COOKIE_SECURE);
    res.status(200).json({ accessToken, user });
  });
  return router;
}
