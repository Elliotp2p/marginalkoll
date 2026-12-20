/**
 * Analysmotor.
 *
 * Definitioner (alla belopp exkl. moms):
 *   Planerad projektmarginal  = intäkt − budgeterad kostnad
 *   Faktisk projektmarginal   = intäkt − faktisk kostnad
 *   Kostnadsavvikelse         = faktisk kostnad − budgeterad kostnad
 *                               (positiv = dyrare än budget = tappad marginal)
 *   Marginal i procent        = marginal / intäkt
 *   Timavvikelse              = faktiska timmar − budgeterade timmar
 *
 * Projektmarginal är INTE företagets vinst. Gemensamma kostnader (omkostnader
 * som lokaler, fordon, administration, försäljning), avskrivningar,
 * finansiella poster och skatt ingår inte. Därför räknas ett uppskattat
 * rörelseresultat bara fram om användaren själv anger omkostnaderna.
 *
 * Totaler räknas alltid på summor (vägt efter intäkt), aldrig som ett
 * medelvärde av procentsatser.
 */

import { COST_CATEGORIES } from './columns'
import type { CategoryKey, ProjectRow } from './importer'

export type ProjectStatus = 'ok' | 'watch' | 'critical'

export const STATUS_LABELS: Record<ProjectStatus, string> = {
  ok: 'Enligt plan',
  watch: 'Bevaka',
  critical: 'Kritisk',
}

/** Gränsvärden för statusklassning. Visas även i gränssnittet och rapporten. */
export const THRESHOLDS = {
  /** Kostnadsöverskridande (andel av budget) som ger status "Bevaka". */
  watchCostOverrun: 0.05,
  /** Kostnadsöverskridande (andel av budget) som ger status "Kritisk". */
  criticalCostOverrun: 0.15,
  /** Marginaltapp i procentenheter som ger "Bevaka". */
  watchMarginDrop: 3,
  /** Marginaltapp i procentenheter som ger "Kritisk". */
  criticalMarginDrop: 10,
  /** Timöverskridande (andel av budget) som ger "Bevaka". */
  watchHoursOverrun: 0.15,
} as const

export interface ProjectAnalysis extends ProjectRow {
  plannedMargin: number
  plannedMarginPct: number | null
  actualMargin: number
  actualMarginPct: number | null
  /** Faktisk − budgeterad kostnad. Positiv = överskridande. */
  costDeviation: number
  costDeviationPct: number | null
  /** Faktisk marginal % − planerad marginal %, i procentenheter. */
  marginChangePts: number | null
  hoursDeviation: number | null
  hoursDeviationPct: number | null
  status: ProjectStatus
  statusReasons: string[]
}

export interface HoursTotals {
  budget: number
  actual: number
  deviation: number
  deviationPct: number | null
  /** Antal projekt som har både budgeterade och faktiska timmar. */
  projectCount: number
  overBudgetCount: number
}

export interface Totals {
  projectCount: number
  revenue: number
  budgetCost: number
  actualCost: number
  costDeviation: number
  costDeviationPct: number | null
  plannedMargin: number
  plannedMarginPct: number | null
  actualMargin: number
  actualMarginPct: number | null
  marginChangePts: number | null
  /** Summan av alla överskridanden (bara projekt dyrare än budget). */
  overrunTotal: number
  /** Summan av alla besparingar (bara projekt billigare än budget), positivt tal. */
  underrunTotal: number
  overBudgetCount: number
  underBudgetCount: number
  negativeMarginCount: number
  statusCounts: Record<ProjectStatus, number>
  hours: HoursTotals | null
  /** Kostnader per kostnadsslag. Tom lista om filen saknar kostnadsslag. */
  categories: CategoryTotal[]
}

export const CATEGORY_LABELS: Record<CategoryKey, string> = {
  ...(Object.fromEntries(COST_CATEGORIES.map((c) => [c.key, c.label])) as Record<Exclude<CategoryKey, 'unallocated'>, string>),
  unallocated: 'Ej fördelat',
}

const CATEGORY_ORDER: CategoryKey[] = [...COST_CATEGORIES.map((c) => c.key), 'unallocated']

export interface CategoryTotal {
  key: CategoryKey
  label: string
  budget: number
  actual: number
  /** Utfall − budget. Positiv = dyrare än budget. */
  deviation: number
  deviationPct: number | null
  /** Andel av summan av alla positiva kostnadsslagsavvikelser (bara för överskridanden). */
  shareOfOverrun: number | null
  /** Antal projekt där kostnadsslaget blev dyrare än budget. */
  projectsOver: number
}

