---
name: security-check
description: Security review checklist for this POS (auth, JWT/refresh tokens, RBAC, input validation, NoSQL injection, secrets, CORS, client token handling). Use before opening a PR or when touching auth, routes or middleware.
---

# Security check

Review `git diff main...HEAD`, reading only the changed files. Report each finding as `file:line: issue → fix`.

## Server

- [ ] Every non-public route has `authenticate`, and admin actions have `requireRole('admin')`.
- [ ] Cashiers can only read their own sales (the service filters by `cashierId` for non-admins).
- [ ] All inputs go through `validate()` with `.strict()` Zod schemas. ObjectIds are regex-checked.
- [ ] No `req.body` / `req.query` passed directly into `find`, `update` or `$where`. No string-built queries.
- [ ] Prices and totals are recomputed from the DB, never taken from the client.
- [ ] Stock updates use a guard (`{ stockQty: { $gte: qty } }`) inside a transaction.
- [ ] Passwords use argon2id. Login errors are generic ("Invalid email or password").
- [ ] JWT is verified with the explicit algorithm `HS256`. The secret comes from `env`. The access TTL is ≤ 15 minutes.
- [ ] Refresh tokens are stored hashed (SHA-256), rotated on use, and reuse revokes the family. The cookie is `httpOnly`, `secure` in prod, `sameSite: 'strict'`, `path: '/api/v1/auth'`.
- [ ] `loginLimiter` is applied to `/auth/login`, and `refreshLimiter` to `/auth/refresh` and `/auth/logout`.
- [ ] Responses never include `passwordHash`, token hashes or stack traces (in prod).
- [ ] Logs contain no passwords, tokens or cookies (the logger redacts them, and nobody logs whole `req.body`).
- [ ] No new secrets in code. New env vars are added to `env.ts` (validated) and `.env.example`.

## Client

- [ ] The access token exists only in the Zustand memory store. Nothing is in localStorage or sessionStorage.
- [ ] axios uses `withCredentials: true` only for the API base URL.
- [ ] No `dangerouslySetInnerHTML`, and user-entered text is rendered as text.
- [ ] Role-guarded routes are also enforced server-side (the UI guard is only UX).

## Dependencies

- [ ] `npm audit --audit-level=high` is clean in the changed folder(s).
