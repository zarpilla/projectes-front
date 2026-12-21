// Shared setup and helpers of the end-to-end tests (see ../README.md, "End-to-end tests").
//
// These tests save for real, so they only run against a throwaway copy of an
// anonymized tenant:
//   - the app is pointed at E2E_API_URL (local only), every other backend is blocked;
//   - before writing, the database must contain the "E2E SENTINEL" contact that
//     e2e-db.sh adds to its copies, so a real tenant can never be written to.
//
// Settings come from ../.env.e2e (E2E_USER, E2E_PASSWORD, E2E_BASE_URL, E2E_API_URL).
// Records are named "E2E <run stamp> ..." so runs don't collide; rebuild the
// database with e2e-db.sh to start clean.
//
// Each spec file calls useE2E() once at the top: it runs its tests in order on one
// logged-in page (later tests use what earlier ones created), exported as `page`.
// useE2E({ serial: false }) is for specs whose tests don't depend on each other: a
// failure doesn't skip the rest (Playwright then starts a new session for them).

import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const envFile = path.join(here, '..', '.env.e2e')
export const env = {
  ...Object.fromEntries(
    (fs.existsSync(envFile) ? fs.readFileSync(envFile, 'utf8') : '')
      .split('\n').map(l => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)).filter(Boolean).map(m => [m[1], m[2]])
  ),
  ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('E2E_')))
}
const BASE_URL = env.E2E_BASE_URL || 'http://localhost:8082/'
export const API_URL = env.E2E_API_URL || 'http://localhost:1339'
const SENTINEL = 'E2E SENTINEL'

export const STAMP = new Date().toISOString().replace(/\D/g, '').slice(2, 14)
export const NAME = `E2E ${STAMP}`

// Bugs these flows are known to hit, that are not about the flows themselves.
// They are reported as annotations instead of failing the run; remove an entry
// once its bug is fixed so it can't come back unnoticed.
const KNOWN_ERRORS = [
  {
    match: /reading 'getService'.*ProjectGannt\.vue/,
    why: 'ProjectGannt: the mounted() timers still run after the chart is destroyed (leaving the planning quickly)'
  }
]

// --- session -------------------------------------------------------------------

export let page
let jwt
const errors = []
// what a spec's tests share: the logged-in user (`me`) and whatever they create
export const state = {}

// The guided tours seen by every e2e user, so their overlay never covers the
// screen a spec works on (issues/508); hours-tour.spec.mjs opts out to test it.
export const SEEN_TOURS = { 'hores-2026': '2026-01-01T00:00:00.000Z' }

// A page pointed at the e2e backend, with every other backend blocked, not logged in.
// `tours`: true to show the guided tours as to a new user.
export async function openAnonymous (browser, { tours = false } = {}) {
  const host = new URL(API_URL).hostname
  if (!['127.0.0.1', 'localhost', '::1'].includes(host)) throw new Error(`E2E_API_URL must be local, got ${API_URL}`)
  const context = await browser.newContext({ baseURL: BASE_URL, viewport: { width: 1440, height: 900 }, locale: 'ca-ES', timezoneId: 'Europe/Madrid' })
  // routes on the context, so tabs the app opens (window.open) follow them too.
  // The front reads its API url at runtime from /config.js; point it at the e2e backend
  await context.route(/\/config\.js(\?|$)/, route => route.fulfill({
    contentType: 'application/javascript',
    body: `window.APP_CONFIG = ${JSON.stringify({ VUE_APP_API_URL: API_URL, VUE_APP_PATH: BASE_URL, VUE_APP_RESET_PASSWORD: BASE_URL + 'reset-password' })};`
  }))
  // and never let a request reach another backend (some components read the build-time url)
  const allowed = new URL(API_URL).origin
  await context.route(/\/(api|uploads)\//, route =>
    new URL(route.request().url()).origin === allowed ? route.continue() : route.abort())
  if (!tours) {
    await context.route(/\/api\/users\/me\/tours(\?|$)/, route => route.request().method() === 'GET'
      ? route.fulfill({ contentType: 'application/json', body: JSON.stringify({ tours: SEEN_TOURS }) })
      : route.continue())
  }
  return context.newPage()
}

