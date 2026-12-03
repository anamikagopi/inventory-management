<template>
  <div class="app" :class="shellClass">
    <aside class="sidebar" :class="{ open: drawerOpen }" :aria-label="t('nav.primary')" id="primary-sidebar">
      <div class="brand">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" /><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" /></svg>
        </span>
        <div class="brand-text">
          <span class="brand-name">{{ t('nav.companyName') }}</span>
          <span class="brand-sub">{{ t('nav.subtitle') }}</span>
        </div>
      </div>

      <nav class="sidebar-nav">
        <!-- router-link sets router-link-exact-active itself; '/' must be exact or it matches every path -->
        <router-link
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="nav-link"
          :data-label="t(item.labelKey)"
          :aria-label="t(item.labelKey)"
          @click="drawerOpen = false"
        >
          <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path v-for="d in item.icon" :key="d" :d="d" /></svg>
          <span class="nav-label">{{ t(item.labelKey) }}</span>
        </router-link>
      </nav>

      <!-- Hidden at <=768px where the drawer toggle takes over -->
      <button
        class="collapse-btn"
        type="button"
        :aria-expanded="collapsed ? 'false' : 'true'"
        aria-controls="primary-sidebar"
        :aria-label="t(collapsed ? 'nav.expand' : 'nav.collapse')"
        :data-label="t(collapsed ? 'nav.expand' : 'nav.collapse')"
        @click="toggleCollapsed"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path v-if="collapsed" d="M9 6l6 6-6 6" />
          <path v-else d="M15 6l-6 6 6 6" />
        </svg>
        <span class="nav-label">{{ t(collapsed ? 'nav.expand' : 'nav.collapse') }}</span>
      </button>

      <div class="sidebar-footer">
        <LanguageSwitcher />
        <ProfileMenu
          @show-profile-details="showProfileDetails = true"
          @show-tasks="showTasks = true"
        />
      </div>
    </aside>

    <button
      class="sidebar-toggle"
      :class="{ open: drawerOpen }"
      type="button"
      :aria-expanded="drawerOpen ? 'true' : 'false'"
      aria-controls="primary-sidebar"
      :aria-label="t('nav.menu')"
      @click="drawerOpen = !drawerOpen"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path v-if="!drawerOpen" d="M4 7h16M4 12h16M4 17h16" />
        <path v-else d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
    <div class="sidebar-scrim" :class="{ visible: drawerOpen }" @click="drawerOpen = false"></div>

    <div class="content-area">
      <FilterBar />
      <main class="main-content">
        <router-view />
      </main>
    </div>

    <!-- Modals stay at the app root, outside .content-area, so no ancestor traps their fixed overlays -->
    <ProfileDetailsModal
      :is-open="showProfileDetails"
      @close="showProfileDetails = false"
    />

    <TasksModal
      :is-open="showTasks"
      :tasks="tasks"
      @close="showTasks = false"
      @add-task="addTask"
      @delete-task="deleteTask"
      @toggle-task="toggleTask"
    />
  </div>
</template>

<script>
import { ref, onMounted, onBeforeUnmount, computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api } from './api'
import { useAuth } from './composables/useAuth'
import { useI18n } from './composables/useI18n'
import FilterBar from './components/FilterBar.vue'
import ProfileMenu from './components/ProfileMenu.vue'
import ProfileDetailsModal from './components/ProfileDetailsModal.vue'
import TasksModal from './components/TasksModal.vue'
import LanguageSwitcher from './components/LanguageSwitcher.vue'

