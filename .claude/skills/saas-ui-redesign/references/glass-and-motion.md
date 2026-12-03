# Glass surfaces and motion

All values come from `design-tokens.css`. Keep effects minimal: glass on cards and overlays, one gradient accent, short transitions.

## Glass surface

```css
.glass, .card, .stat-card {
  background: var(--glass-bg);
  -webkit-backdrop-filter: var(--glass-blur);
  backdrop-filter: var(--glass-blur);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}
```

Rules:
- Glass only reads as glass when there is something behind it. The content area must use `--gradient-canvas`, not a flat color.
- Limit `backdrop-filter` to cards, the filter bar, dropdowns and modal panels. Do not put it on table rows or every list item: it is expensive to paint.
- A `backdrop-filter` element creates a stacking context and a containing block for fixed descendants. Do not wrap a `position: fixed` modal inside a glass card. Mount modals at the app root.
- Text on glass must keep contrast of at least 4.5:1 against `--glass-bg` over the lightest and darkest part of the background.
- The tokens file already switches `--glass-bg` to a near-opaque fill when `backdrop-filter` is unsupported.

Modal panels: use `--glass-bg` with a stronger blur (`blur(20px)`) over a `rgba(11, 16, 32, 0.45)` scrim.

## Typography

Load once in `index.html` (this is the only external asset; it needs the public Google Fonts host):

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
```

Pairing rule: serif for page titles, section titles and large KPI numbers; sans for everything else (body, nav, tables, buttons, forms).

```css
body { font-family: var(--font-sans); color: var(--ink-900); }
h1, h2, .page-title, .stat-value { font-family: var(--font-serif); letter-spacing: -0.01em; }
.stat-value { font-variant-numeric: tabular-nums; }   /* digits keep equal width so KPI values do not jitter */
th, .badge, button, input, select { font-family: var(--font-sans); }
```

Form controls do not inherit fonts by default. Set `font: inherit` on them.

## Buttons

```css
.btn {
  position: relative; overflow: hidden;
  padding: var(--space-3) var(--space-5);
  border: 1px solid transparent; border-radius: var(--radius-md);
  font: 500 0.9rem var(--font-sans); cursor: pointer;
  transition: transform var(--dur-fast) var(--ease), box-shadow var(--dur-base) var(--ease),
              background var(--dur-base) var(--ease);
}
.btn-primary { color: #fff; background: var(--gradient-brand); box-shadow: var(--shadow-sm); }
.btn:hover { transform: translateY(-1px); box-shadow: var(--shadow-md); }
.btn:active { transform: translateY(0) scale(0.98); }
.btn:focus-visible { outline: 2px solid var(--primary-500); outline-offset: 2px; }

/* Sheen sweep on hover: a light band slides across the button */
.btn-primary::after {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(110deg, transparent 30%, rgba(255, 255, 255, 0.35) 50%, transparent 70%);
  transform: translateX(-120%);
  transition: transform var(--dur-slow) var(--ease);
}
.btn-primary:hover::after { transform: translateX(120%); }

.btn-ghost { background: transparent; border-color: var(--line); color: var(--ink-700); }
.btn-ghost:hover { background: var(--primary-100); border-color: transparent; }
```

Cards that are clickable: `transition: transform var(--dur-base) var(--ease), box-shadow var(--dur-base) var(--ease)` and on hover `transform: translateY(-2px); box-shadow: var(--shadow-md)`.

Animate only `transform`, `opacity`, `box-shadow` and colors. Never animate width, height, top or left.

## Scroll reveal

Composable, written once in `src/composables/useScrollReveal.js`:

```js
import { onBeforeUnmount } from 'vue'

// Adds .is-visible the first time an element enters the viewport, then stops observing it.
export function useScrollReveal() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // Observer is only created when motion is allowed; otherwise elements are shown immediately
  const observer = reduced ? null : new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible')
        observer.unobserve(entry.target)   // reveal once; re-animating on every scroll is distracting
      }
    })
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' })

  const observe = (el) => {
    if (!el) return
    if (!observer) { el.classList.add('is-visible'); return }
    observer.observe(el)
  }
  onBeforeUnmount(() => observer && observer.disconnect())
  return { observe }
}
```

Directive form so templates stay clean, registered in `main.js` with `app.directive('reveal', revealDirective)`:

```js
// src/directives/reveal.js
export const revealDirective = {
  mounted(el, binding) {
    el.classList.add('reveal')
    if (binding.value?.delay) el.style.setProperty('--reveal-delay', `${binding.value.delay}ms`)
    // One shared observer per page would be cheaper; per-element is fine for a few dozen nodes
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) { el.classList.add('is-visible'); return }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { el.classList.add('is-visible'); io.disconnect() }
    }, { threshold: 0.12 })
    io.observe(el)
    el._revealIO = io
  },
  unmounted(el) { el._revealIO && el._revealIO.disconnect() }
}
```

```css
.reveal { opacity: 0; transform: translateY(12px);
  transition: opacity var(--dur-slow) var(--ease), transform var(--dur-slow) var(--ease);
  transition-delay: var(--reveal-delay, 0ms); }
.reveal.is-visible { opacity: 1; transform: none; }

@media (prefers-reduced-motion: reduce) {
  .reveal { opacity: 1; transform: none; transition: none; }
  .btn, .nav-link, .card { transition: none; }
  .btn-primary::after { display: none; }
}
```

Usage: `<div class="stat-card" v-reveal>`; stagger a grid with `v-reveal="{ delay: i * 60 }"` (cap delay at about 300ms). Apply to stat cards, cards and section headers. Do not apply to table rows, modals, or anything above the fold that must be readable immediately; above-the-fold items that start hidden cause a visible flash.