// Same, logged in as `user`
export async function openSession (browser, user = env.E2E_USER, password = env.E2E_PASSWORD, options = {}) {
  const p = await openAnonymous(browser, options)
  await login(p, user, password)
  return p
}

export async function login (p, user, password) {
  await p.goto('#/')
  await p.locator('input[type=email]').fill(user)
  await p.locator('input[type=password]').fill(password)
  await p.locator('[type=submit]').first().click()
  await p.waitForFunction(() => !!localStorage.getItem('jwt'))
  await p.waitForURL(url => !/\/(#\/?)?$/.test(url.href))
}

const cleanups = []
// runs `fn` after the spec's last test, while the session is still open
export function onCleanup (fn) {
  cleanups.push(fn)
}

// Orders entered by the spec are never late, whatever the time and day of the
// run: every day a working day, limit and closing at 23 h; restored after the
// spec. The empty database's next-day limit is 13 h, so a nightly run after
// 13 h (or on a weekend) got the office's «Comanda fora de temps» dialog
// (issues/363) and the order was never saved. The late rules have their own
// test in logistics.spec.mjs.
export async function ordersNeverLate () {
  const me = await api('GET', 'me?populate=orders_options')
  const options = me.orders_options || {}
  onCleanup(() => api('PUT', 'me', { data: { orders_options: { ...options, id: undefined } } }))
  await api('PUT', 'me', {
    data: {
      orders_options: {
        ...options,
        id: undefined,
        next_day_limit_hour: 23,
        route_closing_hour: 23,
        working_days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
      }
    }
  })
  await noHolidaysAround()
}

// The holidays for everyone are never working days for the order limits
// (issues/363): the day after one closes on the working day before it. The e2e
// database is a copy of a tenant, with its holidays, so on 8 December (a
// holiday) the orders for the 9th were already closed and the order specs
// failed. The holidays the app and the API look at (a month back, three months
// ahead) are taken away for the spec, and put back after.
async function noHolidaysAround () {
  const day = offset => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10)
  const festives = await api('GET', `festives?_where[date_gte]=${day(-35)}&_where[date_lte]=${day(100)}&_limit=-1`)
  const holidays = festives.filter(f => !f.users_permissions_user)
  for (const f of holidays) await api('DELETE', `festives/${f.id}`)
  onCleanup(async () => {
    for (const f of holidays) {
      await api('POST', 'festives', { data: { date: String(f.date).slice(0, 10), festive_type: f.festive_type?.id ?? f.festive_type ?? null } })
    }
  })
}

// Registers the hooks of a spec file: one session for all its tests, the sentinel
// check, and a failure screenshot plus the uncaught-errors check after each test.
export function useE2E ({ serial = true } = {}) {
  if (serial) test.describe.configure({ mode: 'serial' })

  test.beforeAll(async ({ browser }) => {
    test.skip(!env.E2E_USER || !env.E2E_PASSWORD, 'E2E_USER and E2E_PASSWORD are required (.env.e2e)')
    page = await openSession(browser)
    page.on('pageerror', e => errors.push((e.stack || String(e)).split('\n').slice(0, 12).join(' ').replace(/https?:\/\/[^/]+/g, '')))
    jwt = await page.evaluate(() => localStorage.getItem('jwt'))

    const sentinel = await api('GET', `contacts?_where[name]=${encodeURIComponent(SENTINEL)}&_limit=1`)
    if (!sentinel.length) throw new Error(`${API_URL} has no "${SENTINEL}" contact: not an e2e database (see e2e-db.sh). Refusing to write.`)
    state.me = await api('GET', 'users/me')
  })

  test.afterAll(async () => {
    // last registered, first undone: a later change of the same setting is
    // undone before the setup's own restore
    for (const fn of cleanups.splice(0).reverse()) {
      await fn().catch(e => console.warn(`cleanup failed: ${e.message}`))
    }
    await page?.context().close()
  })

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && page) {
      await page.screenshot({ path: testInfo.outputPath('screen.png'), fullPage: true })
      await testInfo.attach('screen', { path: testInfo.outputPath('screen.png'), contentType: 'image/png' })
    }
    const thrown = errors.splice(0)
    for (const error of thrown) {
      const known = KNOWN_ERRORS.find(k => k.match.test(error))
      if (known) {
        testInfo.annotations.push({ type: 'known error', description: known.why })
        console.warn(`[${testInfo.title}] known error: ${known.why}`)
      }
    }
    expect(thrown.filter(e => !KNOWN_ERRORS.some(k => k.match.test(e))), 'uncaught errors in the page').toEqual([])
  })
}

