import { Router, type Response } from 'express';
import { z } from 'zod';
import { parseBody } from '../shared/validation.js';
import { login, logout, refresh, register, type AuthDeps } from './auth.service.js';
import { REFRESH_COOKIE_NAME, clearRefreshCookie, setRefreshCookie } from './refresh-cookie.js';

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
    sendSession(res, 201, await register(deps, input), deps.config.COOKIE_SECURE);
  });
  router.post('/login', async (req, res) => {
    const input = parseBody(loginSchema, req.body);
    sendSession(res, 200, await login(deps, input), deps.config.COOKIE_SECURE);
  });
  router.post('/refresh', async (req, res) => {
    sendSession(res, 200, await refresh(deps, req.cookies[REFRESH_COOKIE_NAME]), deps.config.COOKIE_SECURE);
  });
  router.post('/logout', async (req, res) => {
    await logout(deps, req.cookies[REFRESH_COOKIE_NAME]);
    clearRefreshCookie(res, deps.config.COOKIE_SECURE);
    res.status(204).end();
  });
  return router;
}

type Session = Awaited<ReturnType<typeof login>>;

function sendSession(res: Response, status: number, session: Session, secureCookie: boolean): void {
  const { accessToken, user, refreshToken } = session;
  setRefreshCookie(res, refreshToken, secureCookie);
  res.status(status).json({ accessToken, user });
}
