# API contract (v1)

Base: `/api/v1`. Auth: `Authorization: Bearer <accessToken>` unless marked public.
Keep in sync with `client/src/types/api.ts`.

| Method         | Path                                   | Role                 | Status  |
| -------------- | -------------------------------------- | -------------------- | ------- |
| GET            | `/health`                              | public               | ✅      |
| POST           | `/auth/login`                          | public               | ✅      |
| POST           | `/auth/refresh`                        | cookie               | ✅      |
| POST           | `/auth/logout`                         | cookie               | ✅      |
| GET            | `/auth/me`                             | any                  | ✅      |
| GET/POST/PATCH | `/users`                               | admin                | planned |
| GET            | `/categories`                          | any                  | ✅      |
| POST           | `/categories`                          | admin                | ✅      |
| PATCH/DELETE   | `/categories/:id`                      | admin                | ✅      |
| GET            | `/products` (paged; filters below)     | any                  | ✅      |
| GET            | `/products/search?q=` (top 10, active) | any                  | ✅      |
| GET            | `/products/:id`                        | any                  | ✅      |
| POST           | `/products`                            | admin                | ✅      |
| PATCH/DELETE   | `/products/:id`                        | admin                | ✅      |
| PATCH          | `/products/:id/stock`                  | admin                | ✅      |
| POST           | `/sales` (checkout)                    | cashier, admin       | planned |
| GET            | `/sales`, `/sales/:id`                 | cashier (own), admin | planned |
| POST           | `/sales/:id/void`                      | admin                | planned |
| GET            | `/sales/summary?from&to`               | admin                | planned |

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

### Shared catalog types

```ts
type Category = { id: string; name: string };
type Product = {
  id: string;
  name: string;
  sku: string; // stored uppercase, unique
  barcode: string | null; // unique when set
  categoryId: string | null;
  priceCents: number; // integer cents
  stockQty: number; // integer ≥ 0
  isActive: boolean; // false = archived
};
type PageMeta = { page: number; limit: number; total: number };
```

All `:id` params must be a 24-hex ObjectId (`400` otherwise). Bodies are strict: unknown keys are a `400`.

### GET /categories

Any role. `200 { "data": Category[] }`, sorted by name (case-insensitive). Not paginated; takes no query parameters (`400` for any).

### POST /categories · PATCH /categories/:id

Admin. Body: `{ "name": string (trimmed, 1–60) }`.

- `201` (POST) / `200` (PATCH) `{ "data": Category }`
- `409 CONFLICT` when the name already exists (case-insensitive). `404` for an unknown id (PATCH).

### DELETE /categories/:id

Admin. `204`. `409 CONFLICT` while any product, active or archived, uses the category. `404` for an unknown id.

### GET /products

Any role. `200 { "data": Product[], "meta": PageMeta }`, sorted by name.

- Query: `q` (1–100, trimmed: name contains or SKU prefix, both case-insensitive, or exact barcode), `categoryId`, `page` (default 1), `limit` (1–100, default 20), `includeArchived` (`true|false`, default `false`).
- Only active products are returned unless `includeArchived=true`, which is admin-only (`403` for a cashier).

### GET /products/search?q=

Any role. The till lookup. `200 { "data": Product[] }`: at most 10 **active** products. An exact barcode or SKU match (a scan) comes first, then the other matches by name. `400` when `q` is missing or blank.

### GET /products/:id

Any role. `200 { "data": Product }`. Archived products are `404` for a cashier.

### POST /products

Admin. `201 { "data": Product }`.

```ts
{
  name: string;              // 1–120
  sku: string;               // letters, digits, . _ -; max 40; uppercased
  barcode?: string | null;   // letters, digits, -; max 64
  categoryId?: string | null;
  priceCents: number;        // integer, 0–100,000,000
  stockQty?: number;         // integer, 0–1,000,000; default 0
}
```

- `400` for an unknown `categoryId` (`details[].path = "body.categoryId"`).
- `409 CONFLICT` for a duplicate SKU or barcode.

### PATCH /products/:id

Admin. `200 { "data": Product }`. Body: any non-empty subset of `name, sku, barcode, categoryId, priceCents, isActive`. Setting `isActive: true` restores an archived product. `stockQty` is **not** accepted here; use `/stock`. Same `400`/`404`/`409` rules as POST.

### DELETE /products/:id

Admin. `204`. **Soft delete**: sets `isActive: false` so past sales keep their reference. Idempotent. `404` for an unknown id.

### PATCH /products/:id/stock

Admin. Body: `{ "delta": integer, non-zero, -1,000,000..1,000,000 }`. Positive values receive stock and negative values write it off.

- `200 { "data": Product }` with the new `stockQty`. The change is an atomic `$inc`, so concurrent adjustments are safe.
- `409 INSUFFICIENT_STOCK` when the result would drop below 0. `404` for an unknown id.
