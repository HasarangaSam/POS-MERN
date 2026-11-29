import type { RequestHandler } from 'express';
import type { z } from 'zod';
import { AppError } from '../lib/AppError';

type Schemas = {
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
};

/**
 * Validates and replaces req.body / req.params, and stores parsed query in res.locals.query
 * (Express 5 makes req.query read-only). Use `.strict()` object schemas so unknown keys
 * (e.g. Mongo operators like `$gt`) are rejected.
 */
export const validate =
  (schemas: Schemas): RequestHandler =>
  (req, res, next) => {
    for (const key of ['body', 'params', 'query'] as const) {
      const schema = schemas[key];
      if (!schema) continue;
      const result = schema.safeParse(req[key]);
      if (!result.success) {
        const details = result.error.issues.map((i) => ({
          path: [key, ...i.path].join('.'),
          message: i.message,
        }));
        return next(AppError.badRequest('Invalid request', details));
      }
      if (key === 'query') res.locals.query = result.data;
      else req[key] = result.data;
    }
    next();
  };
