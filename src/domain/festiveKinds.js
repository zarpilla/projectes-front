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

// The types the dialog offers for one kind: the personal ones first; those
// for everyone only to admins, or the one of the holiday being looked at
// (issues/140)
export const offeredTypes = ({ types = [], kind = FESTIVE, canEditCommon = false, editingType = null }) => {
  const ofKind = (types || []).filter(t => kindOf(t) === kind || t.id === editingType)
  return [
    ...ofKind.filter(t => t.personal !== false),
    ...ofKind.filter(t => t.personal === false && (canEditCommon || t.id === editingType))
  ]
}

// the words of the dialog
export const KIND_TEXTS = {
  [FESTIVE]: { title: 'Entrada festiu', typeLabel: 'Tipus de festiu', one: 'festiu', many: 'festius' },
  [ABSENCE]: { title: 'Entrada absència', typeLabel: "Tipus d'absència", one: "dia d'absència", many: "dies d'absència" }
}
