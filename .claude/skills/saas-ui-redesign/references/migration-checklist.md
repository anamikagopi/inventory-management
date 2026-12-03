# Migration checklist

Work in this order. Each step should leave the app runnable.

## 1. Inventory before touching anything
- [ ] Read the root and client `CLAUDE.md`, the root component (`App.vue`), `index.html`, and the router file.
- [ ] List nav items (route, label, whether label is an i18n key).
- [ ] Find where global CSS lives (usually an unscoped `<style>` in `App.vue`).
- [ ] Grep for hard-coded colors: `grep -rhoE '#[0-9a-fA-F]{6}' src | sort | uniq -c | sort -rn`.
- [ ] Grep for `position: fixed`, `position: sticky`, `z-index`, and `right: 0` dropdowns.
- [ ] Grep for `@media` (many small apps have none).
- [ ] Note any design-system rules in `CLAUDE.md`. If they specify a different palette, tell the user the redesign overrides it, keep status colors and any no-emoji rule, and recommend they update that doc section afterwards. Do not edit it unasked.

## 2. Tokens
- [ ] Add `references/design-tokens.css` to the global stylesheet.
- [ ] Add the font `<link>` to `index.html`.
- [ ] Replace hard-coded colors with tokens using this mapping (common Tailwind-slate values):

| Old value | Replace with |
| --- | --- |
| `#0f172a`, `#1e293b` | `var(--ink-900)` |
| `#64748b` | `var(--ink-500)` |
| `#e2e8f0`, `#cbd5e1` (borders) | `var(--line)` |
| `#f8fafc`, `#f1f5f9` (backgrounds) | `var(--canvas)` or `var(--surface)` |
| `#3b82f6`, `#2563eb` (primary) | `var(--primary-600)` |
| `#eff6ff` (primary tint) | `var(--primary-100)` |
| `#10b981`, `#f59e0b`, `#ef4444`, `#dc2626` | status tokens, unchanged in meaning |
| off-palette accents (for example a stray purple) | nearest brand token |

Charts that use SVG fills should read the same tokens (`fill="var(--primary-600)"` works in inline SVG) so the palette stays in one place.

## 3. Shell (see `sidebar-shell.md`)
- [ ] Replace the top bar with the sidebar; move language and profile controls into the footer.
- [ ] Convert hand-written active checks (`$route.path === ...`) to `router-link` active classes.
- [ ] Move any label that was hard-coded in English to an i18n key in every locale file.
- [ ] Set the sticky filter bar to `top: 0`; remove offsets that assumed the old nav height.
- [ ] Re-anchor dropdowns (`left: 0`, open upward or sideways).
- [ ] Normalize stacking: sidebar 100, sticky 90, dropdown 1000, modal 2000. Raise any modal below 2000.
- [ ] Remove `max-width` containers that existed on the old nav so the content width is set only by `--content-max`.

## 4. Surfaces and type (see `glass-and-motion.md`)
- [ ] Cards, stat cards, filter bar, dropdowns, modal panels use the glass recipe.
- [ ] Radii: replace 4/6/8/10/12px mix with `--radius-sm/md/lg` (pill for badges, `50%` for avatars).
- [ ] Spacing: replace one-off rem values with `--space-*` where they are layout gaps and padding.
- [ ] Serif on page titles and KPI values; sans elsewhere; `font: inherit` on form controls.

## 5. Motion
- [ ] Add `useScrollReveal` or the `v-reveal` directive and register it.
- [ ] Apply to stat cards, cards and section headers only, not above-the-fold critical text or table rows.
- [ ] Add button and card hover states; confirm `prefers-reduced-motion` disables them.

## 6. Verify
- [ ] Start the dev server and use Playwright against the dev URL.
- [ ] Screenshot at 1440px, 1000px and 390px wide: sidebar full, rail, drawer.
- [ ] Open each dropdown and each modal: nothing clipped, modals above the sidebar.
- [ ] Scroll a long page: reveal runs once; no layout shift.
- [ ] Emulate reduced motion: everything visible immediately, no transitions.
- [ ] Check the browser console for errors and the app for unchanged behavior (filters, routing, data loading).

## Project rules to respect
- Delegate creating or significantly modifying any `.vue` file to the `vue-expert` subagent when the project requires it.
- Add a short comment wherever logic is non-obvious (observer lifecycle, stacking contexts, breakpoint-driven tokens).
- No emojis in the UI; icons are inline SVG.
- Never commit credentials, internal hostnames or private registry URLs, especially in public repos.
