// Holidays and absences (issues/477). Both are rows of `festives` typed by a
// `festive-type`; the type's `kind` says which button of Hores dedicades
// enters it: «Festiu» (estatal, autonòmic, local, de l'organització) or
// «Absència» (vacances, lliure elecció, permisos, baixes). Both are subtracted
// the same way in Hores anuals and Saldo d'hores.

export const FESTIVE = 'festive'
export const ABSENCE = 'absence'

// a type saved before the kinds existed is a holiday
export const kindOf = type => (type && type.kind === ABSENCE ? ABSENCE : FESTIVE)

const idOf = value => (value && typeof value === 'object' ? value.id : value)

// the kind of a holiday or absence already entered, by its type (the festive
// may come with its type populated without the kind)
export const kindOfFestive = (festive, types = []) => {
  const typeId = idOf(festive && festive.festive_type)
  const type = (types || []).find(t => t.id === typeId) || (festive && festive.festive_type)
  return kindOf(type)
}

// The types the dialog offers. «Absència», the only button of Hores since
// issues/499, offers every type a person enters for herself: the absences and
// her own holidays (festiu local…), absences first: a new one starts on the
// first (Vacances). Holidays for everyone are entered in Taules auxiliars ›
// Calendari; the dialog only shows the one being looked at (issues/140). The
// festive dialog, kept for that, offers the holidays.
export const offeredTypes = ({ types = [], kind = FESTIVE, canEditCommon = false, editingType = null }) => {
  if (kind === ABSENCE) {
    const own = (types || []).filter(t => t.personal !== false || t.id === editingType)
    return [...own.filter(t => kindOf(t) === ABSENCE), ...own.filter(t => kindOf(t) !== ABSENCE)]
  }
  // a holiday for everyone looked at by someone who cannot change it: its type only
  const editing = (types || []).find(t => t.id === editingType)
  if (editing && editing.personal === false && !canEditCommon) return [editing]
  const ofKind = (types || []).filter(t => kindOf(t) === kind || t.id === editingType)
  return [
    ...ofKind.filter(t => t.personal !== false),
    ...ofKind.filter(t => t.personal === false && (canEditCommon || t.id === editingType))
  ]
}

// the words of the dialog
export const KIND_TEXTS = {
  [FESTIVE]: { title: 'Entrada festiu', typeLabel: 'Tipus de festiu', one: 'festiu', many: 'festius' },
  [ABSENCE]: { title: 'Entrada absència', typeLabel: 'Tipus', one: "dia d'absència", many: "dies d'absència" }
}

// The dialog a day off opens in (issues/499): one a person entered for herself
// (an absence or her own holiday) in «Absència»; a holiday for everyone in the
// festive one, to look at (it is changed in Taules auxiliars › Calendari).
export const dialogKindOf = (festive, types = []) => {
  if (!festive) return ABSENCE
  const typeId = idOf(festive.festive_type)
  const type = (types || []).find(t => t.id === typeId) || festive.festive_type
  return type && type.personal === false ? FESTIVE : ABSENCE
}
