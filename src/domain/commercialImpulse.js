// «Impuls comercialització» (issues/489, la Diligència): the delivery points
// visited in the last weeks, for the members' commercial work. The API
// (projectes-v5 api/commercial-impulse) computes the points and applies each
// member's filters; this is what the page shows and exports.

// ISO weekday → [short, name]
export const WEEKDAYS = [
  [1, "Dl", "Dilluns"],
  [2, "Dt", "Dimarts"],
  [3, "Dc", "Dimecres"],
  [4, "Dj", "Dijous"],
  [5, "Dv", "Divendres"],
  [6, "Ds", "Dissabte"],
  [7, "Dg", "Diumenge"]
]

export const RECURRENCES = [
  ["weekly", "Setmanal"],
  ["fortnightly", "Quinzenal"],
  ["occasional", "Ocasional"]
]

export const DISABLED_MESSAGE = "Parla amb la coordinació de la Diligència per activar aquesta funcionalitat"

// 9.25 → "9:15"
const clock = value => {
  const n = Number(value)
  const h = Math.floor(n)
  const m = Math.round((n - h) * 60)
  return `${h}:${String(m).padStart(2, "0")}`
}

const slot = (ini, end) =>
  ini === null || ini === undefined || ini === "" || end === null || end === undefined || end === ""
    ? ""
    : `${clock(ini)}–${clock(end)}`

/** «9:15–13:00, 16:00–19:00» from the point's two time slots. */
export const openingHours = point =>
  [slot(point.time_slot_1_ini, point.time_slot_1_end), slot(point.time_slot_2_ini, point.time_slot_2_end)]
    .filter(Boolean)
    .join(", ")

/** The rows the page shows: the opening hours as text, for the table and the file. */
export const decoratePoints = points => (points || []).map(p => ({ ...p, opening_hours: openingHours(p) }))

/** Search by name, town, comarca, sector, zone or member. */
export const searchPoints = (points, search) => {
  const words = String(search || "").trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return points
  return points.filter(p => {
    const text = [p.name, p.legal_name, p.city, p.postcode, p.comarca, p.sector, p.tariff_zone, p.members_names, p.address]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
    return words.every(w => text.includes(w))
  })
}

// the file has every field of the full view, the members' names included
export const EXPORT_FIELDS = {
  "Dia principal": "main_day",
  "Altres dies": "other_days",
  ID: "id",
  Establiment: "name",
  "Raó social": "legal_name",
  Població: "city",
  "Codi postal": "postcode",
  Comarca: "comarca",
  "Zona de tarifació": "tariff_zone",
  Recurrència: "recurrence_name",
  "Setmanes amb lliurament": "weeks_visited",
  "% de setmanes": "weeks_pct",
  Visites: "visits",
  Sector: "sector",
  Adreça: "address",
  Horaris: "opening_hours",
  "Nombre de sòcies": "members_count",
  Sòcies: "members_names"
}

/** «Dl, Dt · Maresme, Selva · Setmanal» of a member's filters; «Sense filtres» when none. */
export const filtersSummary = (filters, { sectors = [], comarques = [] } = {}) => {
  if (!filters) return "Sense filtres"
  const parts = []
  if (filters.weekdays && filters.weekdays.length) {
    parts.push(WEEKDAYS.filter(([n]) => filters.weekdays.includes(n)).map(([, short]) => short).join(", "))
  }
  if (filters.sectors && filters.sectors.length) {
    parts.push(filters.sectors.map(id => (sectors.find(s => s.id === id) || {}).name || `#${id}`).join(", "))
  }
  if (filters.recurrences && filters.recurrences.length) {
    parts.push(RECURRENCES.filter(([k]) => filters.recurrences.includes(k)).map(([, name]) => name).join(", "))
  }
  if (filters.comarques && filters.comarques.length) {
    parts.push(filters.comarques.map(code => (comarques.find(c => c.code === code) || {}).name || code).join(", "))
  }
  return parts.length ? parts.join(" · ") : "Sense filtres"
}

export const emptyFilters = () => ({ enabled: false, weekdays: [], sectors: [], recurrences: [], comarques: [] })
