## What & why

<!-- One or two sentences. Link the issue if any. -->

## How to test

<!-- Steps or commands. -->

## Checklist

- [ ] `npm run lint && npm run typecheck && npm test` pass in every changed folder
- [ ] API changed → `docs/api.md` and `client/src/types/api.ts` updated
- [ ] New routes have `authenticate` / `requireRole` and Zod `.strict()` validation
- [ ] Money stays in integer cents; server recomputes totals
- [ ] UI uses design tokens only; keyboard and focus states work
- [ ] No secrets, tokens or `.env` values committed or logged
