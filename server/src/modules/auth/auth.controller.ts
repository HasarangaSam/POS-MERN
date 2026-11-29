import type { CookieOptions, Request, Response } from 'express';
import { AppError } from '../../lib/AppError';
import { getAuth } from '../../middleware/auth';
import * as authService from './auth.service';
import type { LoginBody } from './auth.schema';

export const REFRESH_COOKIE = 'rt';

const cookieBase: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'strict',
  path: '/api/v1/auth',
};

function sendAuth(res: Response, result: authService.AuthResult): void {
  res.cookie(REFRESH_COOKIE, result.refreshToken, {
    ...cookieBase,
    expires: result.refreshExpiresAt,
  });
  res.set('Cache-Control', 'no-store');
  res.json({ data: { accessToken: result.accessToken, user: result.user } });
}

function readRefreshCookie(req: Request): unknown {
  const cookies: Record<string, unknown> = req.cookies ?? {};
  return cookies[REFRESH_COOKIE];
}

export async function login(req: Request, res: Response) {
  sendAuth(res, await authService.login(req.body as LoginBody));
}

export async function refresh(req: Request, res: Response) {
  try {
    sendAuth(res, await authService.refresh(readRefreshCookie(req)));
  } catch (err) {
    // Clear only a cookie that is definitely dead: not on a lost race (the browser now holds
    // the newer token) and not on a 5xx (the token may still be valid).
    const dead =
      err instanceof AppError &&
      err.status === 401 &&
      !(err instanceof authService.RefreshRaceError);
    if (dead) res.clearCookie(REFRESH_COOKIE, cookieBase);
    throw err;
  }
}

export async function logout(req: Request, res: Response) {
  await authService.logout(readRefreshCookie(req));
  res.clearCookie(REFRESH_COOKIE, cookieBase);
  res.status(204).end();
}

export async function me(_req: Request, res: Response) {
  const user = await authService.me(getAuth(res.locals).userId);
  res.json({ data: user });
}
