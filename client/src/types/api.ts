/** Mirrors docs/api.md. Keep both in sync in the same change. */

export type ApiSuccess<T, M = undefined> = M extends undefined ? { data: T } : { data: T; meta: M };

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'INSUFFICIENT_STOCK'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export type ApiErrorBody = {
  error: {
    code: ErrorCode;
    message: string;
    details?: { path: string; message: string }[];
  };
};

// ── Auth ────────────────────────────────────────────────
export type Role = 'admin' | 'cashier';

export type User = {
  id: string;
  email: string;
  name: string;
  role: Role;
};

/** POST /auth/login body */
export type LoginRequest = { email: string; password: string };

/** POST /auth/login and POST /auth/refresh → data */
export type AuthSession = { accessToken: string; user: User };
