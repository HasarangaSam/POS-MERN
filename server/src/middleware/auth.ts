import type { RequestHandler } from 'express';
import { AppError } from '../lib/AppError';
import { verifyAccessToken, type AccessPayload } from '../lib/tokens';
import type { Role } from '../modules/users/users.model';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- Express type augmentation
  namespace Express {
    interface Locals {
      auth?: { userId: string; role: Role };
    }
  }
}

/** Requires `Authorization: Bearer <accessToken>`; sets `res.locals.auth`. */
export const authenticate: RequestHandler = (req, res, next) => {
  const header = req.headers.authorization;
  const match = header ? /^Bearer ([^\s]+)$/.exec(header) : null;
  if (!match?.[1]) return next(AppError.unauthorized());
  const payload: AccessPayload = verifyAccessToken(match[1]);
  res.locals.auth = { userId: payload.sub, role: payload.role };
  next();
};

/** Must run after `authenticate`. */
export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (_req, res, next) => {
    const auth = res.locals.auth;
    if (!auth) return next(AppError.unauthorized());
    if (!roles.includes(auth.role)) return next(AppError.forbidden());
    next();
  };

/** Narrowing helper for controllers behind `authenticate`. */
export function getAuth(locals: Express.Locals): { userId: string; role: Role } {
  if (!locals.auth) throw AppError.unauthorized();
  return locals.auth;
}
