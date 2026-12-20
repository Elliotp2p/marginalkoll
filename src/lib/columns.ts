/**
 * Igenkänning av kolumner. Byggföretag exporterar från många olika system och
 * Excel-mallar, så kolumnnamnen varierar: "Budgeterad kostnad", "Kalkylkostnad",
 * "Kostnad budget (kr)", "Utfall kostnad", "Faktiska timmar", "Tid utfall (h)" ...
 */

import type { CsvRow } from './csv'

export type FieldKey =
  | 'project'
  | 'projectId'
  | 'customer'
  | 'revenue'
  | 'budgetCost'
  | 'actualCost'
  | 'budgetHours'
  | 'actualHours'
  | 'budgetMaterial'
  | 'actualMaterial'
  | 'budgetLabor'
  | 'actualLabor'
  | 'budgetSubcontract'
  | 'actualSubcontract'
  | 'budgetOther'
  | 'actualOther'

export type CostCategoryKey = 'material' | 'labor' | 'subcontract' | 'other'

export interface CostCategoryDef {
  key: CostCategoryKey
  label: string
  budgetField: FieldKey
  actualField: FieldKey
}

/** Valfri uppdelning av kostnaderna. Används för att se var avvikelsen uppstod. */
export const COST_CATEGORIES: CostCategoryDef[] = [
  { key: 'material', label: 'Material', budgetField: 'budgetMaterial', actualField: 'actualMaterial' },
  { key: 'labor', label: 'Arbete', budgetField: 'budgetLabor', actualField: 'actualLabor' },
  { key: 'subcontract', label: 'Underentreprenörer', budgetField: 'budgetSubcontract', actualField: 'actualSubcontract' },
  { key: 'other', label: 'Övrigt', budgetField: 'budgetOther', actualField: 'actualOther' },
]

export interface FieldDef {
  key: FieldKey
  label: string
  description: string
  required: boolean
  numeric: boolean
  group: 'main' | 'category'
}

const CATEGORY_DESCRIPTIONS: Record<CostCategoryKey, string> = {
  material: 'Material och varor',
  labor: 'Egen personal, lönekostnad',
  subcontract: 'Underentreprenörer (UE)',
  other: 'Maskiner, hyror, transporter m.m.',
}

export const FIELDS: FieldDef[] = [
  { key: 'project', label: 'Projekt', description: 'Projektnamn eller benämning', required: false, numeric: false, group: 'main' },
  { key: 'projectId', label: 'Projektnummer', description: 'Används som namn om projektnamn saknas', required: false, numeric: false, group: 'main' },
  { key: 'customer', label: 'Kund', description: 'Beställare (valfritt)', required: false, numeric: false, group: 'main' },
  { key: 'revenue', label: 'Intäkt', description: 'Projektets intäkt / kontraktsvärde inkl. ÄTA, exkl. moms', required: true, numeric: true, group: 'main' },
  { key: 'budgetCost', label: 'Budgeterad kostnad', description: 'Kalkylerad kostnad för projektet', required: true, numeric: true, group: 'main' },
  { key: 'actualCost', label: 'Faktisk kostnad', description: 'Bokförd / upparbetad kostnad', required: true, numeric: true, group: 'main' },
  { key: 'budgetHours', label: 'Budgeterade timmar', description: 'Kalkylerade arbetstimmar (valfritt)', required: false, numeric: true, group: 'main' },
  { key: 'actualHours', label: 'Faktiska timmar', description: 'Rapporterade arbetstimmar (valfritt)', required: false, numeric: true, group: 'main' },
  ...COST_CATEGORIES.flatMap((c): FieldDef[] => [
    { key: c.budgetField, label: `Budget ${c.label.toLowerCase()}`, description: CATEGORY_DESCRIPTIONS[c.key], required: false, numeric: true, group: 'category' },
    { key: c.actualField, label: `Utfall ${c.label.toLowerCase()}`, description: CATEGORY_DESCRIPTIONS[c.key], required: false, numeric: true, group: 'category' },
  ]),
]

