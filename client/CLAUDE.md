# Client (Vite + React 18 + React Router 7 + Zustand + Tailwind v4)

- Styling: token utilities only (`bg-primary-600`, `bg-surface`, `text-fg-muted`, `border-border`, `rounded-md`, `shadow-card`). Tailwind's default palette is disabled in `src/styles/tokens.css`. Use the `design-system` and `ui-component` skills.
- Primitives live in `src/components/ui/`. Reuse them before writing new markup.
- Features live in `src/features/<name>/` (pages, hooks, local components).
- Server data: use the typed `api` client in `src/lib/api.ts` with the small hooks there. There is no TanStack Query.
- Global state goes in Zustand stores (`src/store/`): `authStore` (access token in memory) and `cartStore`. Use selectors (`useCart(s => s.items)`) to avoid re-renders.
- Money: integer cents. Display with `formatMoney`, parse with `parseMoneyToCents` (`src/lib/format.ts`).
- API types: `src/types/api.ts` mirrors `docs/api.md`.
- Imports: `@/…` alias maps to `src/`.
- Tests: Vitest + Testing Library, colocated `*.test.ts(x)`.
- React Router 7 is pinned because RR 8 requires React 19.