export default {
  name: 'App',
  components: {
    FilterBar,
    ProfileMenu,
    ProfileDetailsModal,
    TasksModal,
    LanguageSwitcher
  },
  setup() {
    const { currentUser } = useAuth()
    const { t } = useI18n()
    const showProfileDetails = ref(false)
    const showTasks = ref(false)
    const drawerOpen = ref(false)
    const route = useRoute()

    // ---- Collapsible sidebar ----
    const STORAGE_KEY = 'app-sidebar' // 'collapsed' | 'expanded'; absent = follow breakpoints
    const readPref = () => {
      try {
        const v = localStorage.getItem(STORAGE_KEY)
        return v === 'collapsed' || v === 'expanded' ? v : null
      } catch (e) { return null } // storage blocked: behave as "no preference"
    }
    const writePref = (v) => {
      try { localStorage.setItem(STORAGE_KEY, v) } catch (e) { /* not persisted; still works this session */ }
    }
    const query = (q) => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(q) : null)
    const mqRail = query('(max-width: 1100px)')
    const mqDrawer = query('(max-width: 768px)')

    // Everything is initialised synchronously in setup so the first paint is already in the right state
    const pref = ref(readPref())
    const isRailWidth = ref(!!mqRail && mqRail.matches)
    const isDrawerWidth = ref(!!mqDrawer && mqDrawer.matches)
    const onRail = (e) => { isRailWidth.value = e.matches }
    const onDrawer = (e) => { isDrawerWidth.value = e.matches }
    // addEventListener on MediaQueryList is missing on old Safari (<14); fall back to addListener
    const listen = (mq, fn) => { if (!mq) return; mq.addEventListener ? mq.addEventListener('change', fn) : mq.addListener(fn) }
    const unlisten = (mq, fn) => { if (!mq) return; mq.removeEventListener ? mq.removeEventListener('change', fn) : mq.removeListener(fn) }
    listen(mqRail, onRail)
    listen(mqDrawer, onDrawer)
    onBeforeUnmount(() => { unlisten(mqRail, onRail); unlisten(mqDrawer, onDrawer) })

    // Saved choice wins above 768px; otherwise the breakpoint decides. The drawer ignores both.
    const collapsed = computed(() => {
      if (isDrawerWidth.value) return false
      return pref.value ? pref.value === 'collapsed' : isRailWidth.value
    })
    // No class in drawer mode: --sidebar-w then comes from the :root media query (0px)
    const shellClass = computed(() => {
      if (isDrawerWidth.value) return null
      return collapsed.value ? 'sidebar-collapsed' : 'sidebar-expanded'
    })
    const toggleCollapsed = () => {
      pref.value = collapsed.value ? 'expanded' : 'collapsed'
      writePref(pref.value)
    }

    // Stroke icon paths on a 24px grid; `to` doubles as the v-for key
    const navItems = [
      { to: '/', labelKey: 'nav.overview', icon: ['M4 13h6V4H4v9z', 'M14 20h6V4h-6v16z', 'M4 20h6v-3H4v3z'] },
      { to: '/inventory', labelKey: 'nav.inventory', icon: ['M21 8l-9-5-9 5 9 5 9-5z', 'M3 8v8l9 5 9-5V8', 'M12 13v8'] },
      { to: '/orders', labelKey: 'nav.orders', icon: ['M9 4h6a1 1 0 011 1v1H8V5a1 1 0 011-1z', 'M8 6H6a1 1 0 00-1 1v13a1 1 0 001 1h12a1 1 0 001-1V7a1 1 0 00-1-1h-2', 'M9 12h6M9 16h4'] },
      { to: '/spending', labelKey: 'nav.finance', icon: ['M3 7h18v12H3V7z', 'M3 11h18', 'M7 15h3'] },
      { to: '/demand', labelKey: 'nav.demandForecast', icon: ['M3 17l6-6 4 4 8-8', 'M15 7h6v6'] },
      { to: '/reports', labelKey: 'nav.reports', icon: ['M7 3h8l4 4v14H7V3z', 'M15 3v4h4', 'M10 12h6M10 16h6'] }
    ]

    // Close the mobile drawer whenever the route changes (covers back/forward too)
    watch(() => route.path, () => { drawerOpen.value = false })
    const apiTasks = ref([])

    // Merge mock tasks from currentUser with API tasks
    const tasks = computed(() => {
      return [...currentUser.value.tasks, ...apiTasks.value]
    })

    const loadTasks = async () => {
      try {
        apiTasks.value = await api.getTasks()
      } catch (err) {
        console.error('Failed to load tasks:', err)
      }
    }

    const addTask = async (taskData) => {
      try {
        const newTask = await api.createTask(taskData)
        // Add new task to the beginning of the array
        apiTasks.value.unshift(newTask)
      } catch (err) {
        console.error('Failed to add task:', err)
      }
    }

    const deleteTask = async (taskId) => {
      try {
        // Check if it's a mock task (from currentUser)
        const isMockTask = currentUser.value.tasks.some(t => t.id === taskId)

        if (isMockTask) {
          // Remove from mock tasks
          const index = currentUser.value.tasks.findIndex(t => t.id === taskId)
          if (index !== -1) {
            currentUser.value.tasks.splice(index, 1)
          }
        } else {
          // Remove from API tasks
          await api.deleteTask(taskId)
          apiTasks.value = apiTasks.value.filter(t => t.id !== taskId)
        }
      } catch (err) {
        console.error('Failed to delete task:', err)
      }
    }

    const toggleTask = async (taskId) => {
      try {
        // Check if it's a mock task (from currentUser)
        const mockTask = currentUser.value.tasks.find(t => t.id === taskId)

        if (mockTask) {
          // Toggle mock task status
          mockTask.status = mockTask.status === 'pending' ? 'completed' : 'pending'
        } else {
          // Toggle API task
          const updatedTask = await api.toggleTask(taskId)
          const index = apiTasks.value.findIndex(t => t.id === taskId)
          if (index !== -1) {
            apiTasks.value[index] = updatedTask
          }
        }
      } catch (err) {
        console.error('Failed to toggle task:', err)
      }
    }

    onMounted(loadTasks)

    return {
      t,
      showProfileDetails,
      showTasks,
      drawerOpen,
      collapsed,
      shellClass,
      toggleCollapsed,
      navItems,
      tasks,
      addTask,
      deleteTask,
      toggleTask
    }
  }
}
</script>

