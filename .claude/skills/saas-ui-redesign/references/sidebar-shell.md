# Sidebar shell pattern

Replaces a top navigation bar with a fixed left sidebar. Uses tokens from `design-tokens.css`.

## Structure

```
div.app
  aside.sidebar            (fixed, left)
    div.brand              (logo mark + app name)
    nav.sidebar-nav        (router-links, each with inline SVG icon + label)
    div.sidebar-footer     (language switcher, profile menu)
  button.sidebar-toggle    (visible below 768px only)
  div.sidebar-scrim        (drawer backdrop, below 768px only)
  div.content-area         (margin-left: var(--sidebar-w))
    <global filter bar, if the app has one>
    main.main-content
      router-view
```

Keep modals mounted at the end of `.app`, outside `.content-area`, so their `position: fixed` overlays are not trapped by any transform on an ancestor.

## Template sketch

```vue
<aside class="sidebar" :class="{ open: drawerOpen }" aria-label="Primary">
  <div class="brand">
    <span class="brand-mark" aria-hidden="true"></span>
    <span class="brand-name">{{ t('app.title') }}</span>
  </div>

  <nav class="sidebar-nav">
    <!-- router-link adds router-link-exact-active itself; do not hand-roll $route.path checks -->
    <router-link v-for="item in navItems" :key="item.to" :to="item.to" class="nav-link"
                 @click="drawerOpen = false">
      <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="item.icon" /></svg>
      <span class="nav-label">{{ t(item.labelKey) }}</span>
    </router-link>
  </nav>

  <div class="sidebar-footer">
    <!-- existing LanguageSwitcher and ProfileMenu move here -->
  </div>
</aside>
```

Define `navItems` as an array in `<script>` with a stable `to` as the v-for key. Every label must be an i18n key if the app has i18n; add missing keys to each locale file instead of hard-coding English.

Icons are inline SVG paths (stroke icons, 24px grid, `stroke="currentColor"`). No emojis and no icon font dependency.

## CSS

```css
.sidebar {
  position: fixed; inset: 0 auto 0 0;
  width: var(--sidebar-w);
  background: var(--ink-950);
  color: var(--ink-300);
  display: flex; flex-direction: column;
  padding: var(--space-5) var(--space-4);
  z-index: var(--z-sidebar);
  transition: transform var(--dur-base) var(--ease);
}
.content-area { margin-left: var(--sidebar-w); min-height: 100vh; background: var(--gradient-canvas); }
.main-content { max-width: var(--content-max); margin: 0 auto; padding: var(--space-5) var(--space-6); }

.nav-link {
  position: relative; display: flex; align-items: center; gap: var(--space-3);
  padding: var(--space-3) var(--space-4); border-radius: var(--radius-md);
  color: var(--ink-300); text-decoration: none;
  transition: background var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease);
}
.nav-link:hover { background: rgba(255, 255, 255, 0.06); color: #fff; }
.nav-link.router-link-exact-active { background: rgba(99, 102, 241, 0.18); color: #fff; }
/* Gradient marker is the one place the brand gradient appears in nav */
.nav-link.router-link-exact-active::before {
  content: ''; position: absolute; left: 0; top: 20%; bottom: 20%; width: 3px;
  border-radius: var(--radius-pill); background: var(--gradient-brand);
}
.nav-icon { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.8; flex: none; }

.sidebar-footer { margin-top: auto; display: flex; flex-direction: column; gap: var(--space-3); }
```

If the app uses `router-link-active` for nested routes, use that class instead of `-exact-active`. For a root route `/`, `router-link-active` matches every path, so keep `-exact-active` for it.

## Responsive states

| Width | Sidebar | Notes |
| --- | --- | --- |
| above 1100px | 264px, icon + label | default |
| 769 to 1100px | 76px rail, icon only | hide `.nav-label` and `.brand-name`; keep a `title` or `aria-label` on each link |
| 768px and below | off-canvas drawer | `transform: translateX(-100%)`, `.open` resets it; `.content-area` margin-left is 0 via the token; show `.sidebar-toggle` and `.sidebar-scrim` |

```css
@media (max-width: 1100px) { .nav-label, .brand-name { display: none; } .nav-link { justify-content: center; } }
@media (max-width: 768px) {
  .sidebar { width: 264px; transform: translateX(-100%); }
  .sidebar.open { transform: none; }
  .nav-label, .brand-name { display: inline; }   /* restore labels inside the drawer */
  .main-content { padding: var(--space-4); }
}
```

Close the drawer on route change and on scrim click. Trap nothing else: no focus-trap library is needed for a simple nav drawer, but the toggle button needs `aria-expanded`.

## Controls moved into the footer

- Dropdowns that were anchored `right: 0` under a top bar will clip inside a left sidebar. Anchor them `left: 0` and open them upward (`bottom: calc(100% + 8px)`) or to the right (`left: calc(100% + 8px); bottom: 0`) with `z-index: var(--z-dropdown)`. The sidebar is `overflow: visible` so the menu can escape it.
- In rail mode, show only the avatar or globe icon, not the full control.

## Sticky filter bar

If the app has a sticky bar that used `top: <old nav height>`, set it to `top: 0` and give it `z-index: var(--z-sticky)`. It now sticks to the viewport top beside the sidebar, since the top bar is gone.
