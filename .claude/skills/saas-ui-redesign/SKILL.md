---
name: saas-ui-redesign
description: Redesign a Vue 3 application's UI into a modern SaaS-style interface. Use this skill when the user asks to restyle, modernize or redesign a Vue app, replace a top navigation bar with a left vertical sidebar, add glass or frosted-glass surfaces, apply a tech-forward color palette with subtle gradients, pair serif and sans-serif fonts, or add button hover effects and scroll animations. Covers design tokens, the sidebar app shell with responsive rail and drawer states, glass cards, typography, motion, and a migration checklist.
---

# SaaS UI Redesign (Vue 3)

Turns a Vue 3 app into a polished SaaS interface: left sidebar navigation, consistent spacing and radii, a tech-forward palette with minimal gradients, frosted-glass surfaces, a serif and sans-serif type pairing, button hover interactions and restrained scroll animation.

This skill changes presentation only. Routes, API calls, data flow, filters and i18n behavior must work exactly as before.

## Bundled references

Read these as needed instead of inventing values:

| File | Use it for |
| --- | --- |
| `references/design-tokens.css` | The `:root` token set: colors, gradients, type, spacing, radii, shadows, glass, layout, z-index, motion |
| `references/sidebar-shell.md` | Sidebar template and CSS, three responsive states, footer controls, sticky bar fix |
| `references/glass-and-motion.md` | Glass recipe, fonts, buttons, `useScrollReveal` composable and `v-reveal` directive |
| `references/migration-checklist.md` | Ordered conversion steps, old-to-new color mapping, verification list |

## Design language

- **Palette:** deep ink sidebar, light canvas, electric indigo primary, cyan accent. Status colors (green, blue, yellow, red) stay as they are.
- **Gradient:** one brand gradient (indigo to cyan), used only on the active nav marker, primary buttons and a faint page wash. Do not add gradients elsewhere.
- **Glass:** translucent cards with backdrop blur and a light border, on top of a soft gradient canvas so the blur is visible.
- **Shape and space:** 8, 12 and 16px radii; a 4px-based spacing scale; no ad hoc values for layout gaps.
- **Type:** serif for page titles, section titles and large KPI numbers; sans-serif for everything else.
- **Motion:** 150 to 220ms transitions with one shared easing, hover lift on buttons and cards, one-time fade-and-rise reveal on scroll. Everything respects `prefers-reduced-motion`.
- **No emojis.** Icons are inline SVG using `currentColor`.

## Workflow

### Step 0. Discover
1. Read the project's `CLAUDE.md` files, the root component (`App.vue`), `index.html` and the router file.
2. Record: nav items and whether labels use i18n; where global CSS lives; hard-coded colors; every `position: fixed` or `sticky` element and `z-index`; dropdowns anchored to the right edge; whether any `@media` rules exist.
3. If `CLAUDE.md` defines a different palette or design system, tell the user this redesign overrides the palette, keep its status colors and any no-emoji rule, and recommend they update that section afterward. Do not edit `CLAUDE.md` unless asked.
4. If the project requires delegating `.vue` edits to a specific subagent (for example `vue-expert`), do so for every `.vue` file you create or significantly change.

### Step 1. Tokens and fonts
- Paste `references/design-tokens.css` into the global (unscoped) stylesheet.
- Add the Google Fonts `<link>` from `references/glass-and-motion.md` to `index.html`.
- Replace hard-coded colors across components with tokens using the mapping in `references/migration-checklist.md`. Do this before restructuring so regressions are easy to spot.

### Step 2. Sidebar shell
- Follow `references/sidebar-shell.md`: fixed sidebar with brand, nav links with inline SVG icons, and a footer holding the language switcher and profile menu.
- Content area uses `margin-left: var(--sidebar-w)`; the token changes per breakpoint (264px, 76px rail, 0 with a drawer).
- Use router-link active classes instead of hand-written route comparisons.
- Fix everything that assumed a top bar: sticky offsets, right-anchored dropdowns, container max-widths, stacking order.
- Any hard-coded nav label becomes an i18n key added to every locale file.

### Step 3. Surfaces and type
- Apply the glass recipe to cards, stat cards, the filter bar, dropdowns and modal panels. Not to table rows or long lists.
- Normalize radii and spacing to the tokens.
- Apply the serif and sans pairing; set `font: inherit` on form controls.

### Step 4. Motion
- Add the `useScrollReveal` composable or the `v-reveal` directive from `references/glass-and-motion.md`.
- Reveal stat cards, cards and section headers only. Never above-the-fold essentials, table rows or modals.
- Add button and card hover and press states; animate only `transform`, `opacity`, `box-shadow` and color.

### Step 5. Verify
Follow the Verify section of `references/migration-checklist.md`: run the dev server, check the app in a browser at wide, medium and phone widths, open every dropdown and modal, scroll to confirm reveals run once, and emulate reduced motion. Use the project's required browser-testing tool if it names one (for example Playwright MCP). Report anything you could not verify.

## Rules and pitfalls

- **Behavior must not change.** After the redesign, filters, routing, loading and error states, and translations work as before.
- **Stacking contexts:** `backdrop-filter` and `transform` create containing blocks for fixed descendants. Keep modals mounted at the app root, not inside glass cards or transformed wrappers.
- **Contrast:** text on glass needs at least 4.5:1 over the lightest and darkest background areas. Check it, do not assume.
- **Performance:** limit backdrop blur to a handful of large surfaces; avoid animating layout properties.
- **Accessibility:** visible `:focus-visible` outlines on buttons and links, `aria-label` on the sidebar and on icon-only rail links, `aria-expanded` on the drawer toggle.
- **Reduced motion:** reveals show immediately and transitions are disabled under `prefers-reduced-motion: reduce`.
- **Comments:** add a short comment wherever logic is not obvious (observer lifecycle, breakpoint-driven tokens, stacking choices).
- **Public repos:** never add credentials, internal hostnames or private registry URLs. The only external asset is the public Google Fonts host.
- **Scope:** do not add a dark-mode toggle, new pages or new dependencies unless asked.

## Output to the user

End with a short summary: files changed, what moved into the sidebar, any hard-coded labels converted to i18n keys, anything not verified, and the recommendation to update the project's design-system notes if the palette changed.
