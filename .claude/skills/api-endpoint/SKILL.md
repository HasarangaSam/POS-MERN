---
name: api-endpoint
description: Add or change a server API endpoint or feature module in server/src/modules (schema, model, service, controller, routes, tests) and keep docs/api.md and client types in sync.
---

# Adding an API endpoint / module

Follow these steps in order. Keep files small, with one feature per folder: `server/src/modules/<feature>/`.

1. **Schema** (`<feature>.schema.ts`): Zod schemas for `body`, `params` and `query`. Always use `z.object({...}).strict()`. Validate ObjectIds with `z.string().regex(/^[a-f\d]{24}$/i)`. Money fields are `z.number().int().nonnegative()` and named `*Cents`. Export the inferred types.
2. **Model** (`<feature>.model.ts`): a Mongoose schema with `timestamps: true`, explicit indexes and `toJSON` that removes `__v` and maps `_id` to `id`. Never select secrets by default (`select: false`).
3. **Service** (`<feature>.service.ts`): pure business logic that takes typed input and returns plain objects. Throw `AppError` for expected failures. Use `session.withTransaction()` for multi-document writes.
4. **Controller** (`<feature>.controller.ts`): read `req.body` / `req.params` / `res.locals.query` (already validated), call the service, then `res.status(…).json({ data, meta? })`. Never put logic here.
5. **Routes** (`<feature>.routes.ts`): `router.METHOD(path, authenticate, requireRole('admin'), validate({...}), controller.fn)`. Mount it in `src/app.ts` under `api.use('/<feature>', router)`.
6. **Tests** (`<feature>.test.ts`): use Supertest against `createApp()` and the in-memory Mongo helper. Cover the happy path, validation error (400), unauthenticated (401), wrong role (403) and not found (404).
7. **Contract**: add the endpoint to `docs/api.md` (table + request/response shape) and mirror the types in `client/src/types/api.ts`.
8. **Verify**: run `npm run lint && npm run typecheck && npm test` in `server/`, plus `npm run typecheck` in `client/` if types changed.

## Template: controller + routes

```ts
// products.controller.ts
export async function list(_req: Request, res: Response) {
  const { items, total, page, limit } = await productService.list(res.locals.query as ListQuery);
  res.json({ data: items, meta: { page, limit, total } });
}

// products.routes.ts
router.get('/', authenticate, validate({ query: listQuerySchema }), controller.list);
router.post(
  '/',
  authenticate,
  requireRole('admin'),
  validate({ body: createSchema }),
  controller.create,
);
```
