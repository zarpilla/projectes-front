// The hours of a full-time working day (issues/475). The same rule as the
// backend's src/services/full-time-hours.js: keep both in step.
//
// Configuració general › «Persones i dietes» sets the entity's default
// (me.options.full_time_hours, 8) and, with «Jornades diferents segons la
// persona» (full_time_mixed), Taules auxiliars › «Hores de jornada laboral»
// lists the others. Each jornada period keeps its full-time hours
// (full_time_hours), as it keeps its cost per hour; those saved before: 8 h.
// - a period's salary is the share of its full-time week (payrollSalary.js);
// - the year's working hours («Anys») are those of the default full-time day:
//   7 h with the default 8 h has 7/8 of them (cost per hour, Hores anuals).

export const FALLBACK = 8

const positive = v => (Number(v) > 0 ? Number(v) : null)

export const periodFullTime = period => positive(period && period.full_time_hours) || FALLBACK

export const fullTimeSettings = me => {
  const options = (me && me.options) || {}
  return { defaultHours: positive(options.full_time_hours) || FALLBACK, mixed: !!options.full_time_mixed }
}

export const yearHoursFor = (workingHours, period, defaultHours = FALLBACK) =>
  Number(workingHours) * periodFullTime(period) / (positive(defaultHours) || FALLBACK)
