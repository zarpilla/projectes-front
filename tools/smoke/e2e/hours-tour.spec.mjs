// The guided tour of Hores (issues/508): a person who has never seen it gets
// it the first time they open Hores; «Salta l'ajuda» ends it, saved on their
// user, so it doesn't come back, not even in another browser.
//
// The other specs never see it (helpers.mjs answers users/me/tours with it
// seen); this one opens a session that asks the API, as a user of its own
// ("e2e-guia-<stamp>", hours permission only, created through the API).

import { test, expect } from '@playwright/test'
import { useE2E, state, api, STAMP, openSession, settle } from './helpers.mjs'

useE2E()

const USER = { username: `e2e-guia-${STAMP}`, email: `e2e-guia-${STAMP}@exemple.coop`, password: 'Tramuntana-Groga-47!' }
const idOf = relation => relation?.id ?? relation

test('the first time in Hores the tour shows the views; skipped, it never comes back', async ({ browser }) => {
  state.user = await api('POST', 'users', {
    ...USER, confirmed: true, blocked: false, role: idOf(state.me.role) || 1, permissions: [{ permission: 'hours' }]
  })
  const other = await openSession(browser, USER.email, USER.password, { tours: true })
  try {
    await other.goto('#/hores/setmana')
    const bubble = other.locator('.tour-bubble')
    await expect(bubble).toContainText('Hores, ara tot en un sol lloc')
    await expect(bubble).toContainText(/^1 de \d+/)

    // the four views are lit
    await bubble.getByRole('button', { name: 'Següent' }).click()
    await expect(bubble).toContainText('Les quatre vistes')
    await expect(other.locator('.tour-spot')).toBeVisible()
    const spot = await other.locator('.tour-spot').boundingBox()
    const views = await other.locator('.hours-views').boundingBox()
    expect(spot.x).toBeLessThanOrEqual(views.x)
    expect(spot.x + spot.width).toBeGreaterThanOrEqual(views.x + views.width)

    // Mes, on its own page
    await bubble.getByRole('button', { name: 'Següent' }).click()
    await expect(bubble).toContainText('El calendari de sempre')
    await expect(other).toHaveURL(/\/dedicacio(\?|$)/)

    // skipped: back on the view it started from, and nothing covers it
    await bubble.getByRole('button', { name: "Salta l'ajuda" }).click()
    await expect(other.locator('.tour')).toHaveCount(0)
    await expect(other).toHaveURL(/\/hores\/setmana(\?|$)/)
    await other.locator('.hours-views').getByText('Dia', { exact: true }).click()
    await expect(other).toHaveURL(/\/hores\/dia(\?|$)/)

    // saved on the user: a browser that forgot it doesn't show it again
    await other.evaluate(id => localStorage.removeItem(`tours:${id}`), state.user.id)
    await other.reload()
    await expect(other.locator('.hours-views')).toBeVisible()
    await settle(1500)
    await expect(other.locator('.tour')).toHaveCount(0)
  } finally {
    await other.context().close()
  }
})