<style>
/*
 * Design tokens for the SaaS redesign.
 * Paste into the app's global stylesheet (unscoped block) so every component can use var(--token).
 * Status colors are intentionally unchanged from the typical green/blue/yellow/red convention.
 */
:root {
  /* ---- Color: surfaces ---- */
  --ink-950: #0b1020;            /* sidebar background */
  --ink-900: #111833;
  --ink-700: #2a3350;
  --ink-500: #5b6785;            /* secondary text on light surfaces */
  --ink-300: #aab3cc;            /* secondary text on the dark sidebar */
  --canvas: #f5f7fb;             /* page background */
  --surface: #ffffff;
  --line: rgba(15, 23, 42, 0.08);

  /* ---- Color: brand ---- */
  --primary-600: #4f46e5;        /* electric indigo */
  --primary-500: #6366f1;
  --primary-100: #e0e7ff;
  --accent-500: #06b6d4;         /* cyan */
  --accent-100: #cffafe;

  /* ---- Color: status (kept stable across redesigns) ---- */
  --success: #10b981;
  --info: #3b82f6;
  --warning: #f59e0b;
  --danger: #ef4444;

  /* ---- Gradients: use sparingly (active nav marker, primary button, header wash) ---- */
  --gradient-brand: linear-gradient(135deg, var(--primary-600) 0%, var(--accent-500) 100%);
  /* Low-opacity wash; also gives the glass cards something to blur against */
  --gradient-canvas:
    radial-gradient(900px 500px at 8% -10%, rgba(99, 102, 241, 0.14), transparent 60%),
    radial-gradient(800px 480px at 100% 0%, rgba(6, 182, 212, 0.12), transparent 60%),
    var(--canvas);

  /* ---- Type ---- */
  --font-serif: 'Fraunces', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif;
  --font-sans: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, monospace;

  /* ---- Spacing (4px base) ---- */
  --space-1: 0.25rem;
  --space-2: 0.5rem;
  --space-3: 0.75rem;
  --space-4: 1rem;
  --space-5: 1.5rem;
  --space-6: 2rem;
  --space-7: 3rem;
  --space-8: 4rem;

  /* ---- Radii ---- */
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;
  --radius-pill: 9999px;

  /* ---- Elevation ---- */
  --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.06);
  --shadow-md: 0 8px 24px rgba(15, 23, 42, 0.08);
  --shadow-lg: 0 20px 48px rgba(15, 23, 42, 0.14);

  /* ---- Glass ---- */
  --glass-bg: rgba(255, 255, 255, 0.65);
  --glass-border: rgba(255, 255, 255, 0.55);
  --glass-blur: blur(14px) saturate(160%);

  /* ---- Layout ---- */
  --sidebar-w: 264px;            /* expanded */
  --sidebar-w-rail: 76px;        /* icon rail (medium screens) */
  --content-max: 1480px;

  /* ---- Stacking: keep modals above the sidebar ---- */
  --z-sticky: 90;
  --z-sidebar: 100;
  --z-dropdown: 1000;
  --z-modal: 2000;

  /* ---- Motion ---- */
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --dur-fast: 150ms;
  --dur-base: 220ms;
  --dur-slow: 480ms;
}

