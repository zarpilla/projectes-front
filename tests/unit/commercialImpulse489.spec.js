// issues/489 (Joel, la Diligència): «Punts d'entrega» gets two tabs, «Els teus
// punts» (a member) or «Tots els punts» (the office), and «Impuls
// comercialització»: the points visited in the last weeks, compact or full,
// exported with every field; the office gives each member access and filters;
// a member without access sees the blocking message.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import Buefy from 'buefy'

const get = vi.fn()
const put = vi.fn()
vi.mock('@/service/index', () => ({ default: () => ({ get, put }) }))

import CommercialImpulsePoints from '@/components/CommercialImpulsePoints.vue'
import CommercialImpulseMembers from '@/components/CommercialImpulseMembers.vue'
import { EXPORT_FIELDS, openingHours, filtersSummary, searchPoints, decoratePoints } from '@/domain/commercialImpulse.js'
import { routePermissions } from '@/domain/routeAccess.js'
import { adminTableGroupsFor } from '@/service/adminTables.js'
import { entityPath } from '@/router/paths.js'

const point = (id, extra = {}) => ({
  id, name: `Punt ${id}`, legal_name: `Punt ${id} SL`, city: 'Girona', postcode: '17001', comarca: 'Gironès', comarca_code: '20',
  tariff_zone: 'Girona', sector: 'Restauració', sector_id: 2, address: 'C/ Major 1',
  time_slot_1_ini: 9.25, time_slot_1_end: 13, time_slot_2_ini: 16, time_slot_2_end: 19.5,
  main_weekday: 2, main_day: 'Dimarts', weekdays: [2, 4], other_days: 'Dijous',
  visits: 10, weeks_visited: 10, weeks_pct: 76.9, recurrence: 'weekly', recurrence_name: 'Setmanal',
  members_count: 2, members: ['Llavora', 'DeBosc'], members_names: 'DeBosc, Llavora', ...extra
})

const stubs = { 'b-icon': true, 'download-excel': { props: ['data', 'fields', 'name'], template: '<div class="dl"><slot /></div>' } }

describe('the domain (issues/489)', () => {
  it('opening hours from the two slots', () => {
    expect(openingHours(point(1))).toBe('9:15–13:00, 16:00–19:30')
    expect(openingHours(point(1, { time_slot_2_ini: null, time_slot_2_end: null }))).toBe('9:15–13:00')
    expect(openingHours({})).toBe('')
  })

  it('the file has every field of the full view, the members\' names included', () => {
    const fields = Object.values(EXPORT_FIELDS)
    for (const f of ['main_day', 'other_days', 'id', 'name', 'city', 'postcode', 'comarca', 'tariff_zone', 'recurrence_name', 'sector', 'address', 'opening_hours', 'members_count', 'members_names']) {
      expect(fields).toContain(f)
    }
  })

  it('search by name, town, comarca, sector or member', () => {
    const rows = [point(1), point(2, { name: 'Fonda', city: 'Mataró', comarca: 'Maresme', members_names: 'DeBosc' })]
    expect(searchPoints(rows, 'maresme').map(p => p.id)).toEqual([2])
    expect(searchPoints(rows, 'llavora').map(p => p.id)).toEqual([1])
    expect(searchPoints(rows, '')).toHaveLength(2)
  })

  it('a member\'s filters in a line', () => {
    const sectors = [{ id: 2, name: 'Restauració' }]
    const comarques = [{ code: '21', name: 'Maresme' }, { code: '34', name: 'Selva' }]
    expect(filtersSummary({ weekdays: [2, 3], sectors: [2], recurrences: ['weekly'], comarques: ['21', '34'] }, { sectors, comarques }))
      .toBe('Dt, Dc · Restauració · Setmanal · Maresme, Selva')
    expect(filtersSummary({ weekdays: [], sectors: [], recurrences: [], comarques: [] })).toBe('Sense filtres')
  })
})

