// Previsió econòmica › «Resum per projectes» (issues/368).
//
// Per project (or summed per project type or scope), for the chosen years:
// planned incomes, invoices and expenses, non-deductible VAT, and the payroll
// it can cover: incomes minus the other expenses, never below 0 (a project
// that loses money covers nothing). It is worked out project by project and
// then added up, also when grouping. What the projects can't cover of the
// planned payroll is «Nòmines que falten per cobrir».
//
// `projects` is the forecast's `forecast_by_project`:
//   [{ id, name, project_type, project_scope, project_state,
//      periodification, years: { "2026": {
//      forecast_incomes, forecast_expenses, forecast_expenses_vat } } }]
// with the expenses as positive amounts; here they are negative, as in the
// global summary. `periodification` is { "2026": { incomes, expenses,
// real_incomes, real_expenses } }, for «Resum periodificacions» (issues/467).

import { isUndatedYear } from "./projectPeriodification.js";

export const GROUPINGS = [
  { id: "project", label: "Projecte" },
  { id: "state", label: "Estat" },
  { id: "type", label: "Tipus de projecte" },
  { id: "scope", label: "Àmbit" }
];

const NONE = { type: "Sense tipus", scope: "Sense àmbit", state: "Sense estat" };
const RELATION = { type: "project_type", scope: "project_scope", state: "project_state" };

// «Sense …» always goes last
const rank = (r) => (r.none ? 1 : 0);

function projectFigures(p, years) {
  let incomes = 0;
  let invoices = 0;
  let vat = 0;
  for (const y of years) {
    const f = (p.years || {})[y];
    if (!f) continue;
    incomes += Number(f.forecast_incomes) || 0;
    invoices -= Number(f.forecast_expenses) || 0;
    vat -= Number(f.forecast_expenses_vat) || 0;
  }
  return { incomes, invoices, vat, payrollCover: Math.max(0, incomes + invoices + vat) };
}

function groupOf(p, grouping) {
  if (grouping === "project") return { key: `p${p.id}`, label: p.name || `#${p.id}`, projectId: p.id };
  const ref = p[RELATION[grouping]];
  return ref && ref.id ? { key: `${grouping}${ref.id}`, label: ref.name } : { key: `${grouping}-none`, label: NONE[grouping], none: true };
}

const cents = (v) => Math.round(((Number(v) || 0) + Number.EPSILON) * 100) / 100;

/**
 * What each year gets from and leaves to the others, from a project's yearly
 * adjustments (issues/467): { year: { fromPrevious, toNext, otherAdded, otherTaken } },
 * all positive. A negative adjustment leaves its amount to a later year and a
 * positive one takes what earlier years left. An amount no earlier year left
 * (advanced from a later year, or moved from undated lines) is «other», and so
 * is what a later year gives back for it. A year holds one adjustment per
 * project, so what it gets and leaves within the same year is already net.
 */
export function carryByYear(periodification, field) {
  const out = {};
  let pending = 0; // left by earlier years (below 0: advanced to them)
  const years = Object.keys(periodification || {}).filter((y) => !isUndatedYear(y)).sort();
  for (const y of years) {
    const amount = cents(periodification[y][field]);
    const size = Math.abs(amount);
    const matched = Math.min(size, Math.max(0, amount > 0 ? pending : -pending));
    const rest = cents(size - matched);
    out[y] = amount > 0
      ? { fromPrevious: matched, toNext: 0, otherAdded: rest, otherTaken: 0 }
      : { fromPrevious: 0, toNext: rest, otherAdded: 0, otherTaken: matched };
    pending = cents(pending - amount);
  }
  return out;
}

const CARRY_FIELDS = { prevista: ["incomes", "expenses"], real: ["real_incomes", "real_expenses"] };
export const CARRY_KINDS = ["fromPrevious", "toNext", "otherAdded", "otherTaken"];
// the `key` of a column: what kind of amount, of incomes or of invoices
export const carryKey = (part, kind) => `${part}_${kind}`;
const CARRY_KEYS = ["incomes", "invoices"].flatMap((part) => CARRY_KINDS.map((kind) => carryKey(part, kind)));

/**
 * The figures of «Resum periodificacions» (issues/467), not the project's whole
 * incomes and expenses. Worked out per project and year and only then added
 * up, so what comes in and what goes out never cancel each other.
 * @param mode "prevista" or "real" (the «Periodificació» filter); otherwise nothing
 */