/* Responsive: the sidebar width variable drives the content offset, so only this block changes per breakpoint */
@media (max-width: 1100px) {
  :root { --sidebar-w: var(--sidebar-w-rail); }
}
@media (max-width: 768px) {
  :root { --sidebar-w: 0px; }   /* sidebar becomes an off-canvas drawer */
}

/* Resolved sidebar state (set on .app by JS). Overrides the media-query defaults above for all descendants. */
.app.sidebar-expanded { --sidebar-w: 264px; }
.app.sidebar-collapsed { --sidebar-w: var(--sidebar-w-rail); }

/* Fallback when backdrop-filter is unsupported: glass would otherwise be see-through text on busy backgrounds */
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  :root { --glass-bg: rgba(255, 255, 255, 0.95); }
}


/* ---------- Base ---------- */
* { margin: 0; padding: 0; box-sizing: border-box; }

body {
  font-family: var(--font-sans);
  background: var(--canvas);
  color: var(--ink-900);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

h1, h2, .page-title, .stat-value { font-family: var(--font-serif); letter-spacing: -0.01em; }
th, .badge, button, input, select, textarea { font-family: var(--font-sans); }
/* Form controls do not inherit fonts by default */
button, input, select, textarea { font: inherit; color: inherit; }

:focus-visible { outline: 2px solid var(--primary-500); outline-offset: 2px; }

/* ---------- Shell ---------- */
.app { min-height: 100vh; }

.sidebar {
  position: fixed;
  inset: 0 auto 0 0;
  width: var(--sidebar-w);
  background: var(--ink-950);
  color: var(--ink-300);
  display: flex;
  flex-direction: column;
  padding: var(--space-5) var(--space-4);
  z-index: var(--z-sidebar);
  /* overflow stays visible so footer dropdowns can escape the sidebar */
  /* Width animates with .content-area margin-left (same duration/easing) */
  transition: transform var(--dur-base) var(--ease), width var(--dur-base) var(--ease);
}

.brand { display: flex; align-items: center; gap: var(--space-3); padding: 0 var(--space-2) var(--space-5); }
.brand-mark {
  flex: none; width: 36px; height: 36px; border-radius: var(--radius-md);
  display: grid; place-items: center; color: #fff;
  background: var(--gradient-brand);
}
.brand-mark svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.brand-text { display: flex; flex-direction: column; min-width: 0; }
.brand-name { font-family: var(--font-serif); font-weight: 600; font-size: 1.05rem; color: #fff; line-height: 1.2; }
.brand-sub { font-size: 0.75rem; color: var(--ink-300); line-height: 1.3; }

.sidebar-nav { display: flex; flex-direction: column; gap: var(--space-1); }

.nav-link {
  position: relative; display: flex; align-items: center; gap: var(--space-3);
  padding: var(--space-3) var(--space-4); border-radius: var(--radius-md);
  color: var(--ink-300); text-decoration: none; font-weight: 500; font-size: 0.925rem;
  transition: background var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease);
}
.nav-link:hover { background: rgba(255, 255, 255, 0.06); color: #fff; }
.nav-link.router-link-exact-active { background: rgba(99, 102, 241, 0.18); color: #fff; }
/* Gradient marker is the one place the brand gradient appears in nav */
.nav-link.router-link-exact-active::before {
  content: ''; position: absolute; left: 0; top: 20%; bottom: 20%; width: 3px;
  border-radius: var(--radius-pill); background: var(--gradient-brand);
}
.nav-icon { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; flex: none; }

.sidebar-footer { margin-top: auto; display: flex; flex-direction: column; gap: var(--space-3); }

.content-area { margin-left: var(--sidebar-w); transition: margin-left var(--dur-base) var(--ease); min-height: 100vh; background: var(--gradient-canvas); background-attachment: fixed; }
.main-content { max-width: var(--content-max); width: 100%; margin: 0 auto; padding: var(--space-5) var(--space-6); }

.sidebar-toggle, .sidebar-scrim { display: none; }

/* Collapse button: bottom of the nav, above the footer */
.collapse-btn {
  display: flex; align-items: center; gap: var(--space-3);
  margin-top: var(--space-4); padding: var(--space-3) var(--space-4);
  position: relative; background: transparent; border: 0; border-radius: var(--radius-md);
  color: var(--ink-300); font-weight: 500; font-size: 0.925rem; cursor: pointer; text-align: left;
  transition: background var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease);
}
.collapse-btn:hover { background: rgba(255, 255, 255, 0.06); color: #fff; }
.collapse-btn svg { width: 20px; height: 20px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.collapse-btn:focus-visible, .nav-link:focus-visible { outline: 2px solid var(--primary-500); outline-offset: 2px; }

/* Rail mode, driven by the resolved class (user choice or breakpoint), not by media queries */
.app.sidebar-collapsed .sidebar { padding-inline: var(--space-3); }
.app.sidebar-collapsed .nav-label,
.app.sidebar-collapsed .brand-text { display: none; }
.app.sidebar-collapsed .brand { justify-content: center; padding-inline: 0; }
.app.sidebar-collapsed .nav-link,
.app.sidebar-collapsed .collapse-btn { justify-content: center; padding-inline: 0; }

/* CSS-only tooltip. Sidebar overflow is visible so it is not clipped; one step under dropdowns. */
.app.sidebar-collapsed .nav-link::after,
.app.sidebar-collapsed .collapse-btn::after {
  content: attr(data-label);
  position: absolute; left: calc(100% + var(--space-3)); top: 50%;
  transform: translateY(-50%);
  padding: var(--space-1) var(--space-3); border-radius: var(--radius-sm);
  background: var(--ink-900); color: #fff; font-size: 0.8rem; font-weight: 500; white-space: nowrap;
  box-shadow: var(--shadow-md); pointer-events: none;
  opacity: 0; visibility: hidden;
  transition: opacity var(--dur-fast) var(--ease);
  z-index: calc(var(--z-dropdown) - 1);
}
.app.sidebar-collapsed .nav-link:hover::after,
.app.sidebar-collapsed .nav-link:focus-visible::after,
.app.sidebar-collapsed .collapse-btn:hover::after,
.app.sidebar-collapsed .collapse-btn:focus-visible::after { opacity: 1; visibility: visible; }

@media (max-width: 768px) {
  .sidebar { width: 264px; transform: translateX(-100%); padding-inline: var(--space-4); }
  .sidebar.open { transform: none; box-shadow: var(--shadow-lg); }
  /* Drawer always shows full labels (the collapsed class is never applied here) */
  .collapse-btn { display: none; }
  .main-content { padding: var(--space-4); }

  .sidebar-toggle {
    display: grid; place-items: center;
    position: fixed; top: var(--space-3); left: var(--space-3);
    width: 40px; height: 40px; border-radius: var(--radius-md);
    background: var(--glass-bg); border: 1px solid var(--glass-border);
    -webkit-backdrop-filter: var(--glass-blur); backdrop-filter: var(--glass-blur);
    box-shadow: var(--shadow-md); color: var(--ink-900); cursor: pointer;
    /* Above the sidebar so it can still close the drawer; slides beside the open drawer */
    z-index: calc(var(--z-sidebar) + 1);
    transition: transform var(--dur-base) var(--ease);
  }
  .sidebar-toggle.open { transform: translateX(264px); }
  .sidebar-toggle svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }

  .sidebar-scrim {
    display: block; position: fixed; inset: 0;
    background: rgba(11, 16, 32, 0.45);
    /* Just under the sidebar, over sticky content */
    z-index: calc(var(--z-sidebar) - 1);
    opacity: 0; pointer-events: none;
    transition: opacity var(--dur-base) var(--ease);
  }
  .sidebar-scrim.visible { opacity: 1; pointer-events: auto; }
}

/* ---------- Page header ---------- */
.page-header { margin-bottom: var(--space-5); }
.page-header h2 {
  font-size: 2rem; font-weight: 600; color: var(--ink-900);
  margin-bottom: var(--space-1); letter-spacing: -0.02em;
}
.page-header p { color: var(--ink-500); font-size: 0.938rem; }

/* ---------- Glass surfaces ---------- */
.glass, .card, .stat-card {
  background: var(--glass-bg);
  -webkit-backdrop-filter: var(--glass-blur);
  backdrop-filter: var(--glass-blur);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--space-4);
  margin-bottom: var(--space-5);
}

.stat-card {
  padding: var(--space-5);
  transition: transform var(--dur-base) var(--ease), box-shadow var(--dur-base) var(--ease);
}
.stat-card:hover { transform: translateY(-2px); box-shadow: var(--shadow-md); }

.stat-label {
  color: var(--ink-500); font-size: 0.75rem; font-weight: 600;
  text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: var(--space-2);
}
.stat-value {
  font-size: 2.25rem; font-weight: 600; color: var(--ink-900);
  font-variant-numeric: tabular-nums;   /* equal-width digits so KPIs do not jitter */
}
.stat-card.warning .stat-value { color: #b45309; }
.stat-card.success .stat-value { color: #047857; }
.stat-card.danger .stat-value { color: #b91c1c; }
.stat-card.info .stat-value { color: var(--primary-600); }

.card { padding: var(--space-5); margin-bottom: var(--space-5); }
.card-header {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: var(--space-4); padding-bottom: var(--space-3);
  border-bottom: 1px solid var(--line);
}
.card-title { font-family: var(--font-serif); font-size: 1.2rem; font-weight: 600; color: var(--ink-900); letter-spacing: -0.01em; }

/* ---------- Tables (no blur on rows) ---------- */
.table-container { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; }
thead { background: rgba(15, 23, 42, 0.03); border-bottom: 1px solid var(--line); }
th {
  text-align: left; padding: var(--space-2) var(--space-3);
  font-weight: 600; color: var(--ink-500); font-size: 0.75rem;
  text-transform: uppercase; letter-spacing: 0.06em;
}
td { padding: var(--space-2) var(--space-3); border-top: 1px solid var(--line); color: var(--ink-700); font-size: 0.875rem; }
tbody tr { transition: background-color var(--dur-fast) var(--ease); }
tbody tr:hover { background: rgba(99, 102, 241, 0.05); }

/* ---------- Badges (status colors unchanged: green/blue/yellow/red) ---------- */
.badge {
  display: inline-block; padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-pill); font-size: 0.75rem; font-weight: 600;
  text-transform: uppercase; letter-spacing: 0.025em;
}
.badge.success, .badge.increasing { background: #d1fae5; color: #065f46; }
.badge.warning, .badge.medium { background: #fef3c7; color: #92400e; }
.badge.danger, .badge.decreasing, .badge.high { background: #fee2e2; color: #991b1b; }
.badge.info, .badge.low { background: #dbeafe; color: #1e40af; }
.badge.stable { background: var(--primary-100); color: #3730a3; }

/* ---------- Loading / error ---------- */
.loading { text-align: center; padding: var(--space-7); color: var(--ink-500); font-size: 0.938rem; }
.error {
  background: #fef2f2; border: 1px solid #fecaca; color: #991b1b;
  padding: var(--space-4); border-radius: var(--radius-sm);
  margin: var(--space-4) 0; font-size: 0.938rem;
}

/* ---------- Buttons ---------- */
.btn {
  position: relative; overflow: hidden; display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2);
  padding: var(--space-3) var(--space-5);
  border: 1px solid transparent; border-radius: var(--radius-md);
  font: 500 0.9rem var(--font-sans); cursor: pointer;
  transition: transform var(--dur-fast) var(--ease), box-shadow var(--dur-base) var(--ease),
              background var(--dur-base) var(--ease);
}
.btn-primary { color: #fff; background: var(--gradient-brand); box-shadow: var(--shadow-sm); }
.btn:hover { transform: translateY(-1px); box-shadow: var(--shadow-md); }
.btn:active { transform: translateY(0) scale(0.98); }
.btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; box-shadow: none; }
.btn:focus-visible { outline: 2px solid var(--primary-500); outline-offset: 2px; }
/* Sheen sweep on hover: a light band slides across the button */
.btn-primary::after {
  content: ''; position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(110deg, transparent 30%, rgba(255, 255, 255, 0.35) 50%, transparent 70%);
  transform: translateX(-120%);
  transition: transform var(--dur-slow) var(--ease);
}
.btn-primary:hover::after { transform: translateX(120%); }
.btn-ghost { background: transparent; border-color: var(--line); color: var(--ink-700); }
.btn-ghost:hover { background: var(--primary-100); border-color: transparent; }

/* ---------- Scroll reveal (see directives/reveal.js) ---------- */
.reveal {
  opacity: 0; transform: translateY(12px);
  transition: opacity var(--dur-slow) var(--ease), transform var(--dur-slow) var(--ease);
  transition-delay: var(--reveal-delay, 0ms);
}
.reveal.is-visible { opacity: 1; transform: none; }

/* Reduced motion: everything visible immediately, no transitions or hover movement */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition: none !important; animation: none !important; }
  .reveal { opacity: 1; transform: none; }
  .btn:hover, .stat-card:hover { transform: none; }
  .btn-primary::after { display: none; }
}
</style>