describe('CommercialImpulsePoints (issues/489)', () => {
  beforeEach(() => { get.mockReset(); put.mockReset() })

  it('a member without access: the blocking message, no list', async () => {
    get.mockRejectedValue({ response: { status: 403, data: { error: { message: 'Parla amb la coordinació de la Diligència per activar aquesta funcionalitat' } } } })
    const w = mount(CommercialImpulsePoints, { global: { plugins: [Buefy], stubs } })
    await flushPromises()
    expect(w.find('[data-test=impulse-blocked]').text()).toContain('Parla amb la coordinació de la Diligència per activar aquesta funcionalitat')
    expect(w.find('table').exists()).toBe(false)
  })

  it('compact view: day, name, town, recurrence, sector and members (names on hover); full view adds the rest; the ID is no link', async () => {
    get.mockResolvedValue({ data: { weeks: 13, points: [point(7)] } })
    const w = mount(CommercialImpulsePoints, { global: { plugins: [Buefy], stubs } })
    await flushPromises()
    const heads = () => w.findAll('thead th').map(th => th.text()).filter(Boolean)
    expect(heads()).toEqual(['Dia', 'Establiment', 'Població', 'Recurrència', 'Sector', 'Sòcies'])
    expect(w.find('[data-test=impulse-members]').attributes('title')).toBe('DeBosc, Llavora')
    expect(w.text()).toContain('13 setmanes')
    await w.find('[data-test=impulse-full]').trigger('click')
    await flushPromises()
    expect(heads()).toEqual(['Dia', 'ID', 'Establiment', 'Població', 'Comarca', 'Zona', 'Recurrència', 'Sector', 'Adreça', 'Horaris', 'Sòcies'])
    expect(w.text()).toContain('També Dijous')
    expect(w.text()).toContain('9:15–13:00, 16:00–19:30')
    expect(w.find('tbody a').exists()).toBe(false)
    expect(get).toHaveBeenCalledWith('commercial-impulse/points')
  })

  it('the day of the point\'s main route says so on hover (Joel, 2026-12-16)', async () => {
    get.mockResolvedValue({ data: { weeks: 13, points: [point(7, { main_from_route: true }), point(8)] } })
    const w = mount(CommercialImpulsePoints, { global: { plugins: [Buefy], stubs } })
    await flushPromises()
    const days = w.findAll('[data-test=impulse-main-day]')
    expect(days.map(d => d.attributes('title'))).toEqual(['Dia de la ruta principal del punt', undefined])
  })

  it('the export gets the shown rows with the opening hours and every field', async () => {
    get.mockResolvedValue({ data: { weeks: 13, points: [point(7), point(8, { name: 'Fonda' })] } })
    const w = mount(CommercialImpulsePoints, { global: { plugins: [Buefy], stubs } })
    await flushPromises()
    await w.find('input[type=search]').setValue('fonda')
    const dl = w.findComponent('.dl')
    expect(dl.props('data').map(p => p.id)).toEqual([8])
    expect(dl.props('data')[0].opening_hours).toBe('9:15–13:00, 16:00–19:30')
    expect(dl.props('fields')).toEqual(EXPORT_FIELDS)
  })

  it('the office sees how a member sees it (?member=)', async () => {
    get.mockResolvedValue({ data: { weeks: 13, points: [] } })
    const w = mount(CommercialImpulsePoints, { props: { staff: true, members: [{ id: 54, name: 'Llavora' }] }, global: { plugins: [Buefy], stubs } })
    await flushPromises()
    await w.find('.filter-select select').setValue('54')
    await flushPromises()
    expect(get).toHaveBeenLastCalledWith('commercial-impulse/points?member=54')
  })
})

describe('CommercialImpulseMembers (issues/489)', () => {
  beforeEach(() => { get.mockReset(); put.mockReset() })

  it('enables a member and saves her filters', async () => {
    const settings = {
      weeks: 13, weekly_pct: 75, fortnightly_pct: 40,
      comarques: [{ code: '20', name: 'Gironès' }, { code: '21', name: 'Maresme' }],
      members: { 54: { enabled: false, weekdays: [2], sectors: [], recurrences: [], comarques: ['21'] } }
    }
    get.mockImplementation(url => Promise.resolve({ data: url.startsWith('sectors') ? [{ id: 2, name: 'Restauració' }] : settings }))
    put.mockImplementation((url, body) => Promise.resolve({ data: { ...settings, members: body.members } }))
    const w = mount(CommercialImpulseMembers, {
      props: { members: [{ id: 54, name: 'Llavora' }, { id: 56, name: 'DeBosc' }], canEdit: true },
      global: { plugins: [Buefy], stubs: { 'b-icon': true }, mocks: { $buefy: { snackbar: { open: vi.fn() } } } }
    })
    await flushPromises()
    expect(w.find('[data-test=impulse-member-54]').text()).toContain('Dt · Maresme')
    expect(w.find('[data-test=impulse-member-56]').text()).toContain('Sense filtres')
    await w.find('[data-test=impulse-member-54] input[type=checkbox]').setValue(true)
    await flushPromises()
    expect(put).toHaveBeenCalledWith('commercial-impulse/settings', {
      members: { 54: { enabled: true, weekdays: [2], sectors: [], recurrences: [], comarques: ['21'] } }
    })
    expect(w.emitted('saved')).toHaveLength(1)
  })

  it('read-only without the right to edit', async () => {
    get.mockImplementation(url => Promise.resolve({ data: url.startsWith('sectors') ? [] : { comarques: [], members: {} } }))
    const w = mount(CommercialImpulseMembers, {
      props: { members: [{ id: 54, name: 'Llavora' }], canEdit: false },
      global: { plugins: [Buefy], stubs: { 'b-icon': true } }
    })
    await flushPromises()
    expect(w.find('[data-test=impulse-member-54] input[type=checkbox]').attributes('disabled')).toBeDefined()
    expect(w.text()).not.toContain('Filtres de')
    expect(w.findAll('button').filter(b => b.text() === 'Filtres')).toHaveLength(0)
  })
})

describe('Taules auxiliars › Rutes i punts (issues/489)', () => {
  it('«Impuls de la comercialització» for the office and the admins with logistics', () => {
    const labels = groups => groups.flatMap(g => g.items.map(t => `${g.title}/${t.label}`))
    expect(labels(adminTableGroupsFor(['orders_admin']))).toContain('Rutes i punts/Impuls de la comercialització')
    expect(labels(adminTableGroupsFor(['admin', 'orders_admin']))).toContain('Rutes i punts/Impuls de la comercialització')
    expect(labels(adminTableGroupsFor(['admin']))).not.toContain('Rutes i punts/Impuls de la comercialització')
    expect(labels(adminTableGroupsFor(['orders']))).toEqual([])
    expect(entityPath('commercial-impulse')).toBe('/administracio/impuls-comercialitzacio')
    expect(routePermissions({ path: '/administracio/impuls-comercialitzacio' })).toEqual(expect.arrayContaining(['orders_admin', 'admin']))
    expect(routePermissions({ path: '/administracio/impuls-comercialitzacio' })).not.toContain('orders')
  })

  it('decoratePoints keeps the rows', () => {
    expect(decoratePoints([point(1)])[0].opening_hours).toBe('9:15–13:00, 16:00–19:30')
  })
})