export const NUMERIC_FIELDS: FieldKey[] = FIELDS.filter((f) => f.numeric).map((f) => f.key)

export const FIELD_BY_KEY: Record<FieldKey, FieldDef> = Object.fromEntries(
  FIELDS.map((f) => [f.key, f]),
) as Record<FieldKey, FieldDef>

/** Kolumnmappning: fält -> kolumnindex (eller null om fältet saknas). */
export type ColumnMapping = Record<FieldKey, number | null>

export function emptyMapping(): ColumnMapping {
  return {
    project: null,
    projectId: null,
    customer: null,
    revenue: null,
    budgetCost: null,
    actualCost: null,
    budgetHours: null,
    actualHours: null,
    budgetMaterial: null,
    actualMaterial: null,
    budgetLabor: null,
    actualLabor: null,
    budgetSubcontract: null,
    actualSubcontract: null,
    budgetOther: null,
    actualOther: null,
  }
}

/** Kostnadsslag där både budget- och utfallskolumn är valda. */
export function mappedCategories(mapping: ColumnMapping): CostCategoryDef[] {
  return COST_CATEGORIES.filter((c) => mapping[c.budgetField] !== null && mapping[c.actualField] !== null)
}

/** Gemener, utan diakritiska tecken (å->a, ä->a, ö->o, é->e), ord separerade med mellanslag. */
export function normalizeHeader(header: string): string {
  return header
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

interface Keywords {
  /** Matchas som delsträng i det sammanslagna namnet (fångar sammansättningar). */
  long: string[]
  /** Matchas bara som hela ord (korta ord som annars ger falsklarm). */
  short: string[]
}

const KW: Record<string, Keywords> = {
  hours: { long: ['timmar', 'timme', 'hours', 'arbetstid', 'timantal', 'antaltim', 'timbudget', 'timutfall'], short: ['tim', 'h', 'tid', 'hrs', 'hour', 'timm'] },
  cost: { long: ['kostnad', 'kostn', 'utgift', 'cost', 'expense', 'kostnader'], short: ['kost'] },
  budget: { long: ['budget', 'kalkyl', 'planer', 'beraknad', 'estimat', 'estimated', 'offerer', 'planned'], short: ['bud', 'plan', 'kalk', 'est', 'bp'] },
  actual: { long: ['faktisk', 'verklig', 'utfall', 'bokford', 'upparbet', 'actual', 'nedlagd', 'forbruk', 'realiser'], short: ['real', 'utf', 'fakt', 'ack'] },
  revenue: {
    long: ['intakt', 'omsattning', 'fakturer', 'kontrakt', 'ordervarde', 'forsaljning', 'revenue', 'income', 'anbud', 'arvode', 'projektvarde', 'totalpris', 'ordersumma', 'sales'],
    short: ['pris', 'oms'],
  },
  idTok: { long: ['projektnummer', 'projektnr', 'projnr', 'projectid', 'projektid', 'projectno', 'projectnumber'], short: ['nr', 'id', 'nummer', 'no', 'number'] },
  projectTok: { long: ['projekt', 'project', 'benamning', 'arbetsorder', 'objekt'], short: ['namn', 'name', 'proj', 'jobb', 'uppdrag'] },
  notProject: {
    long: ['ledare', 'ansvar', 'chef', 'manager', 'status', 'kategori', 'datum', 'date', 'start', 'slut', 'adress', 'omrade', 'beskrivning'],
    short: ['typ', 'type', 'ort', 'pl', 'stad'],
  },
  material: { long: ['material', 'mtrl', 'varukostnad', 'inkop'], short: ['mat'] },
  labor: {
    long: ['arbetskostnad', 'lonekostnad', 'lonkostnad', 'personalkostnad', 'egenpersonal', 'egetarbete', 'arbete', 'labor', 'labour', 'personal'],
    short: ['lon', 'loner'],
  },
  subcontract: { long: ['underentrepren', 'underlev', 'subcontract', 'entreprenor'], short: ['ue'] },
  otherCost: { long: ['ovrig', 'maskin', 'hyra', 'hyror', 'transport', 'other'], short: [] },
  customer: { long: ['kund', 'bestallare', 'customer', 'client', 'uppdragsgivare'], short: [] },
}

function has(norm: string, kw: Keywords): boolean {
  const tokens = norm.split(' ')
  const joined = tokens.join('')
  return kw.long.some((k) => joined.includes(k)) || kw.short.some((k) => tokens.includes(k))
}

export interface FieldCandidate {
  field: FieldKey
  score: number
}

/** Ger möjliga fält för en kolumnrubrik, med poäng 0–100. */
export function classifyHeader(header: string): FieldCandidate[] {
  const norm = normalizeHeader(header)
  if (norm === '') return []
  const isHours = has(norm, KW.hours)
  const isCost = has(norm, KW.cost)
  const isBudget = has(norm, KW.budget)
  const isActual = has(norm, KW.actual)
  const isRevenue = has(norm, KW.revenue)
  const out: FieldCandidate[] = []

  if (has(norm, KW.customer) && !isCost && !isRevenue) out.push({ field: 'customer', score: 85 })

  // "Timkostnad" är en kostnad, inte timmar – därför kontrolleras kostnad först
  // när namnet innehåller båda men inte ett tydligt timord.
  const hoursWins = isHours && !(isCost && !/timmar|hours|arbetstid/.test(norm.replace(/ /g, '')))

  const category: CostCategoryDef | undefined = hoursWins || isRevenue
    ? undefined
    : has(norm, KW.subcontract)
      ? COST_CATEGORIES[2]
      : has(norm, KW.material)
        ? COST_CATEGORIES[0]
        : has(norm, KW.labor)
          ? COST_CATEGORIES[1]
          : has(norm, KW.otherCost)
            ? COST_CATEGORIES[3]
            : undefined

  if (category) {
    // Kostnadsslag får högre poäng än totalkostnad, så att "Materialkostnad
    // budget" inte tolkas som projektets totala budget.
    if (isBudget && !isActual) out.push({ field: category.budgetField, score: 92 })
    else if (isActual && !isBudget) out.push({ field: category.actualField, score: 92 })
    else out.push({ field: category.actualField, score: 40 }, { field: category.budgetField, score: 15 })
  } else if (hoursWins) {
    if (isBudget && !isActual) out.push({ field: 'budgetHours', score: 90 })
    else if (isActual && !isBudget) out.push({ field: 'actualHours', score: 90 })
    else out.push({ field: 'actualHours', score: 45 }, { field: 'budgetHours', score: 20 })
  } else if (isCost) {
    if (isBudget && !isActual) out.push({ field: 'budgetCost', score: 90 })
    else if (isActual && !isBudget) out.push({ field: 'actualCost', score: 90 })
    else out.push({ field: 'actualCost', score: 45 }, { field: 'budgetCost', score: 20 })
  } else if (isRevenue) {
    out.push({ field: 'revenue', score: isBudget && !isActual ? 70 : 90 })
  }

  if (!category && !isCost && !isRevenue && !hoursWins && !has(norm, KW.notProject)) {
    const projectish = has(norm, KW.projectTok)
    const idish = has(norm, KW.idTok)
    if (idish && (projectish || norm.split(' ').length === 1)) {
      out.push({ field: 'projectId', score: projectish ? 85 : 60 })
    } else if (projectish) {
      out.push({ field: 'project', score: norm === 'projekt' || norm === 'projektnamn' || norm === 'project' ? 95 : 80 })
    }
  }
  return out
}

/** Tilldelar kolumner till fält: högst poäng först, varje kolumn och fält används en gång. */
export function autoMap(headers: string[]): ColumnMapping {
  const mapping = emptyMapping()
  const candidates: { col: number; field: FieldKey; score: number }[] = []
  headers.forEach((h, col) => {
    for (const c of classifyHeader(h)) candidates.push({ col, ...c })
  })
  candidates.sort((a, b) => b.score - a.score || a.col - b.col)
  const usedCols = new Set<number>()
  for (const c of candidates) {
    if (mapping[c.field] !== null || usedCols.has(c.col)) continue
    mapping[c.field] = c.col
    usedCols.add(c.col)
  }
  return mapping
}

export function countMapped(mapping: ColumnMapping): number {
  return Object.values(mapping).filter((v) => v !== null).length
}

/**
 * Hittar rubrikraden. Exporter har ibland rubrik, datum eller företagsnamn på
 * de första raderna innan själva tabellen börjar.
 */
export function detectHeaderRow(rows: CsvRow[], maxScan = 15): number {
  let bestIndex = 0
  let bestScore = 0
  const limit = Math.min(rows.length, maxScan)
  for (let i = 0; i < limit; i++) {
    const mapping = autoMap(rows[i].cells)
    const mapped = countMapped(mapping)
    const numericMapped = NUMERIC_FIELDS.filter((k) => mapping[k] !== null).length
    const score = mapped + numericMapped
    if (mapped >= 2 && score > bestScore) {
      bestScore = score
      bestIndex = i
    }
  }
  return bestIndex
}

export interface MappingProblem {
  field?: FieldKey
  message: string
}

export function validateMapping(mapping: ColumnMapping): MappingProblem[] {
  const problems: MappingProblem[] = []
  if (mapping.project === null && mapping.projectId === null) {
    problems.push({ field: 'project', message: 'Välj vilken kolumn som innehåller projektnamn eller projektnummer.' })
  }
  // Totalkostnad krävs, utom när den kan räknas fram ur kostnadsslagen.
  const hasCategories = mappedCategories(mapping).length > 0
  for (const f of FIELDS) {
    if (!f.required || mapping[f.key] !== null) continue
    if (hasCategories && (f.key === 'budgetCost' || f.key === 'actualCost')) continue
    problems.push({ field: f.key, message: `Välj kolumnen för ${f.label.toLowerCase()}.` })
  }
  const used = new Map<number, FieldKey[]>()
  for (const f of FIELDS) {
    const col = mapping[f.key]
    if (col === null) continue
    used.set(col, [...(used.get(col) ?? []), f.key])
  }
  for (const keys of used.values()) {
    if (keys.length > 1) {
      problems.push({
        message: `Samma kolumn är vald för ${keys.map((k) => FIELD_BY_KEY[k].label.toLowerCase()).join(' och ')}.`,
      })
    }
  }
  if ((mapping.budgetHours === null) !== (mapping.actualHours === null)) {
    problems.push({
      field: mapping.budgetHours === null ? 'budgetHours' : 'actualHours',
      message: 'Välj både budgeterade och faktiska timmar för att kunna jämföra timmar, eller ingen av dem.',
    })
  }
  for (const c of COST_CATEGORIES) {
    if ((mapping[c.budgetField] === null) !== (mapping[c.actualField] === null)) {
      problems.push({
        field: mapping[c.budgetField] === null ? c.budgetField : c.actualField,
        message: `Välj både budget och utfall för ${c.label.toLowerCase()}, eller ingen av dem.`,
      })
    }
  }
  if ((mapping.budgetCost === null) !== (mapping.actualCost === null) && hasCategories) {
    problems.push({
      field: mapping.budgetCost === null ? 'budgetCost' : 'actualCost',
      message: 'Välj både budgeterad och faktisk totalkostnad, eller ingen av dem (då räknas totalen fram ur kostnadsslagen).',
    })
  }
  return problems
}
