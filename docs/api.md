# API contract (v1)

Base: `/api/v1`. Auth: `Authorization: Bearer <accessToken>` unless marked public.
Keep in sync with `client/src/types/api.ts`.

| Method | Path | Role | Status |
|---|---|---|---|
| GET | `/health` | public | ✅ |
| POST | `/auth/login` | public | planned |
| POST | `/auth/refresh` | cookie | planned |
| POST | `/auth/logout` | cookie | planned |
| GET | `/auth/me` | any | planned |
| GET/POST/PATCH | `/users` | admin | planned |
| GET | `/categories` | any | planned |
| POST/PATCH/DELETE | `/categories/:id` | admin | planned |
| GET | `/products` (`?q&categoryId&page&limit`) | any | planned |
| GET | `/products/search?q=` (top 10, active) | any | planned |
| POST/PATCH/DELETE | `/products/:id` | admin | planned |
| PATCH | `/products/:id/stock` | admin | planned |
| POST | `/sales` (checkout) | cashier, admin | planned |
| GET | `/sales`, `/sales/:id` | cashier (own), admin | planned |
| POST | `/sales/:id/void` | admin | planned |
| GET | `/sales/summary?from&to` | admin | planned |

## Endpoint details
_Add request/response shapes here as endpoints are built._

### GET /health
`200 { "data": { "status": "ok" } }`
