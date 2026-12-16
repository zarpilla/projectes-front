// issues/477 (Eduxarxa): Hores dedicades had only a «Festiu» button, whose
// dialog mixed holidays and absences (Vacances, Permís, Baixa…). There is now
// an «Absència» button: each dialog offers only the types of its kind
// (festive-types.kind), an absence entered before opens as an absence, and
// Taules auxiliars has «Tipus d'absència» next to «Tipus de festiu», a view of
// the same festive-types that saves its rows as absences.
import { describe, it, expect, vi, beforeEach } from 'vitest'

const post = vi.fn()
const get = vi.fn()
const put = vi.fn()
vi.mock('@/service/index', () => ({ default: () => ({ get, post, put, delete: vi.fn() }) }))
vi.mock('@/domain/currentUser', () => ({ findCurrentUser: users => users[0] }))
import ModalBoxFestive from '@/components/ModalBoxFestive.vue'
import AdminEntityForm from '@/components/AdminEntityForm.vue'
import { normalizeEntity, rowInTable } from '@/service/adminMetadata'
import { ADMIN_TABLE_GROUPS, isAdminTablePath } from '@/service/adminTables'
import { entitySlug, slugEntity } from '@/router/paths'
import { kindOf, kindOfFestive, offeredTypes } from '@/domain/festiveKinds'
import { agreementYear } from '@/domain/agreementHours'

// Eduxarxa's types, as the ticket asks for them
const TYPES = [
  { id: 1, name: 'Festiu estatal', personal: false, kind: 'festive' },
  { id: 2, name: 'Festiu autonòmic', personal: false, kind: 'festive' },
  { id: 3, name: 'Festiu local', personal: true, kind: 'festive' },
  { id: 8, name: "Festiu establert per l'organització", personal: false, kind: 'festive' },
  { id: 4, name: 'Vacances', personal: true, kind: 'absence' },
  { id: 9, name: 'Lliure elecció', personal: true, kind: 'absence' },
  { id: 6, name: 'Permís retribuït', personal: true, kind: 'absence' },
  { id: 7, name: 'Baixa per incapacitat temporal', personal: true, kind: 'absence' }
]
const USERS = [{ id: 15, username: 'Quim Puig' }]

const dialog = (props) => {
  const c = {
    kind: 'festive',
    ...props,
    festiveTypes: TYPES,
    users: USERS,
    form: { date: null, endDate: null, festive_type: null, users_permissions_user: null },
    festiveTypesObj: {},
    hasTypes: false,
    userNameSearch: ''
  }
  for (const [k, fn] of Object.entries(ModalBoxFestive.computed)) {
    if (typeof fn === 'function') Object.defineProperty(c, k, { get: () => fn.call(c) })
  }
  return c
}
const offered = c => Object.keys(c.festiveTypesObj).map(Number)

beforeEach(() => post.mockReset())

