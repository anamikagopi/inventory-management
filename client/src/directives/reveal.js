// v-reveal: fade-and-rise once when the element first enters the viewport.
// Usage: v-reveal or v-reveal="{ delay: 60 }" (ms, keep <= 300 when staggering).
// Styles for .reveal / .is-visible live in the global stylesheet in App.vue.
export const revealDirective = {
  mounted(el, binding) {
    el.classList.add('reveal')
    if (binding.value?.delay) el.style.setProperty('--reveal-delay', `${binding.value.delay}ms`)

    // Reduced motion: show immediately, never create an observer
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced || typeof IntersectionObserver === 'undefined') {
      el.classList.add('is-visible')
      return
    }

    // Per-element observer is fine for a few dozen nodes; it disconnects after the first reveal
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        el.classList.add('is-visible')
        io.disconnect()
        el._revealIO = null
      }
    }, { threshold: 0.12 })
    io.observe(el)
    el._revealIO = io
  },
  // Lifecycle: disconnect if the element is removed before it ever became visible
  unmounted(el) {
    if (el._revealIO) el._revealIO.disconnect()
  }
}
