# Architecture

## Overview
```
client (Vite/React SPA)  ──HTTPS + JSON──▶  server (Express 5)  ──▶  MongoDB Atlas
  access token in memory                     /api/v1/*
  refresh token = httpOnly cookie            Zod validation, RBAC, transactions
```

## Server layering
Each feature lives in `server/src/modules/<feature>/`:

| File | Responsibility |
|---|---|
| `<f>.schema.ts` | Zod schemas for body/query/params + inferred types |
| `<f>.model.ts` | Mongoose schema, indexes |
| `<f>.service.ts` | Business logic. No `req`/`res`. Throws `AppError`. Unit-testable |
| `<f>.controller.ts` | HTTP glue: read validated input → call service → send `{ data }` |
| `<f>.routes.ts` | Router: `authenticate` → `requireRole` → `validate` → controller |
| `<f>.test.ts` | Supertest integration tests on `mongodb-memory-server` |

Cross-cutting code: `src/middleware/` (auth, rbac, validate, errorHandler, rateLimit) and `src/lib/` (AppError, logger, tokens).

## Request lifecycle
`helmet → cors → json(limit) → cookieParser → requestLogger → router → notFound → errorHandler`

## Response format
- Success: `{ "data": ..., "meta"?: { page, limit, total } }`
- Error: `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details"?: [...] } }`

## Auth
- Login returns `{ accessToken, user }` and sets the `rt` cookie (httpOnly, Secure, SameSite=Strict, Path=/api/v1/auth, 7d).
- Access JWT is valid for 15 minutes, payload `{ sub, role }`.
- `/auth/refresh` rotates the token: the old one is revoked and a new one issued in the same family. If a revoked token is presented, the server treats it as reuse and revokes the whole family.
- Refresh tokens are stored as SHA-256 hashes, never as plaintext.

## Client structure
- `features/<name>/` holds the screens, hooks and local components for each feature.
- `components/ui/` holds design-system primitives.
- `lib/api.ts` is an axios instance. Its 401 interceptor sends a single in-flight refresh, then retries queued requests.
- `store/` holds Zustand stores (`authStore` and `cartStore`). Server data is fetched with small hooks, without a cache library.

## Data rules
- Money is stored as integer cents.
- Sales snapshot product name and price at sale time.
- Checkout runs in a Mongo transaction, with a stock guard `stockQty >= qty`.
