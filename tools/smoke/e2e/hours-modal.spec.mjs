// The «Hores» form of #/dedicacio, opened and closed the ways people do it.
// On a wide screen it is a side panel next to the calendar, the same panel the
// week / day grid uses (issues/492); on a narrow one it stays the dialog, which
// after the Vue 3 migration could not be reopened once closed by clicking
// outside or with Escape (issues/047). The project of saved hours can be
// changed now (issues/492). «Fitxa l'entrada» replaces the old «Comptador»: the
// open slot of the workday register is the counter, and a project chosen for
// it makes its time hours dedicated to that project.
import { test, expect } from '@playwright/test'
import {
  useE2E, page, state, NAME, api, visible, settle, visit, field, button,
  expectSnackbar, addActivity, createProject, onCleanup, hoursListView, hoursEntry, openHoursEntry,
  entryBox, saveEntry
} from './helpers.mjs'

useE2E()

// not a prefix of another spec's project: the autocomplete matches by substring
const PROJECT = `${NAME} entrada hores`
const OTHER = `${NAME} entrada altre`

const dialog = () => page.locator('.modal.is-active').filter({ has: page.locator('input[aria-label="Sortida"]') }).last()
const closers = {
  'clicking outside': () => dialog().locator('.modal-background').click({ position: { x: 5, y: 5 } }),
  'pressing Escape': () => page.keyboard.press('Escape')
}
const myActivities = (project = state.projectId) => api('GET', `activities?_where[project]=${project}&_limit=-1`)
const TODAY = (d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)(new Date()) // local date, not UTC
const myLogsToday = () => api('GET', `workday-logs?_where[date_gte]=${TODAY}&[date_lte]=${TODAY}&[users_permissions_user.id]=${state.me.id}&_limit=-1`)
const entry = hoursEntry
const WIDE = { width: 1440, height: 900 }
const NARROW = { width: 900, height: 900 }

async function closeDialog (how) {
  await expect(dialog()).toBeVisible()
  await closers[how]()
  await expect(dialog()).toBeHidden()
  await settle(300)
}

async function pickProject (box, name) {
  const input = field('Projecte', box).locator('input')
  await input.click()
  await input.fill('')
  await input.pressSequentially(name, { delay: 20 })
  await box.locator('.autocomplete .dropdown-item', { hasText: name }).first().click()
}

test('setup: two projects to dedicate hours to, nothing clocked today', async () => {
  state.projectId = await createProject(PROJECT)
  state.otherId = await createProject(OTHER)
  const clean = async () => {
    for (const l of await myLogsToday()) {
      if (l.activity && l.activity.id) await api('DELETE', `activities/${l.activity.id}`).catch(() => {})
      await api('DELETE', `workday-logs/${l.id}`).catch(() => {})
    }
  }
  // a slot left open by an earlier run would show «Fitxa la sortida»
  await clean()
  onCleanup(clean)
})

test('wide screen: «Afegir dedicació» opens the side panel, closed and opened again', async () => {
  test.skip(!state.projectId, 'needs the project from setup')
  await page.setViewportSize(WIDE)
  await visit('/dedicacio')
  await visible('button[title="Afegir dedicació"]').click()
  const panel = page.locator('.dedication-panel')
  await expect(panel).toBeVisible()
  await expect(page.locator('.modal.is-active')).toHaveCount(0)
  await panel.getByRole('button', { name: 'Tanca' }).click()
  await expect(panel).toBeHidden()

  const description = `${NAME} panell`
  await addActivity({ project: PROJECT, hours: '1,5', description })
  await hoursListView()
  await expect(entry(description)).toBeVisible()
  expect((await myActivities()).filter(a => a.description === description).map(a => Number(a.hours))).toEqual([1.5])
})

test('wide screen: saved hours open in the panel, and their project can be changed', async () => {
  test.skip(!state.otherId, 'needs the projects from setup')
  const description = `${NAME} panell`
  await page.setViewportSize(WIDE)
  await visit('/dedicacio')
  await hoursListView()
  await openHoursEntry(description)
  const box = entryBox()
  await expect(box).toBeVisible()
  await expect(field('Hores', box).locator('input')).toHaveValue('1,5')  // Catalan decimals since issues/181
  await expect(field('Tipus dedicació', box)).toBeVisible()
  await pickProject(box, OTHER)
  await field('Hores', box).locator('input').fill('2,25')
  await saveEntry(box)
  await expectSnackbar('Guardat')
  await settle()

  expect((await myActivities()).filter(a => a.description === description)).toEqual([])
  const [moved] = (await myActivities(state.otherId)).filter(a => a.description === description)
  expect(Number(moved?.hours)).toBe(2.25)
})

