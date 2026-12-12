import type { Response } from 'express';

export const REFRESH_COOKIE_NAME = 'refresh_token';
const REFRESH_COOKIE_PATH = '/api/auth';

type RefreshCookie = { token: string; expiresAt: Date };

export function setRefreshCookie(res: Response, cookie: RefreshCookie, secure: boolean): void {
  res.cookie(REFRESH_COOKIE_NAME, cookie.token, {
    httpOnly: true,
    secure,
    sameSite: 'strict',
    path: REFRESH_COOKIE_PATH,
    expires: cookie.expiresAt,
  });
}
