# Design system: "Inkwell Blue"

The source of truth is `client/src/styles/tokens.css`, which uses the Tailwind v4 `@theme` block. Use the token-backed utilities, such as `bg-primary-600`, `text-fg-muted` and `border-border`. Never use raw hex values or arbitrary colors.

## Color
| Token | Use |
|---|---|
| `primary-50…900` | Brand blue. `600` is the main action, `700` hover, `800` pressed, `300` focus ring, `50/100` tinted backgrounds |
| `neutral-50…900` | Slate greys for text, borders and surfaces |
| `success-*`, `warning-*`, `danger-*`, `info-*` | Status. Use `600` for text/icons and `50` for backgrounds |
| `bg` | App background |
| `surface` | Cards, panels, modals |
| `surface-muted` | Table headers, subtle fills |
| `border` | Default 1px borders |
| `fg`, `fg-muted`, `fg-subtle` | Text: primary, secondary, tertiary |
| `fg-on-primary` | Text on a primary fill |

Dark mode: semantic tokens (`bg`, `surface`, `fg`, `border`…) flip under `.dark` on `<html>`. Components use semantic tokens, so they need no `dark:` variants.

## Typography
Inter (fallback: system-ui). Scale: `text-xs` 12 · `text-sm` 14 (default UI) · `text-base` 16 · `text-lg` 20 · `text-xl` 24 · `text-2xl` 32 (cart total).
Prices always use `tabular-nums`.

## Spacing, radius, elevation
- 4px grid: use Tailwind's default spacing (`p-2` = 8px, `p-4` = 16px).
- Radius: `rounded-sm` 6px for inputs and badges, `rounded-md` 10px for buttons and cards, `rounded-lg` 14px for modals.
- Shadow: `shadow-card` for resting surfaces, `shadow-overlay` for modals and popovers.

## Components (`client/src/components/ui/`)
| Component | Variants / props |
|---|---|
| Button | `variant`: primary · secondary · ghost · danger; `size`: sm (32px) · md (40px) · lg (48px, POS) ; `loading` |
| Input / Select | `label`, `error`, `hint`; 40px height; error state uses danger border + message |
| Card | `padding` sm/md/lg |
| Badge | neutral · primary · success · warning · danger |
| Modal | focus-trapped, Esc and backdrop click close, `aria-modal`; backdrop `bg-neutral-900/40` |
| Table | sticky header, zebra off, row hover `surface-muted` |
| Toast | success/error/info; auto-dismiss 4s; `role="status"` |
| Kbd | keyboard hint chip |
| EmptyState | icon + title + action |

## Interaction & accessibility
- Every interactive element has a visible focus ring: `focus-visible:ring-2 ring-primary-300 ring-offset-2`.
- Text contrast meets WCAG AA (≥ 4.5:1). Don't put `fg-subtle` on body text.
- Touch targets on POS screens are at least 44px.
- Motion stays at 150ms ease-out, and is disabled under `prefers-reduced-motion`.

## POS UX rules
- Keyboard-first: `F2` focuses search, `F4` pays, `Esc` clears the cart, `+`/`-` changes the selected line's qty.
- The search box is the default focus. Typeahead matches on name/SKU, arrow keys and Enter add the item. A USB scanner, if ever added, works through the same box.
- Layout: product grid with category chips (left, flexible) and a cart panel (right, 380px). The total is always visible.
- Errors such as out-of-stock appear as toasts and never block the cashier with a modal.