describe('«Festiu» and «Absència» dialogs (issues/477)', () => {
  it('«Festiu» offers only the holidays', () => {
    const c = dialog({ canEditCommon: true, festiveObject: null })
    ModalBoxFestive.methods.show.call(c)
    expect(offered(c).sort()).toEqual([1, 2, 3, 8])
    expect(c.texts.title).toBe('Entrada festiu')
    expect(c.texts.typeLabel).toBe('Tipus de festiu')
  })

  // issues/499: «Absència» is the only button: the absences first, then the
  // person's own holidays (festiu local); never the holidays for everyone
  it('«Absència» offers the absences and the own holidays, for the person entering it', () => {
    const c = dialog({ kind: 'absence', canEditCommon: true, festiveObject: null })
    ModalBoxFestive.methods.show.call(c)
    expect(offered(c).sort((a, b) => a - b)).toEqual([3, 4, 6, 7, 9])
    expect(c.form.festive_type).toBe(4)
    expect(c.form.users_permissions_user).toBe(15)
    expect(c.texts.title).toBe('Entrada absència')
    expect(c.texts.typeLabel).toBe('Tipus')
  })

  it('a worker gets her own holidays in «Festiu», not those for everyone', () => {
    const c = dialog({ canEditCommon: false, festiveObject: null })
    ModalBoxFestive.methods.show.call(c)
    expect(offered(c)).toEqual([3])
  })

  it('a range of absences is confirmed in days of absence', () => {
    const c = dialog({ kind: 'absence', canEditCommon: false, festiveObject: null })
    ModalBoxFestive.methods.show.call(c)
    c.form.date = new Date(2026, 11, 7)
    c.form.endDate = new Date(2026, 11, 9)
    c.$buefy = { dialog: { confirm: vi.fn() }, snackbar: { open: vi.fn() } }
    ModalBoxFestive.methods.submit.call(c)
    expect(c.$buefy.dialog.confirm.mock.calls[0][0].message).toMatch(/crear 3 dies d'absència/)
  })
})

describe('the hours calendar (issues/477)', () => {
  const calendar = () => ({ isModalFestiveActive: false, festiveObject: null, festiveKind: 'festive', festiveTypes: TYPES })

  it('the «Absència» button opens the dialog as an absence', async () => {
    const { default: DedicationInput } = await import('@/components/DedicationInput.vue')
    const c = calendar()
    DedicationInput.methods.showModalFestive.call(c, null)
    expect(c.festiveKind).toBe('absence')
  })

  it('an absence entered before opens as an absence, by its type', async () => {
    const { default: DedicationInput } = await import('@/components/DedicationInput.vue')
    const c = calendar()
    // the festive's type comes populated without its kind
    DedicationInput.methods.showModalFestive.call(c, { id: 30, date: '2026-12-09', festive_type: { id: 7, name: 'Baixa per incapacitat temporal' } })
    expect(c.festiveKind).toBe('absence')
    DedicationInput.methods.showModalFestive.call(c, { id: 31, date: '2026-12-08', festive_type: { id: 1 } })
    expect(c.festiveKind).toBe('festive')
    // issues/499: a festiu local entered before opens in «Absència»
    DedicationInput.methods.showModalFestive.call(c, { id: 32, date: '2026-09-11', festive_type: { id: 3 } })
    expect(c.festiveKind).toBe('absence')
  })

  it('a type saved before the kinds is a holiday', () => {
    expect(kindOf({ name: 'Vacances' })).toBe('festive')
    expect(kindOfFestive({ festive_type: null }, TYPES)).toBe('festive')
    // the dialog still shows the type of the row being edited
    expect(offeredTypes({ types: TYPES, kind: 'festive', editingType: 4 }).map(t => t.id)).toContain(4)
  })
})

describe("«Tipus d'absència» in Taules auxiliars (issues/477)", () => {
  it('is in Calendari after «Tipus de festiu», at /administracio/tipus-absencia', () => {
    const calendari = ADMIN_TABLE_GROUPS.find(g => g.title === 'Calendari').items.map(t => t.entity)
    expect(calendari.indexOf('absence-type')).toBe(calendari.indexOf('festive-type') + 1)
    expect(entitySlug('absence-type')).toBe('tipus-absencia')
    expect(slugEntity('tipus-absencia')).toBe('absence-type')
    expect(isAdminTablePath('/administracio/tipus-absencia/3')).toBe(true)
  })

  it('saves a new row as a personal type of kind absence', async () => {
    // what the backend's entity-metadata says (projectes-v5 issues/477)
    const metadata = normalizeEntity({
      name: 'absence-type',
      apiPath: 'festive-types',
      displayName: "Tipus d'absència",
      listQuery: '_where[kind]=absence',
      fixed: { kind: 'absence', personal: true },
      attributes: { name: { type: 'string', label: 'Nom' }, max: { type: 'integer', label: 'Màxim de dies' } }
    })
    post.mockResolvedValue({ data: { id: 11 } })
    const c = {
      metadata,
      entityName: 'absence-type',
      id: null,
      isEdit: false,
      form: { name: 'Permís no retribuït', max: null },
      errors: {},
      $buefy: { toast: { open: vi.fn() }, snackbar: { open: vi.fn() } },
      $router: { push: vi.fn() }
    }
    await AdminEntityForm.methods.submit.call(c)
    expect(post).toHaveBeenCalledWith('/festive-types', { name: 'Permís no retribuït', kind: 'absence', personal: true })
    expect(c.$router.push).toHaveBeenCalledWith({ name: 'admin.entity.list', params: { entityName: 'tipus-absencia' } })
  })
})

describe('Hores anuals: absences are subtracted like holidays (issues/477)', () => {
  const periods = [{ from: '2026-01-01', to: '2026-12-31', hours: 8, hoursperday: '8,8,8,8,8,0,0' }]
  const own = (date, typeId) => ({ date, festive_type: TYPES.find(t => t.id === typeId), users_permissions_user: { id: 15 } })

  it('takes the days off the working days, with no maximum for a leave', () => {
    const none = agreementYear({ year: 2026, periods, festiveTypes: TYPES, workingHours: 1760 })
    const sick = agreementYear({
      year: 2026,
      periods,
      festiveTypes: TYPES,
      workingHours: 1760,
      festives: [own('2026-03-02', 7), own('2026-03-03', 7)]
    })
    expect(sick.summary['Baixa per incapacitat temporal']).toMatchObject({ days: 2, hours: 16 })
    expect(none.calc.baseDays - sick.calc.baseDays).toBe(2)
    // no maximum: nothing «still to come»
    expect(sick.calc.pending.find(p => p.name === 'Baixa per incapacitat temporal')).toBeUndefined()
  })

  it('lists «Lliure elecció» with the free-choice days, whatever the case', () => {
    const r = agreementYear({ year: 2026, periods, festiveTypes: TYPES, festives: [own('2026-05-04', 9), own('2026-08-03', 4)] })
    expect(r.personalDaysList).toEqual([
      { date: '2026-05-04', type: 'Lliure Elecció' },
      { date: '2026-08-03', type: 'Vacances' }
    ])
  })
})

// review of issues/477: /administracio/tipus-absencia/<id of a holiday type>
// opened the holiday, and saving it there made it an absence (and the other
// way round)
describe('a type opened in the other table (review of issues/477)', () => {
  const absenceTable = normalizeEntity({
    name: 'absence-type',
    apiPath: 'festive-types',
    listQuery: '_where[kind]=absence',
    fixed: { kind: 'absence', personal: true },
    attributes: { name: { type: 'string', label: 'Nom' } }
  })
  const festiveTable = { ...absenceTable, name: 'festive-type', listQuery: '_where[kind]=festive', fixed: { kind: 'festive' } }

  it('belongs to the table that lists it', () => {
    expect(rowInTable({ id: 4, kind: 'absence', personal: true }, absenceTable)).toBe(true)
    expect(rowInTable({ id: 1, kind: 'festive', personal: false }, absenceTable)).toBe(false)
    expect(rowInTable({ id: 4, kind: 'absence' }, festiveTable)).toBe(false)
    expect(rowInTable({ id: 1, kind: 'festive' }, festiveTable)).toBe(true)
    // a list filter that isn't a fixed value (holidays without a person, issues/310) is not checked
    expect(rowInTable({ id: 2 }, { listQuery: '_where[users_permissions_user_null]=true' })).toBe(true)
    expect(rowInTable({ id: 2 }, null)).toBe(true)
  })

  it('is not loaded nor saved there', async () => {
    const form = (table, row) => {
      get.mockResolvedValue({ data: row })
      put.mockReset()
      return {
        metadata: table,
        entityName: table.name,
        id: String(row.id),
        isEdit: true,
        isLoading: false,
        form: {},
        errors: {},
        foreignRow: false,
        $buefy: { toast: { open: vi.fn() }, snackbar: { open: vi.fn() } },
        $router: { push: vi.fn() }
      }
    }
    const c = form(absenceTable, { id: 1, name: 'Festiu estatal', kind: 'festive', personal: false })
    await AdminEntityForm.methods.loadData.call(c)
    expect(c.foreignRow).toBe(true)
    expect(c.form).toEqual({})
    expect(c.$buefy.toast.open.mock.calls[0][0].message).toBe("Aquest registre no és d'aquesta taula")
    expect(c.$router.push).toHaveBeenCalledWith({ name: 'admin.entity.list', params: { entityName: 'tipus-absencia' } })
    c.form = { name: 'Festiu estatal' }
    await AdminEntityForm.methods.submit.call(c)
    expect(put).not.toHaveBeenCalled()

    // its own table saves it as before
    const own = form(festiveTable, { id: 1, name: 'Festiu estatal', kind: 'festive', personal: false })
    await AdminEntityForm.methods.loadData.call(own)
    expect(own.foreignRow).toBe(false)
    expect(own.form.name).toBe('Festiu estatal')
    put.mockResolvedValue({ data: {} })
    await AdminEntityForm.methods.submit.call(own)
    expect(put).toHaveBeenCalledWith('/festive-types/1', expect.objectContaining({ name: 'Festiu estatal', kind: 'festive' }))
  })
})

// issues/499: one «Absència» button; the holidays for everyone are entered in
// Taules auxiliars › Calendari, and Hores shows them read-only to everyone
describe('one «Absència» button (issues/499)', () => {
  it('Hores has no «Festiu» button any more', async () => {
    const fs = await import('node:fs')
    const source = fs.readFileSync('src/components/DedicationInput.vue', 'utf8')
    expect(source).not.toMatch(/>Festiu<\/b-button>/)
    // one button for both: «Festiu/Absència» (a local holiday is also a person's)
    expect(source).toMatch(/>Festiu\/Absència<\/b-button>/)
    expect(source).not.toMatch(/:can-edit-common="isAdmin"/)
  })

  it('a holiday for everyone opens read-only, also for an admin, with the way to change it', () => {
    const c = dialog({ kind: 'festive', canEditCommon: false, commonLink: '/administracio/festius', festiveObject: { id: 31, date: '2026-12-08', festive_type: { id: 1 } } })
    ModalBoxFestive.methods.show.call(c)
    expect(c.readOnlyCommon).toBe(true)
    expect(offered(c)).toEqual([1])
  })

  it('the holidays for everyone are not offered to enter, even to an admin', () => {
    const c = dialog({ kind: 'absence', canEditCommon: true, festiveObject: null })
    ModalBoxFestive.methods.show.call(c)
    expect(offered(c)).not.toContain(1)
    expect(offered(c)).not.toContain(2)
    expect(offered(c)).not.toContain(8)
  })

  it('a festiu local entered before is offered with its type, and can be changed', () => {
    const c = dialog({ kind: 'absence', festiveObject: { id: 32, date: '2026-09-11', festive_type: { id: 3 }, users_permissions_user: { id: 15, username: 'Quim Puig' } } })
    ModalBoxFestive.methods.show.call(c)
    expect(c.form.festive_type).toBe(3)
    expect(c.readOnlyCommon).toBe(false)
  })

  it('the dialog of a day off follows its type', async () => {
    const { dialogKindOf } = await import('@/domain/festiveKinds')
    expect(dialogKindOf(null, TYPES)).toBe('absence')
    expect(dialogKindOf({ festive_type: { id: 4 } }, TYPES)).toBe('absence')
    expect(dialogKindOf({ festive_type: { id: 3 } }, TYPES)).toBe('absence')
    expect(dialogKindOf({ festive_type: 2 }, TYPES)).toBe('festive')
    // a type not in the list: as it comes
    expect(dialogKindOf({ festive_type: { id: 99, personal: false } }, TYPES)).toBe('festive')
  })
})

describe('the person of a new day off (issues/499)', () => {
  const USERS2 = [{ id: 15, username: 'Quim Puig' }, { id: 22, username: 'Carla' }]
  it('is the one of the Hores filter, else the one logged in', () => {
    const c = dialog({ kind: 'absence', person: 22, festiveObject: null })
    c.users = USERS2
    ModalBoxFestive.methods.show.call(c)
    expect(c.form.users_permissions_user).toBe(22)
    expect(c.userNameSearch).toBe('Carla')
    const d = dialog({ kind: 'absence', person: null, festiveObject: null })
    d.users = USERS2
    ModalBoxFestive.methods.show.call(d)
    expect(d.form.users_permissions_user).toBe(15)
  })
})