export interface CompanyResult {
  overheads: number
  /** Total projektmarginal − omkostnader. */
  operatingResult: number
  operatingResultPct: number | null
}

export interface Analysis {
  projects: ProjectAnalysis[]
  totals: Totals
}

export function ratio(numerator: number, denominator: number): number | null {
  if (denominator === 0 || !Number.isFinite(denominator)) return null
  return numerator / denominator
}

/** Avrundar bort flyttalsbrus, t.ex. 0.1 + 0.2. */
function clean(n: number): number {
  return Math.round(n * 1e6) / 1e6
}

export function analyzeProject(p: ProjectRow): ProjectAnalysis {
  const plannedMargin = clean(p.revenue - p.budgetCost)
  const actualMargin = clean(p.revenue - p.actualCost)
  const costDeviation = clean(p.actualCost - p.budgetCost)
  const plannedMarginPct = p.revenue > 0 ? plannedMargin / p.revenue : null
  const actualMarginPct = p.revenue > 0 ? actualMargin / p.revenue : null
  const costDeviationPct = p.budgetCost > 0 ? costDeviation / p.budgetCost : null
  const marginChangePts =
    plannedMarginPct !== null && actualMarginPct !== null ? clean((actualMarginPct - plannedMarginPct) * 100) : null

  let hoursDeviation: number | null = null
  let hoursDeviationPct: number | null = null
  if (p.budgetHours !== null && p.actualHours !== null) {
    hoursDeviation = clean(p.actualHours - p.budgetHours)
    hoursDeviationPct = p.budgetHours > 0 ? hoursDeviation / p.budgetHours : null
  }

  const reasons: string[] = []
  let status: ProjectStatus = 'ok'
  const raise = (s: ProjectStatus) => {
    if (s === 'critical' || (s === 'watch' && status === 'ok')) status = s
  }

  if (actualMargin < 0) {
    raise('critical')
    reasons.push('Negativ projektmarginal')
  }
  if (costDeviationPct !== null && costDeviationPct > THRESHOLDS.criticalCostOverrun) {
    raise('critical')
    reasons.push(`Kostnader mer än ${THRESHOLDS.criticalCostOverrun * 100} % över budget`)
  } else if (costDeviationPct !== null && costDeviationPct > THRESHOLDS.watchCostOverrun) {
    raise('watch')
    reasons.push(`Kostnader mer än ${THRESHOLDS.watchCostOverrun * 100} % över budget`)
  } else if (costDeviationPct === null && costDeviation > 0) {
    raise('watch')
    reasons.push('Kostnader utan budget')
  }
  if (marginChangePts !== null && marginChangePts <= -THRESHOLDS.criticalMarginDrop) {
    raise('critical')
    reasons.push(`Marginalen ${THRESHOLDS.criticalMarginDrop} procentenheter eller mer under plan`)
  } else if (marginChangePts !== null && marginChangePts <= -THRESHOLDS.watchMarginDrop) {
    raise('watch')
    reasons.push(`Marginalen ${THRESHOLDS.watchMarginDrop} procentenheter eller mer under plan`)
  }
  if (hoursDeviationPct !== null && hoursDeviationPct > THRESHOLDS.watchHoursOverrun) {
    raise('watch')
    reasons.push(`Timmar mer än ${THRESHOLDS.watchHoursOverrun * 100} % över budget`)
  }

  return {
    ...p,
    plannedMargin,
    plannedMarginPct,
    actualMargin,
    actualMarginPct,
    costDeviation,
    costDeviationPct,
    marginChangePts,
    hoursDeviation,
    hoursDeviationPct,
    status,
    statusReasons: reasons,
  }
}

function sum(values: number[]): number {
  // Summera i ören för att undvika flyttalsfel i stora summor.
  return Math.round(values.reduce((acc, v) => acc + Math.round(v * 100), 0)) / 100
}

