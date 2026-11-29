# Stationery Shop POS

MERN + TypeScript point-of-sale. Two independent npm projects: `server/` (Express 5 + Mongoose) and `client/` (Vite + React 18 + Tailwind v4 + Zustand). No monorepo tooling.

## Commands (run inside `server/` or `client/`)
- `npm run dev` · `npm run lint` · `npm run typecheck` · `npm test` · `npm run build`
- Server only: `npm run seed` (creates admin + sample products, needs `server/.env`)
- Before saying "done": lint + typecheck + test must pass in every folder you touched.

## Golden rules
- TypeScript strict. No `any`; no `// @ts-ignore`.
- Money is **integer cents** everywhere (`priceCents`). Format only in the UI via `client/src/lib/format.ts`.
- Server never trusts client prices/totals; recompute from DB.
- Validate every request with Zod (`.strict()`); never pass `req.body` straight to Mongoose.
- Access token lives in memory only. Refresh token is an httpOnly cookie. Never use localStorage for tokens.
- Never read or print `.env` files. Use `.env.example` for keys.
- UI uses design tokens only (no raw hex, no arbitrary Tailwind colors). See `docs/design-system.md`.
- API change ⇒ update `docs/api.md` **and** `client/src/types/api.ts` in the same change.

## Where things are
- Architecture & module layering: `docs/architecture.md`
- API contract: `docs/api.md`
- Design system: `docs/design-system.md`
- Claude workflow tips: `docs/claude-workflow.md`
- Decisions: `docs/decisions/`

## Skills (load when relevant)
`api-endpoint` (new server endpoint/module) · `ui-component` (new UI component/screen) · `design-system` (colors, spacing, type) · `security-check` (pre-PR review of auth/validation/RBAC)

## Git
Branch per feature (`feat/<name>`), Conventional Commits (`feat:`, `fix:`, `chore:`…), PR to `main`; CI must be green.
