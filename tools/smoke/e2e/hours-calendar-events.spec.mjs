// The person's calendar events beside the hours (issues/500), as Toggl Track
// does: with «Calendari» on, Setmana shows them in a lane at the right of each
// day; a click shows the event and «Afegeix registre», which makes the hours
// and their slot at the event's time, with the project its title names, or a
// slot without a project linked to the event. Events with hours leave the lane.
// The calendar is an iCal this spec serves itself on 127.0.0.1: the backend
// needs OUTBOUND_ALLOW_PRIVATE=true to read it (.github/workflows/e2e.yml).
import http from 'node:http'
import { test, expect } from '@playwright/test'
import { useE2E, page, state, STAMP, api, settle, visit, button, createProject, onCleanup, pickAutocomplete } from './helpers.mjs'

useE2E()

// one word: an event's title names its project by its first word
const PROJECT = `E2Ecal${STAMP}`
const DAY = '2025-10-14'
const events = [
  { uid: `e2e-${STAMP}-web@exemple.coop`, summary: `${PROJECT} reunió de seguiment`, start: '100000', end: '113000' },
  { uid: `e2e-${STAMP}-lunch@exemple.coop`, summary: 'Dinar de feina', start: '140000', end: '150000' }
]
const ics = () => [
  'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//e2e//ca',
  ...events.flatMap(e => [
    'BEGIN:VEVENT', `UID:${e.uid}`, `DTSTAMP:20251001T000000Z`,
    `DTSTART;TZID=Europe/Madrid:${DAY.replace(/-/g, '')}T${e.start}`,
    `DTEND;TZID=Europe/Madrid:${DAY.replace(/-/g, '')}T${e.end}`,
    `SUMMARY:${e.summary}`, 'LOCATION:Sala gran', 'END:VEVENT'
  ]),
  'END:VCALENDAR', ''
].join('\r\n')

const lane = () => page.locator('.hc-event')
const eventPanel = () => page.locator('[aria-label="Esdeveniment del calendari"]')
const logsOfDay = () => api('GET', `workday-logs?_where[date_gte]=${DAY}&[date_lte]=${DAY}&[users_permissions_user.id]=${state.me.id}&_limit=-1`)

async function cleanDay () {
  for (const l of await logsOfDay()) {
    if (l.activity && l.activity.id) await api('DELETE', `activities/${l.activity.id}`).catch(() => {})
    await api('DELETE', `workday-logs/${l.id}`).catch(() => {})
  }
}

test('setup: a project, a calendar with two events, nothing on that day', async () => {
  state.projectId = await createProject(PROJECT)
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/calendar' })
    res.end(ics())
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const before = state.me.ical || null
  await api('PUT', `users/${state.me.id}`, { ical: `http://127.0.0.1:${server.address().port}/calendari.ics` })
  await cleanDay()
  onCleanup(async () => {
    await cleanDay()
    await api('PUT', `users/${state.me.id}`, { ical: before }).catch(() => {})
    server.close()
  })
  // the backend can read it (OUTBOUND_ALLOW_PRIVATE)
  const read = await api('GET', `activities/import-calendar/${state.me.id}?from=${DAY}&to=2025-10-15&fresh=1`)
  expect(read.ical.map(e => e.summary).sort()).toEqual(['Dinar de feina', `${PROJECT} reunió de seguiment`])
})

test('«Calendari» shows the events beside the hours; «Afegeix registre» makes the hours with the project the title names', async () => {
  test.skip(!state.projectId, 'needs the setup')
  await page.evaluate(() => localStorage.setItem('hours-calendar-events', '0'))
  await visit(`/hores/setmana?data=${DAY}`)
  await expect(lane()).toHaveCount(0)
  await page.locator('.events-toggle .switch').click()
  await expect(lane()).toHaveCount(2)
  await expect(lane().first()).toContainText(`${PROJECT} reunió de seguiment`)
  await expect(lane().first()).toContainText('10:00 – 11:30')

  await lane().first().click()
  await expect(eventPanel()).toBeVisible()
  await expect(eventPanel()).toContainText('Sala gran')
  await expect(eventPanel().locator('input').first()).toHaveValue(PROJECT)
  await button('Afegeix registre', eventPanel()).click()
  await settle()
  await expect(eventPanel()).toHaveCount(0)
  await expect(lane()).toHaveCount(1)
  const block = page.locator('.hc-block', { hasText: PROJECT })
  await expect(block).toContainText('10:00 – 11:30')

  const logs = await logsOfDay()
  const made = logs.find(l => l.activity && l.activity.id)
  expect([made.hour_in.slice(0, 5), made.hour_out.slice(0, 5)]).toEqual(['10:00', '11:30'])
  const [activity] = await api('GET', `activities?_where[project]=${state.projectId}&_limit=-1`)
  expect(Number(activity.hours)).toBe(1.5)
  expect(activity.uid_ical).toBe(events[0].uid)
})

test('an event that names no project: «Afegeix registre» waits for one; chosen, the hours go to it', async () => {
  test.skip(!state.projectId, 'needs the setup')
  await visit(`/hores/setmana?data=${DAY}`)
  await expect(lane()).toHaveCount(1)
  await lane().first().click()
  await expect(eventPanel().locator('input').first()).toHaveValue('')
  await expect(button('Afegeix registre', eventPanel())).toBeDisabled()
  await expect(eventPanel()).toContainText('Tria el projecte per afegir el registre')

  await pickAutocomplete('Projecte', PROJECT, PROJECT, eventPanel())
  await button('Afegeix registre', eventPanel()).click()
  await settle()
  await expect(lane()).toHaveCount(0)
  const slot = (await logsOfDay()).find(l => l.hour_in.startsWith('14:00'))
  expect([slot.hour_in.slice(0, 5), slot.hour_out.slice(0, 5)]).toEqual(['14:00', '15:00'])
  expect(slot.activity).toBeTruthy()

  // read again, it is still not offered
  await visit(`/hores/setmana?data=${DAY}`)
  await expect(lane()).toHaveCount(0)
})