export function periodificationFigures(mode) {
  const fields = CARRY_FIELDS[mode];
  return (p, years) => {
    const fig = Object.fromEntries(CARRY_KEYS.map((k) => [k, 0]));
    if (!fields) return fig;
    ["incomes", "invoices"].forEach((part, i) => {
      const carry = carryByYear(p.periodification, fields[i]);
      for (const y of years) {
        for (const kind of CARRY_KINDS) {
          const key = carryKey(part, kind);
          fig[key] = cents(fig[key] + ((carry[y] || {})[kind] || 0));
        }
      }
    });
    return fig;
  };
}

const isEmpty = (r) => Object.values(r).every((v) => !v);

/**
 * @param figures (project, years) → the amounts of a row; the forecast's by default
 * @returns rows { key, label, projectId?, projects, incomes, invoices, vat,
 *   payrollCover } (the last four, as `figures` gives them), the biggest incomes
 *   first (the biggest amounts, if the figures have no `incomes`), «Sense …»
 *   last; projects with nothing in those years are left out
 */
export function forecastRows(projects, years, grouping = "project", figures = projectFigures) {
  const groups = new Map();
  let keys = [];
  for (const p of projects || []) {
    const fig = figures(p, years);
    keys = Object.keys(fig);
    if (isEmpty(fig)) continue;
    const g = groupOf(p, grouping);
    let row = groups.get(g.key);
    if (!row) {
      row = { ...g, projects: 0 };
      for (const k of Object.keys(fig)) row[k] = 0;
      groups.set(g.key, row);
    }
    row.projects++;
    for (const k of Object.keys(fig)) row[k] += fig[k];
  }
  const size = (r) => (keys.includes("incomes") ? r.incomes : keys.reduce((acc, k) => acc + r[k], 0));
  return [...groups.values()].sort(
    (a, b) => rank(a) - rank(b) || size(b) - size(a) || String(a.label).localeCompare(String(b.label), "ca")
  );
}

/**
 * issues/434: what a grouped row opens into. A project type or a state opens
 * into its projects; a scope into its project types (not the projects). Same
 * figures, so the children add up to their group.
 * @param groupKey the `key` of a forecastRows row of that grouping
 */
export function forecastChildRows(projects, years, grouping, groupKey, figures = projectFigures) {
  if (!RELATION[grouping]) return [];
  const members = (projects || []).filter(p => groupOf(p, grouping).key === groupKey);
  return forecastRows(members, years, grouping === "scope" ? "type" : "project", figures);
}

/**
 * Totals of the rows and the payroll left uncovered.
 * @param payroll planned payroll of those years, negative (as in the summary)
 */
export function forecastTotals(rows, payroll) {
  const sum = (k) => rows.reduce((acc, r) => acc + r[k], 0);
  const t = { incomes: sum("incomes"), invoices: sum("invoices"), vat: sum("vat"), payrollCover: sum("payrollCover") };
  const payrollCost = -(Number(payroll) || 0);
  return {
    ...t,
    payroll: -payrollCost,
    payrollUncovered: Math.max(0, payrollCost - t.payrollCover),
    result: t.incomes + t.invoices + t.vat - payrollCost
  };
}

// issues/424: the columns of the table can be sorted. Names go A→Z first,
// amounts the biggest first (expenses by their size, not their sign); a
// second click turns the order round. «Sense tipus» / «Sense àmbit» / «Sense
// estat» stay last either way.
export const SORT_COLUMNS = [
  { key: "label", text: true },
  { key: "projects" },
  { key: "incomes" },
  { key: "invoices", expense: true },
  { key: "vat", expense: true },
  { key: "payrollCover" },
  // Informe econòmic (issues/465)
  { key: "hoursCost", expense: true },
  // Resum periodificacions (issues/467), positive
  ...CARRY_KEYS.map((key) => ({ key }))
];

/** The direction of a first click on a column. */
export function defaultSortDir(key) {
  const col = SORT_COLUMNS.find(c => c.key === key);
  return col && col.text ? "asc" : "desc";
}

/**
 * The rows of forecastRows in the order of a column.
 * @param key a SORT_COLUMNS key; anything else keeps the order as it is
 * @param dir "asc" or "desc"
 */
export function sortForecastRows(rows, key, dir = defaultSortDir(key)) {
  const col = SORT_COLUMNS.find(c => c.key === key);
  if (!col) return rows;
  const sign = dir === "desc" ? -1 : 1;
  const value = (r) => (col.expense ? -(Number(r[key]) || 0) : Number(r[key]) || 0);
  const byLabel = (a, b) => String(a.label).localeCompare(String(b.label), "ca", { sensitivity: "base", numeric: true });
  return [...rows].sort((a, b) => {
    const last = rank(a) - rank(b);
    if (last) return last;
    const c = col.text ? byLabel(a, b) : value(a) - value(b);
    return sign * c || byLabel(a, b);
  });
}
