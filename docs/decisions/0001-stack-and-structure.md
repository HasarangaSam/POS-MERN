# 0001: Stack and repo structure

**Status:** accepted · 2026-11-29

## Decision
- Two independent npm projects (`server/`, `client/`) with no monorepo tooling, which keeps setup simple.
- Server: Express 5, Mongoose, Zod, JWT (access) + rotating opaque refresh tokens, argon2id.
- Client: Vite, React 18, React Router, Zustand, Tailwind v4 with our own components (no shadcn, no TanStack Query).
- DB: MongoDB Atlas. Tests use `mongodb-memory-server` (replica set, so transactions work). No Docker.
- CI: GitHub Actions running lint → typecheck → test → build for each folder.

## Consequences
- API types are mirrored by hand in `client/src/types/api.ts`. `docs/api.md` is the contract, and both must change together.
- Money is stored as integer cents, which avoids floating-point rounding bugs.
