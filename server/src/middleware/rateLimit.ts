import { rateLimit } from 'express-rate-limit';

const message = { error: { code: 'RATE_LIMITED', message: 'Too many attempts, try again later' } };
const WINDOW_MS = 15 * 60 * 1000;

/** Login: counts only failed attempts per IP, to slow down brute force. */
export const loginLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message,
});

/**
 * Refresh: looser, because several tills behind one shop NAT each refresh every ~15 min.
 * Tokens are 256-bit random, so this guards against abuse rather than guessing.
 */
export const refreshLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message,
});
