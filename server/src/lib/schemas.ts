import { z } from 'zod';

/** A 24-char hex Mongo ObjectId. */
export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

/** `/:id` route params. */
export const idParamsSchema = z.object({ id: objectIdSchema }).strict();
export type IdParams = z.infer<typeof idParamsSchema>;

/** For routes that take no query string: rejects any key. */
export const emptyQuerySchema = z.object({}).strict();

/** Escapes user input for safe use inside a RegExp. */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** True for a MongoDB duplicate-key (E11000) error. */
export function isDuplicateKeyError(err: unknown): err is { code: 11000; keyPattern?: unknown } {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === 11000;
}

/** The first field of the unique index a duplicate-key error hit, if known. */
export function duplicateKeyField(err: unknown): string | undefined {
  if (!isDuplicateKeyError(err)) return undefined;
  const pattern = err.keyPattern;
  return pattern && typeof pattern === 'object' ? Object.keys(pattern)[0] : undefined;
}
