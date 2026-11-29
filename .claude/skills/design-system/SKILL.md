---
name: design-system
description: Inkwell Blue design tokens for the POS client: which Tailwind classes to use for colors, text, spacing, radius, shadows and states. Use whenever writing or reviewing className styling.
---

# Inkwell Blue: quick reference

The source is `client/src/styles/tokens.css`, and the full docs are in `docs/design-system.md`. Tailwind's default palette is **disabled**, so `bg-blue-500` or `text-gray-600` will not work. Use these instead:

| Need                       | Class                                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Page background            | `bg-bg`                                                                                                      |
| Card / panel               | `bg-surface border border-border rounded-md shadow-card`                                                     |
| Modal                      | `bg-surface rounded-lg shadow-overlay`                                                                       |
| Subtle fill / table header | `bg-surface-muted`                                                                                           |
| Text                       | `text-fg` · secondary `text-fg-muted` · hint `text-fg-subtle`                                                |
| Primary action             | `bg-primary-600 hover:bg-primary-700 active:bg-primary-800 text-fg-on-primary`                               |
| Secondary action           | `bg-surface border border-border hover:bg-surface-muted text-fg`                                             |
| Ghost                      | `hover:bg-primary-50 text-primary-700`                                                                       |
| Danger                     | `bg-danger-600 hover:bg-danger-700 text-white`                                                               |
| Focus ring                 | `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-300 focus-visible:ring-offset-2` |
| Error field                | `border-danger-600` + message `text-danger-600 text-xs`                                                      |
| Status badge               | `bg-success-50 text-success-700` (likewise warning/danger/info)                                              |
| Price                      | `tabular-nums font-semibold`                                                                                 |
| Cart total                 | `text-2xl font-bold tabular-nums`                                                                            |
| Disabled                   | `disabled:opacity-50 disabled:pointer-events-none`                                                           |

Sizes: inputs and md buttons are `h-10`, sm buttons `h-8`, lg (POS) buttons `h-12`. Spacing follows the 4px grid (`gap-2`, `p-4`, `px-3`).
Radius: `rounded-sm` for inputs and badges, `rounded-md` for buttons and cards, `rounded-lg` for modals.
Motion: `transition-colors duration-150`.

Don't: raw hex, `bg-[#…]`, inline color styles, new shadows, or `dark:` variants (semantic tokens already handle dark mode).
If a token is truly missing, add it to `tokens.css` **and** `docs/design-system.md`. Never inline it.
