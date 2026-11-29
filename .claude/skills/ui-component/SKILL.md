---
name: ui-component
description: Build or change React UI in client/src (design-system primitives in components/ui, feature screens in features/*). Covers component conventions, data hooks, accessibility and tests.
---

# Building UI

## Where

- Reusable primitive (Button, Input, Modal…): `client/src/components/ui/<Name>.tsx`, exported from `components/ui/index.ts`.
- Feature screen or part: `client/src/features/<feature>/` (e.g. `features/pos/CartPanel.tsx`).
- Check `components/ui/` first and extend an existing primitive with a variant rather than copying markup.

## Conventions

- Write function components with named exports. Props types sit next to the component, and you extend native props (`ComponentPropsWithoutRef<'button'>`) and forward `ref` on form controls.
- Build variants with a small `const variants = { primary: '…', … } as const` map plus `cn()` from `@/lib/cn`. No styling libraries.
- Styling uses token classes only (see the `design-system` skill). Avoid `style={{}}` except for truly dynamic values.
- Server data: `useApi(fn, deps)` for reads and `useMutation(fn)` for writes, both from `@/lib/api`. Handle the `loading`, `error` and empty states every time.
- Global state: Zustand with selectors. Local UI state uses `useState`.
- Money: `formatMoney(cents)`. Never do float math on prices.

## Accessibility checklist

- Every input has a `<label>` (or `aria-label` for icon-only controls).
- Interactive elements are `<button>` or `<a>`, never a clickable `<div>`.
- Visible focus: `focus-visible:ring-2 focus-visible:ring-primary-300 focus-visible:ring-offset-2`.
- Modals trap focus, close on Esc and return focus to the trigger.
- Toasts and live totals use `role="status"` / `aria-live="polite"`.
- Touch targets are at least 44px on POS screens.

## Test

Colocated `<Name>.test.tsx` using Testing Library. Query by role and label, never by class. Cover the main interaction and the error/disabled state.
