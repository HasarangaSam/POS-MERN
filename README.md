# Stationery Shop POS

A point-of-sale system for a stationery shop, built with MongoDB, Express, React and Node in TypeScript.

- **server/**: Express 5, Mongoose, Zod, JWT access + rotating refresh tokens, argon2id
- **client/**: Vite, React 18, React Router 7, Zustand, Tailwind v4 with the "Inkwell Blue" design system

## Prerequisites

- Node 24 (see `.nvmrc`), npm 12
- A MongoDB Atlas cluster (the free M0 tier works)

## Setup

1. In Atlas, create a database user. Under **Network Access**, allow your IP. Copy the connection string from **Connect → Drivers**.
2. Copy `server/.env.example` to `server/.env` and fill in `MONGODB_URI` and `JWT_ACCESS_SECRET`. To generate the secret:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```
3. Install and run both apps, each in its own terminal:
   ```powershell
   cd server; npm install; npm run dev
   ```
   ```powershell
   cd client; npm install; npm run dev
   ```
4. Open http://localhost:5173. The client proxies `/api` to the server on port 4000.

## Scripts (in each folder)

`dev` · `build` · `lint` · `typecheck` · `test` · `format` (plus `seed` in server)

## Docs

- [Architecture](docs/architecture.md) · [API](docs/api.md) · [Design system](docs/design-system.md)
- [Working with Claude Code](docs/claude-workflow.md) · [Decisions](docs/decisions/)

## CI

GitHub Actions (`.github/workflows/ci.yml`) runs lint → typecheck → test → build → audit for `server` and `client` on every PR and on every push to `main`. Server tests use an in-memory MongoDB, so CI needs no secrets.