// 2026-12-16: one «Hores» form on every view: hours without a time have
// Entrada and Sortida empty; an entry typed gives them their slot in the
// workday register, the times cleared take it out again (issues/492)
test('wide screen: an entry typed on hours «Sense hora» gives them their slot; cleared, it goes', async () => {
  test.skip(!state.projectId, 'needs the project from setup')
  const description = `${NAME} amb hora`
  await page.setViewportSize(WIDE)
  await visit('/dedicacio')
  await addActivity({ project: PROJECT, hours: '1,5', description })
  const [hours] = (await myActivities()).filter(a => a.description === description)
  expect(hours, 'the hours, saved without a time').toBeTruthy()
  const slotOf = async () => (await api('GET', `workday-logs?_where[activity.id]=${hours.id}&_limit=-1`))
    .filter(l => l.activity && l.activity.id === hours.id)
  expect(await slotOf()).toEqual([])

  await hoursListView()
  await openHoursEntry(description)
  let box = entryBox()
  await expect(box.locator('input[aria-label="Entrada"]')).toHaveValue('')
  await expect(box.locator('input[aria-label="Sortida"]')).toHaveValue('')
  await box.locator('input[aria-label="Entrada"]').fill('09:00')
  await expect(box).toContainText("Sortida a les 10:30: l'entrada més les hores.")
  await saveEntry(box)
  await expectSnackbar('Guardat')
  await settle()
  const [slot] = await slotOf()
  expect(slot, 'a slot linked to the hours').toBeTruthy()
  expect([slot.date, slot.hour_in.slice(0, 5), slot.hour_out.slice(0, 5)]).toEqual([hours.date, '09:00', '10:30'])

  // opened again: its times, and the hours are theirs
  await hoursListView()
  await openHoursEntry(description)
  box = entryBox()
  await expect(box.locator('input[aria-label="Entrada"]')).toHaveValue('09:00')
  await expect(box.locator('input[aria-label="Sortida"]')).toHaveValue('10:30')
  await expect(field('Hores', box).locator('input')).toBeDisabled()

  // the times cleared: «Sense hora» again, the hours kept
  await box.locator('input[aria-label="Entrada"]').fill('')
  await box.locator('input[aria-label="Sortida"]').fill('')
  await expect(box).toContainText('queden «Sense hora»')
  await saveEntry(box)
  await expectSnackbar('Guardat')
  await settle()
  expect(await slotOf()).toEqual([])
  const [kept] = (await myActivities()).filter(a => a.description === description)
  expect(Number(kept?.hours)).toBe(1.5)
})

for (const how of Object.keys(closers)) {
  test(`narrow screen: the dialog opens again after ${how}`, async () => {
    test.skip(!state.projectId, 'needs the project from setup')
    await page.setViewportSize(NARROW)
    try {
      await visit('/dedicacio')
      await visible('button[title="Afegir dedicació"]').click()
      await closeDialog(how)

      const description = `${NAME} finestra ${how}`
      await addActivity({ project: PROJECT, hours: '1,5', description })
      await hoursListView()
      await expect(entry(description)).toBeVisible()

      // an existing entry, closed and opened again, then edited
      await openHoursEntry(description)
      await closeDialog(how)
      await openHoursEntry(description)
      await expect(dialog()).toBeVisible()
      await field('Hores', dialog()).locator('input').fill('2,25')
      await button("D'acord", dialog()).click()
      await expectSnackbar('Guardat')
      await expect(dialog()).toBeHidden()
      const [edited] = (await myActivities()).filter(a => a.description === description)
      expect(Number(edited?.hours)).toBe(2.25)
    } finally {
      await page.setViewportSize(WIDE)
    }
  })
}

test('«Fitxa l\'entrada»: a slot opens now, a project is chosen while it runs, «Fitxa la sortida» makes it hours', async () => {
  test.skip(!state.projectId, 'needs the project from setup')
  const description = `${NAME} rellotge`
  await page.setViewportSize(WIDE)
  await visit('/dedicacio')
  const clock = page.locator('.hours-clock')
  await clock.getByRole('button', { name: "Fitxa l'entrada" }).click()
  await expect(clock.getByRole('button', { name: 'Fitxa la sortida' })).toBeVisible()
  const [open] = (await myLogsToday()).filter(l => l.hour_in && !l.hour_out)
  expect(open, 'an open slot of today').toBeTruthy()

  // the project and description, chosen while it runs
  await clock.locator('.hc-running').click()
  const form = page.locator('.hc-clock-form')
  await expect(form).toBeVisible()
  const input = form.locator('input').first()
  await input.pressSequentially(PROJECT, { delay: 20 })
  await page.locator('.dropdown-item', { hasText: PROJECT }).filter({ visible: true }).first().click()
  await form.locator('input').nth(1).fill(description)
  await form.getByRole('button', { name: 'Desa' }).click()
  await expect(clock).toContainText(PROJECT)

  // the same button on the other views
  await visit('/registre-jornades')
  await expect(page.locator('.hours-clock').getByRole('button', { name: 'Fitxa la sortida' })).toBeVisible()
  await page.locator('.hours-clock').getByRole('button', { name: 'Fitxa la sortida' }).click()
  await expect(page.locator('.hours-clock').getByRole('button', { name: "Fitxa l'entrada" })).toBeVisible()

  const [closed] = (await myLogsToday()).filter(l => l.id === open.id)
  expect(closed.hour_out, 'the slot has its exit').toBeTruthy()
  expect(closed.activity && closed.activity.id, 'the slot is linked to its hours').toBeTruthy()
  const [hours] = (await myActivities()).filter(a => a.description === description)
  expect(hours, 'the hours of the slot, on its project').toBeTruthy()
  expect(hours.date).toBe(TODAY)
})
