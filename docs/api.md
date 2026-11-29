# API contract (v1)

Base: `/api/v1`. Auth: `Authorization: Bearer <accessToken>` unless marked public.
Keep in sync with `client/src/types/api.ts`.

| Method            | Path                                     | Role                 | Status  |
| ----------------- | ---------------------------------------- | -------------------- | ------- |
| GET               | `/health`                                | public               | ✅      |
| POST              | `/auth/login`                            | public               | ✅      |
| POST              | `/auth/refresh`                          | cookie               | ✅      |
| POST              | `/auth/logout`                           | cookie               | ✅      |
| GET               | `/auth/me`                               | any                  | ✅      |
| GET/POST/PATCH    | `/users`                                 | admin                | planned |
| GET               | `/categories`                            | any                  | planned |
| POST/PATCH/DELETE | `/categories/:id`                        | admin                | planned |
| GET               | `/products` (`?q&categoryId&page&limit`) | any                  | planned |
| GET               | `/products/search?q=` (top 10, active)   | any                  | planned |
| POST/PATCH/DELETE | `/products/:id`                          | admin                | planned |
| PATCH             | `/products/:id/stock`                    | admin                | planned |
| POST              | `/sales` (checkout)                      | cashier, admin       | planned |
| GET               | `/sales`, `/sales/:id`                   | cashier (own), admin | planned |
| POST              | `/sales/:id/void`                        | admin                | planned |
| GET               | `/sales/summary?from&to`                 | admin                | planned |

## Endpoint details

_Add request/response shapes here as endpoints are built._

### GET /health

`200 { "data": { "status": "ok" } }`

### Shared auth types

```ts
type Role = 'admin' | 'cashier';
type User = { id: string; email: string; name: string; role: Role };
type AuthSession = { accessToken: string; user: User };
```

Any endpoint marked with a role returns `401 UNAUTHORIZED` when the bearer token is missing, invalid or expired, and `403 FORBIDDEN` for the wrong role.

### POST /auth/login

Public. Rate-limited to 20 **failed** attempts per IP per 15 min (`429 RATE_LIMITED`).

- Body (strict): `{ "email": string (trimmed, lowercased, ≤254), "password": string (1–200) }`
- `200 { "data": AuthSession }` with `Set-Cookie: rt=<token>; HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`, a 7-day expiry, and `Cache-Control: no-store`.
- `400 VALIDATION_ERROR` for a bad body or unknown keys.
- `401 UNAUTHORIZED` ("Invalid email or password") covers an unknown email, a wrong password and a disabled account alike.

### POST /auth/refresh

Uses the `rt` cookie, with no body. Rate-limited to 100 per IP per 15 min.

- `200 { "data": AuthSession }`, and sets a **new** `rt` cookie. The old one is revoked.
- `401 UNAUTHORIZED` and clears the cookie when the cookie is missing, malformed, unknown, expired or revoked, or the user is disabled. Presenting an already-rotated token revokes every token in that login's family, unless it was rotated less than 10 s ago while its replacement is still live. That case is a parallel request such as a second tab: the response is a 401 and the cookie is **not** cleared. The client also serialises refreshes across tabs with the Web Locks API. 5xx errors never clear the cookie.

### POST /auth/logout

Uses the `rt` cookie. Idempotent.

- `204`. Revokes the presented refresh token and clears the cookie. The access token stays valid until it expires (≤15 min). The client discards it.

### GET /auth/me

Any role.

- `200 { "data": User }`
- `401` if the token is invalid or the user no longer exists or is disabled.
