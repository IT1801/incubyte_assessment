import type { CookieOptions, Response } from 'express';

export const REFRESH_COOKIE_NAME = 'refresh_token';
const REFRESH_COOKIE_PATH = '/api/auth';

type RefreshCookie = { token: string; expiresAt: Date };

function refreshCookieOptions(secure: boolean): CookieOptions {
  return { httpOnly: true, secure, sameSite: 'strict', path: REFRESH_COOKIE_PATH };
}

export function setRefreshCookie(res: Response, cookie: RefreshCookie, secure: boolean): void {
  res.cookie(REFRESH_COOKIE_NAME, cookie.token, {
    ...refreshCookieOptions(secure),
    expires: cookie.expiresAt,
  });
}

export function clearRefreshCookie(res: Response, secure: boolean): void {
  res.clearCookie(REFRESH_COOKIE_NAME, refreshCookieOptions(secure));
}