export function analyze(rows: ProjectRow[]): Analysis {
  const projects = rows.map(analyzeProject)
  const revenue = sum(projects.map((p) => p.revenue))
  const budgetCost = sum(projects.map((p) => p.budgetCost))
  const actualCost = sum(projects.map((p) => p.actualCost))
  const plannedMargin = clean(revenue - budgetCost)
  const actualMargin = clean(revenue - actualCost)
  const costDeviation = clean(actualCost - budgetCost)
  const plannedMarginPct = revenue > 0 ? plannedMargin / revenue : null
  const actualMarginPct = revenue > 0 ? actualMargin / revenue : null

  const withHours = projects.filter((p) => p.budgetHours !== null && p.actualHours !== null)
  let hours: HoursTotals | null = null
  if (withHours.length > 0) {
    const hb = sum(withHours.map((p) => p.budgetHours as number))
    const ha = sum(withHours.map((p) => p.actualHours as number))
    hours = {
      budget: hb,
      actual: ha,
      deviation: clean(ha - hb),
      deviationPct: ratio(ha - hb, hb),
      projectCount: withHours.length,
      overBudgetCount: withHours.filter((p) => (p.hoursDeviation as number) > 0).length,
    }
  }

  const statusCounts: Record<ProjectStatus, number> = { ok: 0, watch: 0, critical: 0 }
  for (const p of projects) statusCounts[p.status]++

  const categories = categoryTotals(projects)

  return {
    projects,
    totals: {
      projectCount: projects.length,
      revenue,
      budgetCost,
      actualCost,
      costDeviation,
      costDeviationPct: budgetCost > 0 ? costDeviation / budgetCost : null,
      plannedMargin,
      plannedMarginPct,
      actualMargin,
      actualMarginPct,
      marginChangePts:
        plannedMarginPct !== null && actualMarginPct !== null ? clean((actualMarginPct - plannedMarginPct) * 100) : null,
      overrunTotal: sum(projects.filter((p) => p.costDeviation > 0).map((p) => p.costDeviation)),
      underrunTotal: sum(projects.filter((p) => p.costDeviation < 0).map((p) => -p.costDeviation)),
      overBudgetCount: projects.filter((p) => p.costDeviation > 0).length,
      underBudgetCount: projects.filter((p) => p.costDeviation < 0).length,
      negativeMarginCount: projects.filter((p) => p.actualMargin < 0).length,
      statusCounts,
      hours,
      categories,
    },
  }
}

function categoryTotals(projects: ProjectAnalysis[]): CategoryTotal[] {
  const rows = CATEGORY_ORDER.flatMap((key): CategoryTotal[] => {
    const entries = projects.flatMap((p) => p.categories.filter((c) => c.key === key))
    if (entries.length === 0) return []
    const budget = sum(entries.map((c) => c.budget))
    const actual = sum(entries.map((c) => c.actual))
    const deviation = clean(actual - budget)
    return [{
      key,
      label: CATEGORY_LABELS[key],
      budget,
      actual,
      deviation,
      deviationPct: budget > 0 ? deviation / budget : null,
      shareOfOverrun: null,
      projectsOver: entries.filter((c) => c.actual - c.budget > 0.005).length,
    }]
  })
  const positive = sum(rows.filter((r) => r.deviation > 0).map((r) => r.deviation))
  for (const r of rows) r.shareOfOverrun = r.deviation > 0 && positive > 0 ? r.deviation / positive : null
  return rows
}

/** Kostnadsslaget med störst överskridande i ett projekt, eller null. */
export function largestCategoryOverrun(p: ProjectRow): { key: CategoryKey; label: string; deviation: number } | null {
  let best: { key: CategoryKey; label: string; deviation: number } | null = null
  for (const c of p.categories) {
    const deviation = clean(c.actual - c.budget)
    if (deviation > 0 && (best === null || deviation > best.deviation)) best = { key: c.key, label: CATEGORY_LABELS[c.key], deviation }
  }
  return best
}

export function companyResult(totals: Totals, overheads: number): CompanyResult {
  const operatingResult = clean(totals.actualMargin - overheads)
  return {
    overheads,
    operatingResult,
    operatingResultPct: totals.revenue > 0 ? operatingResult / totals.revenue : null,
  }
}

/** Projekt sorterade efter störst kostnadsöverskridande i kronor. */
export function largestOverruns(projects: ProjectAnalysis[], limit = 5): ProjectAnalysis[] {
  return projects
    .filter((p) => p.costDeviation > 0)
    .sort((a, b) => b.costDeviation - a.costDeviation)
    .slice(0, limit)
}

/** Projekt sorterade efter störst avvikelse i kronor åt något håll. */
export function largestDeviations(projects: ProjectAnalysis[], limit = 10): ProjectAnalysis[] {
  return [...projects].sort((a, b) => Math.abs(b.costDeviation) - Math.abs(a.costDeviation)).slice(0, limit)
}
