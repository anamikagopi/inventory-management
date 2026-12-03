// Standalone Playwright smoke test. Run from tests/e2e:  npm run smoke
// Requires both servers running (frontend :3000, backend :8001).
// Options (env): BASE_URL, API_URL, HEADED=1 to watch the browser,
// USE_SYSTEM_CHROME=1 to use installed Chrome instead of Playwright's Chromium.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000'
const API_URL = process.env.API_URL || 'http://localhost:8001'
const SHOTS = new URL('./screenshots/', import.meta.url).pathname

const ROUTES = [
  { path: '/', name: 'overview' },
  { path: '/inventory', name: 'inventory' },
  { path: '/orders', name: 'orders' },
  { path: '/spending', name: 'finance' },
  { path: '/demand', name: 'demand' },
  { path: '/reports', name: 'reports' },
]

let failures = 0
const check = (ok, label, detail = '') => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}${!ok && detail ? ` -> ${detail}` : ''}`)
  if (!ok) failures++
}

async function main() {
  mkdirSync(SHOTS, { recursive: true })

  // Fail fast with a clear message instead of a Playwright timeout when a server is down.
  for (const [label, url] of [['frontend', BASE_URL], ['backend', `${API_URL}/docs`]]) {
    try {
      const res = await fetch(url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
    } catch (e) {
      console.error(`Cannot reach ${label} at ${url} (${e.message}). Start the servers first.`)
      process.exit(2)
    }
  }

  // USE_SYSTEM_CHROME=1 drives the installed Google Chrome, for networks where
  // `playwright install` can't download Chromium (e.g. TLS-intercepting proxies).
  const browser = await chromium.launch({
    headless: !process.env.HEADED,
    ...(process.env.USE_SYSTEM_CHROME ? { channel: 'chrome' } : {}),
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })

  // Collected per route and reset before each navigation.
  let consoleErrors = []
  let badApi = []
  page.on('pageerror', (e) => consoleErrors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()))
  page.on('response', (r) => {
    if (r.url().startsWith(API_URL) && r.status() >= 400) badApi.push(`${r.status()} ${r.url()}`)
  })

  for (const { path, name } of ROUTES) {
    console.log(`\n${path}  (${name})`)
    consoleErrors = []
    badApi = []

    await page.goto(BASE_URL + path, { waitUntil: 'networkidle' })

    // Sidebar link for this route should be the active one (exact match, so '/' isn't always active).
    const active = page.locator('.nav-link.router-link-exact-active')
    check((await active.count()) === 1, 'exactly one active nav link')
    const href = await active.first().getAttribute('href').catch(() => null)
    check(href === path, 'active nav link matches route', `got ${href}`)

    // Views render their page title as an <h2> (e.g. Dashboard.vue), not an <h1>.
    const title = page.locator('h1, h2').first()
    check(await title.isVisible().catch(() => false), 'page title (h1/h2) visible')

    // Charts and tables render from API data; an empty page usually means the API call failed.
    const textLen = (await page.locator('main, .main-content, #app').first().innerText()).trim().length
    check(textLen > 100, 'page has content', `only ${textLen} chars`)

    check(badApi.length === 0, 'no failed API requests', badApi.join('; '))
    check(consoleErrors.length === 0, 'no console/page errors', consoleErrors.join(' | '))

    await page.screenshot({ path: `${SHOTS}${name}.png`, fullPage: true })
  }

  // Responsive check from the design system: icon rail under 1100px, drawer under 768px.
  console.log('\nresponsive layout')
  await page.setViewportSize({ width: 1000, height: 800 })
  await page.goto(BASE_URL + '/', { waitUntil: 'networkidle' })
  const sidebarWidth = await page.locator('aside, .sidebar').first().evaluate((el) => el.getBoundingClientRect().width)
  check(sidebarWidth < 100, 'sidebar collapses to icon rail under 1100px', `width ${sidebarWidth}`)
  await page.screenshot({ path: `${SHOTS}rail.png` })

  await browser.close()
  console.log(`\n${failures === 0 ? 'All checks passed' : `${failures} check(s) failed`}. Screenshots: ${SHOTS}`)
  process.exit(failures === 0 ? 0 : 1)
}

main().catch((e) => {
  console.error(e)
  process.exit(2)
})