// --- API -----------------------------------------------------------------------

// Calls the backend as the logged-in user (v3-style queries are accepted).
// Returns the unwrapped `data` of a { data, meta } envelope.
export async function api (method, route, body, { raw = false, token } = {}) {
  // access tokens are short-lived and the app refreshes them: use the current one
  if (!token) jwt = (await page.evaluate(() => localStorage.getItem('jwt'))) || jwt
  const res = await fetch(`${API_URL}/api/${route}`, {
    method,
    headers: { Authorization: `Bearer ${token || jwt}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  })
  const json = await res.json().catch(() => null)
  if (raw) return { status: res.status, body: json }
  if (!res.ok) throw new Error(`${method} ${route}: ${res.status} ${JSON.stringify(json)}`)
  return json && json.data !== undefined && !Array.isArray(json) && Object.keys(json).every(k => k === 'data' || k === 'meta') ? json.data : json
}

// --- screen ----------------------------------------------------------------------

export async function settle (ms = 500) {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.locator('.loading-overlay.is-active').first().waitFor({ state: 'hidden', timeout: 60_000 }).catch(() => {})
  await page.waitForTimeout(ms)
}

export async function visit (route) {
  // a different route first: the same view doesn't remount when only its params change
  await page.goto('#/novetats')
  await page.goto(`#${route}`)
  await settle(1500)
}

export const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
export const visible = (selector, options) => page.locator(selector, options).filter({ visible: true }).first()
// the Buefy field whose own label reads `label` (a regexp source; a trailing " *" is
// ignored). Grouped fields nest: only the label of the field itself counts.
export const field = (label, scope = page) => scope.locator('.field').filter({
  has: page.locator(':scope > .label, :scope > .field-label > .label', { hasText: new RegExp(`^\\s*${label}\\s*\\*?\\s*$`) })
}).filter({ visible: true }).first()
export const button = (text, scope = page) => scope.locator('button, a.button').filter({ hasText: new RegExp(`^\\s*${escapeRegExp(text)}\\s*$`) }).filter({ visible: true }).first()
// #/dedicacio opens on the calendar (issues/070): the list of activities per day
// is in the "Taula" (and "Tot") view
export async function hoursListView () {
  await page.locator('button[title="Vista taula"]').click()
  await page.waitForTimeout(300)
}
// a row of that list (the redesigned «Taula»: one tr.hours-entry per activity);
// a click on its project/description cell opens it in the «Hores» form (entryBox)
export const hoursEntry = description => page.locator('tr.hours-entry', { hasText: description }).first()
export const openHoursEntry = description => hoursEntry(description).locator('td').nth(1).click()
// a titled box: an old .card or a redesign box (.report-box, .a-box); the title matches case-insensitively
export const card = title => page.locator('.card, .report-box, .a-box')
  .filter({ has: page.locator('.card-header-title, .report-box-head h2, .box-head h2', { hasText: title }) }).first()
export const modal = title => page.locator('.modal.is-active').filter({ hasText: title }).last()
// The «Hores» form (Data, Hores, Entrada, Sortida…), the same on every view: a side
// panel next to the calendar on a wide screen, a dialog on a narrow one (issues/492).
// Its save button is «Desa» in the panel, «D'acord» in the dialog.
export const entryBox = () => page.locator('.dedication-panel, .modal.is-active')
  .filter({ has: page.locator('input[aria-label="Sortida"]') }).filter({ visible: true }).last()
export const saveEntry = box => box.locator('footer button[type="submit"]').filter({ visible: true }).first().click()

// accepts the Buefy confirm dialog that reads `text`
export async function confirmDialog (text) {
  const dialog = page.locator('.dialog.modal.is-active', { hasText: text }).last()
  await expect(dialog).toBeVisible()
  await dialog.locator('.modal-card-foot .button.is-primary, .modal-card-foot .button.is-danger').last().click()
  await expect(dialog).toBeHidden()
}

// Buefy snackbars: wait for the given text, then dismiss it so it can't cover anything
export async function expectSnackbar (text) {
  const snackbar = page.locator('.snackbar', { hasText: text }).first()
  await expect(snackbar).toBeVisible({ timeout: 20_000 })
  await snackbar.locator('.action button, .action').first().click().catch(() => {})
}

export async function selectByLabel (label, optionText, scope = page) {
  await field(label, scope).locator('select').first().selectOption({ label: optionText })
}

// types `text` and picks the dropdown item that reads exactly `option`
export async function pickAutocomplete (label, text, option = text, scope = page) {
  const input = field(label, scope).locator('input').first()
  await input.click()
  await input.fill('')
  await input.pressSequentially(text, { delay: 30 })
  await scope.locator('.autocomplete .dropdown-item', { hasText: new RegExp(`^\\s*${escapeRegExp(option)}\\s*$`) }).filter({ visible: true }).first().click()
  await page.waitForTimeout(500)
}

// an editable Buefy datepicker: Tab parses the text and closes the calendar
// (Escape would close an enclosing modal)
export async function typeDate (input, text) {
  const calendar = page.locator('.datepicker .dropdown-menu').filter({ visible: true })
  await input.click()
  // Buefy opens the calendar in a setTimeout after the click: wait for it. On a
  // slow machine it opened after the Tab, and stayed open over the next fields
  // (the «Proveïdora» of a received invoice: nightly failures since 2026-11-04)
  await expect(calendar.first()).toBeVisible()
  await input.fill(text)
  await input.press('Tab')
  // If it is still open, a click outside closes it; not Escape, which also closes
  // an enclosing modal (the «Jornada» one of Persones). The modal's head or the
  // page title.
  if (await calendar.count()) {
    const head = page.locator('.modal.is-active .modal-card-head').filter({ visible: true })
    await ((await head.count()) ? head.last() : page.locator('.is-title-bar .title-text').first()).click()
  }
  await expect(calendar).toHaveCount(0)
}

// "1.234,50 €" / "4.75 h" → number
export const parseNumber = text => {
  const t = String(text).replace(/[^\d,.-]/g, '')
  return Number(/,\d+$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t)
}

export const today = () => new Date().toLocaleDateString('ca-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'numeric', year: 'numeric' })
export const isoToday = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' })

// --- projects ----------------------------------------------------------------------

// the phase whose name input holds `name`
export async function phaseNamed (scope, name) {
  const phases = scope.locator('.phase-container')
  for (let i = 0; i < await phases.count(); i++) {
    if (await phases.nth(i).locator('.phase-detail-input input').inputValue() === name) return phases.nth(i)
  }
  throw new Error(`no phase named "${name}"`)
}

export async function addPhase (scope, name) {
  const input = field('Nova Fase', scope).locator('input')
  await input.fill(name)
  await input.press('Enter')
  return phaseNamed(scope, name)
}

// fills the last income (or expense) line of a phase, adding the first one if there is none
export async function addLine (phase, kind, { concept, quantity, price }) {
  const placeholder = kind === 'income' ? 'Nom de la subfase...' : 'Nom de la despesa...'
  const lines = phase.locator(`input[placeholder="${placeholder}"]`)
  if (await lines.count() === 0) {
    // the empty incomes table comes first, then the expenses one
    await phase.locator('.add-subphase button').nth(kind === 'income' ? 0 : -1).click()
  }
  const row = lines.last().locator('xpath=ancestor::tr[1]')
  await lines.last().fill(concept)
  await row.locator('input[name="Unitats"]').fill(String(quantity))
  await row.locator('input[name="PreuUnitari"]').fill(String(price))
  await row.locator('input[name="PreuUnitari"]').press('Tab')
}

// Creates a project through the wizard, with one phase and the given lines, and
// closes its budget. Returns its id. The steps are checked in core.spec.mjs; other
// specs use this to get a project of their own.
export async function createProject (name, { incomes = [], expenses = [] } = {}) {
  await visit('/projecte/0')
  await field('Codi').locator('input').fill(name)
  await selectByLabel('Estat', 'Actiu')
  await field('Àmbit').locator('select').selectOption({ index: 0 })
  // «Coordina» starts with the user; on a tenant copy she may not coordinate
  const coordinates = field('Coordina').locator('select')
  if (!(await coordinates.inputValue())) await coordinates.selectOption({ index: 0 })
  await button('Continuar').click()
  await expect(page).toHaveURL(/\/projecte\/[1-9]\d*/, { timeout: 20_000 })
  await expectSnackbar('Guardat')
  const id = Number(page.url().match(/\/projecte\/(\d+)/)[1])
  await settle()
  const original = card('Fases i pressupost original')
  const phase = await addPhase(original, `${name} fase`)
  for (const line of incomes) await addLine(phase, 'income', line)
  for (const line of expenses) await addLine(phase, 'expense', line)
  // the wizard's Continuar is in the sticky bar at the bottom, not in the card
  await visible('button', { hasText: /^\s*Continuar\s*$/ }).click()
  await expectSnackbar('Guardat')
  await settle()
  await expect(page.locator('.gantt_container').first()).toBeVisible({ timeout: 20_000 })
  await visible('button', { hasText: /^\s*Continuar\s*$/ }).click()
  await settle()
  await button('Tancar pressupost').click()
  await settle(1500)
  return id
}

// an executed value of the project's summary ("Resum" tab: the table under the
// figure cards), as a number. Rows: 'Hores', 'Cost de les hores', 'Ingressos'...
export async function summaryValue (row) {
  const cells = page.locator('.project-summary-cards .summary-table tr')
    .filter({ has: page.locator('th', { hasText: new RegExp(`^\\s*${escapeRegExp(row)}\\s*$`) }) })
    .first().locator('td')
  // columns: Original, Previst, Executat
  const text = await cells.nth(2).innerText()
  return parseNumber(text.match(/[-−]?\d[\d.,]*/)?.[0]?.replace('−', '-') ?? '')
}

export const executedHours = () => summaryValue('Hores')

// Shows the month of `isoDate` in the #/dedicacio calendar (the filters follow it)
export async function calendarMonth (isoDate) {
  const now = new Date()
  const [y, m] = isoDate.split('-').map(Number)
  const steps = (y - now.getFullYear()) * 12 + (m - 1 - now.getMonth())
  for (let i = 0; i < Math.abs(steps); i++) {
    await page.locator(steps > 0 ? '.vc-arrow.vc-next' : '.vc-arrow.vc-prev').first().click()
    await settle(300)
  }
  await expect(page.locator(`.vc-day.id-${isoDate}`).first()).toBeVisible()
}

// Adds an activity in #/dedicacio: on the calendar day `day` (ISO, its month must be
// shown, see calendarMonth), or for today with "Afegir dedicació"
export async function addActivity ({ project, hours, description, day }) {
  if (day) await page.locator(`.vc-day.id-${day} .day-label`).first().click()
  else await visible('button[title="Afegir dedicació"], a[title="Afegir dedicació"]').click()
  const box = entryBox()
  await expect(box).toBeVisible()
  await field('Hores', box).locator('input').fill(String(hours))
  const input = field('Projecte', box).locator('input')
  await input.click()
  await input.pressSequentially(project, { delay: 20 })
  // exact name: specs running in parallel share the run stamp, so one spec's project
  // name can be the start of another's ("E2E <stamp>" / "E2E <stamp> hores A")
  await box.locator('.autocomplete .dropdown-item', { hasText: new RegExp(`^\\s*${escapeRegExp(project)}\\s*$`) }).first().click()
  await field('Descripció', box).locator('input').fill(description)
  await saveEntry(box)
  await expectSnackbar('Guardat')
  await expect(box).toBeHidden()
  await settle()
}

// --- Persones (work periods) --------------------------------------------------------

// the user's work periods ("Jornades") that start on `from` (ISO)
export async function periodsFrom (userId, from) {
  const periods = await api('GET', `daily-dedications?_where[users_permissions_user]=${userId}&_limit=-1`)
  return periods.filter(p => p.from === from)
}

// Opens the "Jornada" modal of a new period for `username` in #/jornada
export async function openNewPeriod (username) {
  await visit('/jornada')
  await page.locator('.gantt_grid_data .gantt_row', { hasText: username }).first().click()
  const box = modal('Jornada')
  await expect(box).toBeVisible()
  return box
}

// Opens the "Jornada" modal of an existing period from its bar in #/jornada.
// The chart shows one year: switch to the period's year first.
export async function openPeriod (period) {
  await visit('/jornada')
  await page.getByRole('group', { name: 'Any' }).getByRole('button', { name: period.from.slice(0, 4), exact: true }).click()
  await page.locator(`.dedication-bar[data-dedication-id="${period.id}"]`).click()
  const box = modal('Jornada')
  await expect(box).toBeVisible()
  return box
}

// Fills the "Jornada" modal. Dates are d/m/yyyy.
export async function fillPeriod (box, { fromText, toText, hours, salary, general = true, pctQuota }) {
  // the modal clears its "changed" flag 100 ms after opening: an edit before that is
  // dropped and D'acord just closes it (ModalBoxWorkingDay.show)
  await page.waitForTimeout(300)
  const dates = field('Període', box).locator('input')
  if (fromText) await typeDate(dates.nth(0), fromText)
  if (toText) await typeDate(dates.nth(1), toText)
  if (hours !== undefined) await field('Hores', box).locator('input').fill(String(hours))
  if (salary !== undefined) await field('Salari base \\(€\\)', box).locator('input').fill(String(salary))
  if (general) await box.getByText('Règim General').click()
  if (pctQuota !== undefined) await box.locator('input[placeholder="Quota %"]').fill(String(pctQuota))
  await page.waitForTimeout(300)
}

// "Cost/hora" as the modal computes it ("Cost/hora (€)" before issues/133)
export async function modalCostByHour (box) {
  return parseNumber(await field('Cost/hora( \\(€\\))?', box).locator('.readonly-fake').innerText())
}

// --- documents ---------------------------------------------------------------------

// A contact of a spec's own for documents (they need a NIF, and the anonymized
// copies have many contacts with the same name)
export async function contactWithNif (suffix = 'contacte') {
  const key = `contact:${suffix}`
  if (!state[key]) {
    state[key] = await api('POST', 'contacts', { data: { name: `${NAME} ${suffix}`, nif: `E2E${STAMP}${suffix.length}` } })
  }
  return state[key]
}

// the row of the project budget line (in the document's project detail) whose concept is `concept`
export async function budgetLine (concept) {
  const inputs = page.locator('.project-form input[name="SubFase"]')
  await expect(inputs.first()).toBeVisible({ timeout: 20_000 })
  for (let i = 0; i < await inputs.count(); i++) {
    if (await inputs.nth(i).inputValue() === concept) return inputs.nth(i).locator('xpath=ancestor::tr[1]')
  }
  throw new Error(`no budget line "${concept}" in the project detail`)
}

// marks the budget line as invoiced ("Fact.") and assigns it to this document ("Assignar" → "Assignat")
export async function assignBudgetLine (concept) {
  const row = await budgetLine(concept)
  await row.locator('.checkbox, .b-checkbox').last().click()
  await row.locator('.invoice-tag', { hasText: 'Assignar' }).click()
  await expect(row.locator('.invoice-tag', { hasText: 'Assignat' })).toBeVisible()
}

// the first document line: concept, quantity, price, discount %, VAT %, IRPF %
export async function fillLine ({ concept, quantity, price, discount = 0, vat, irpf = 0 }) {
  const lines = card('Línies')
  const values = { SubFase: concept, Unitats: quantity, base: price, discount, vat, irpf }
  for (const [name, value] of Object.entries(values)) await lines.locator(`input[name="${name}"]`).first().fill(String(value))
  await lines.locator('input[name="irpf"]').first().press('Tab')
  await page.waitForTimeout(800) // the line totals are debounced
}

// A new emitted invoice (a draft) for `projectName`, assigned to its budget line
// `budgetConcept`. Returns its id.
export async function createEmittedInvoice ({ contact, projectName, budgetConcept, line }) {
  await visit('/document/0/emitted-invoices')
  await pickAutocomplete('Clienta', contact.name)
  await pickAutocomplete('Projectes', projectName)
  await fillLine(line)
  await assignBudgetLine(budgetConcept)
  await button('Guardar').click()
  await button("D'acord", modal('Esborranys de factures')).click()
  await expect(page).toHaveURL(/\/document\/[1-9]\d*\/emitted-invoices/, { timeout: 20_000 })
  await expectSnackbar('Guardat')
  await settle()
  return Number(page.url().match(/\/document\/(\d+)\//)[1])
}

// A new received invoice for `projectName`, dated `date` (d/m/yyyy, default today),
// assigned to its budget line `budgetConcept`. Returns its id.
export async function createReceivedInvoice ({ contact, projectName, budgetConcept, line, number, date = today() }) {
  await visit('/document/0/received-invoices')
  // received invoices have no default date
  await typeDate(field('Emissió').locator('input'), date)
  await pickAutocomplete('Proveïdora', contact.name)
  if (number) await field('Número factura proveïdora').locator('input').fill(number)
  await pickAutocomplete('Projectes', projectName)
  await fillLine(line)
  await assignBudgetLine(budgetConcept)
  await button('Guardar').click()
  // dated in a closed period: «Vols guardar igualment?»
  const outOfPeriod = page.locator('.modal.is-active').filter({ hasText: "fora del període d'edició" })
  if (await outOfPeriod.waitFor({ timeout: 2_000 }).then(() => true, () => false)) await button("D'acord", outOfPeriod).click()
  await expect(page).toHaveURL(/\/document\/[1-9]\d*\/received-invoices/, { timeout: 20_000 })
  await expectSnackbar('Guardat')
  await settle()
  return Number(page.url().match(/\/document\/(\d+)\//)[1])
}

// The treasury forecast rows of a document (#/tresoreria reads the same endpoint)
export async function treasuryRows (to, years = [new Date().getFullYear()]) {
  const states = (await api('GET', 'project-states?_limit=-1')).map(s => s.id).join(',')
  const rows = []
  for (const year of years) {
    const forecast = await api('GET', `treasuries/forecast?_limit=-1&project_states=${states}&year=${year}&periodification=null`)
    rows.push(...forecast.treasury.filter(r => r.to === to))
  }
  return rows
}
