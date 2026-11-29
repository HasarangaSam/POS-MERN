import { z } from 'zod';

export const loginBodySchema = z
  .object({
    email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
    password: z.string().min(1).max(200),
  })
  .strict();

export type LoginBody = z.infer<typeof loginBodySchema>;

/** The refresh cookie value: 32 bytes base64url = 43 chars. */
export const refreshCookieSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
