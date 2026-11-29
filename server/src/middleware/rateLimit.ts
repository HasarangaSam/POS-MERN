import { rateLimit } from 'express-rate-limit';

const handler = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts, try again later' } },
});

/** Strict limiter for auth endpoints (login/refresh) to slow down brute force. */
export const authLimiter = handler;
