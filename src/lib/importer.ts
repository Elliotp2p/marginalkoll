/**
 * Från fil till validerade projektrader.
 *
 * Grundprincip: ingen rad försvinner utan förklaring. Varje rad i filen
 * hamnar i exakt en av kategorierna importerad, tom, summarad eller felaktig,
 * och alla utom tomma rader får ett meddelande som visas för användaren.
 */

import { decodeBytes, detectDelimiter, isEmptyRow, parseCsv, type CsvRow, type Delimiter, type TextEncodingName } from './csv'
import {
  autoMap,
  detectHeaderRow,
  FIELD_BY_KEY,
  mappedCategories,
  normalizeHeader,
  NUMERIC_FIELDS,
  validateMapping,
  type ColumnMapping,
  type CostCategoryKey,
  type FieldKey,
} from './columns'
import { formatKr } from './format'
import { detectDecimalSeparator, parseNumber, type DecimalSeparator } from './numbers'

export const MAX_FILE_BYTES = 10 * 1024 * 1024
export const MAX_DATA_ROWS = 10_000
export const ACCEPTED_EXTENSIONS = ['.csv', '.txt', '.tsv']

/** Kostnadsslag, plus "Ej fördelat" för skillnad mot totalkostnaden. */
export type CategoryKey = CostCategoryKey | 'unallocated'

export interface CategoryAmount {
  key: CategoryKey
  budget: number
  actual: number
}

export interface ProjectRow {
  /** Radnummer i källfilen. */
  line: number
  name: string
  projectId: string | null
  customer: string | null
  revenue: number
  budgetCost: number
  actualCost: number
  budgetHours: number | null
  actualHours: number | null
  /** Kostnader per kostnadsslag. Tom lista om filen saknar kostnadsslag. */
  categories: CategoryAmount[]
}

export type IssueSeverity = 'error' | 'warning' | 'info'

export interface ImportIssue {
  line: number | null
  severity: IssueSeverity
  field?: FieldKey
  message: string
}

export type RowStatus = 'ok' | 'warning' | 'error' | 'summary' | 'empty'

export interface RowOutcome {
  line: number
  cells: string[]
  status: RowStatus
  project: ProjectRow | null
  messages: string[]
}

export interface ImportDraft {
  fileName: string
  encoding: TextEncodingName
  delimiter: Delimiter
  decimal: DecimalSeparator
  rows: CsvRow[]
  headerRowIndex: number
  mapping: ColumnMapping
  /** Problem på filnivå som gör att filen inte kan läsas alls. */
  fatal: string | null
  /** Varningar på filnivå. */
  fileWarnings: string[]
}

export interface ImportResult {
  projects: ProjectRow[]
  outcomes: RowOutcome[]
  issues: ImportIssue[]
  stats: {
    dataRows: number
    imported: number
    withWarnings: number
    invalid: number
    summary: number
    empty: number
  }
}

export class FileValidationError extends Error {}

export function checkFileMeta(name: string, size: number): void {
  const lower = name.toLowerCase()
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.numbers')) {
    throw new FileValidationError(
      'Excel-filer (.xlsx) kan inte läsas direkt. Öppna filen i Excel och välj Arkiv → Spara som → "CSV UTF-8" eller "CSV (semikolonavgränsad)".',
    )
  }
  if (!ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    throw new FileValidationError('Filen måste vara en CSV-fil (.csv). Spara exporten som CSV och försök igen.')
  }
  if (size === 0) throw new FileValidationError('Filen är tom.')
  if (size > MAX_FILE_BYTES) {
    throw new FileValidationError(`Filen är för stor (${(size / 1024 / 1024).toFixed(1)} MB). Maxstorlek är 10 MB.`)
  }
}

/** Läser filen lokalt i webbläsaren. Inget skickas över nätverket. */
export function readFileBytes(file: File): Promise<Uint8Array> {
  checkFileMeta(file.name, file.size)
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new FileValidationError('Filen kunde inte läsas. Kontrollera att den inte är öppen i ett annat program.'))
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer))
    reader.readAsArrayBuffer(file)
  })
}

function looksBinary(text: string): boolean {
  const sample = text.slice(0, 2000)
  if (sample.startsWith('PK')) return true // zip, t.ex. xlsx
  // eslint-disable-next-line no-control-regex
  const ctrl = sample.match(/[\u0000-\u0008\u000e-\u001f]/g)
  return !!ctrl && ctrl.length > 5
}

export function createDraft(
  fileName: string,
  input: Uint8Array | string,
  overrides: Partial<Pick<ImportDraft, 'delimiter' | 'decimal' | 'headerRowIndex'>> = {},
): ImportDraft {
  const decoded = typeof input === 'string' ? { text: input.replace(/^\ufeff/, ''), encoding: 'utf-8' as const } : decodeBytes(input)
  const base: ImportDraft = {
    fileName,
    encoding: decoded.encoding,
    delimiter: ';',
    decimal: ',',
    rows: [],
    headerRowIndex: 0,
    mapping: autoMap([]),
    fatal: null,
    fileWarnings: [],
  }

  if (looksBinary(decoded.text)) {
    return { ...base, fatal: 'Filen verkar inte vara en textfil. Om det är en Excel-fil: spara den som CSV först.' }
  }
  if (decoded.text.trim() === '') return { ...base, fatal: 'Filen innehåller ingen data.' }

  const delimiter = overrides.delimiter ?? detectDelimiter(decoded.text)
  const parsed = parseCsv(decoded.text, delimiter)
  const rows = parsed.rows
  const fileWarnings: string[] = []
  if (parsed.unterminatedQuoteLine !== null) {
    fileWarnings.push(
      `Ett citattecken på rad ${parsed.unterminatedQuoteLine} stängs aldrig. Resten av filen kan ha lästs som en enda cell – kontrollera exporten.`,
    )
  }

  const headerRowIndex = Math.min(overrides.headerRowIndex ?? detectHeaderRow(rows), Math.max(rows.length - 1, 0))
  const headers = rows[headerRowIndex]?.cells ?? []
  const mapping = autoMap(headers)

  const dataRows = rows.slice(headerRowIndex + 1)
  if (dataRows.filter((r) => !isEmptyRow(r)).length > MAX_DATA_ROWS) {
    return {
      ...base,
      delimiter,
      rows,
      headerRowIndex,
      mapping,
      fatal: `Filen har fler än ${MAX_DATA_ROWS.toLocaleString('sv-SE')} rader. Dela upp den eller exportera en summering per projekt.`,
    }
  }

  const numericSamples: string[] = []
  for (const key of NUMERIC_FIELDS) {
    const col = mapping[key]
    if (col === null) continue
    for (const r of dataRows.slice(0, 500)) {
      const v = r.cells[col]
      if (v && v.trim() !== '') numericSamples.push(v)
    }
  }
  const decimal = overrides.decimal ?? detectDecimalSeparator(numericSamples, delimiter)

  if (headers.length <= 1) {
    fileWarnings.push('Bara en kolumn hittades. Kontrollera att rätt avgränsare är vald.')
  }

  return { ...base, delimiter, decimal, rows, headerRowIndex, mapping, fileWarnings }
}

export function getHeaders(draft: ImportDraft): string[] {
  return draft.rows[draft.headerRowIndex]?.cells.map((c) => c.trim()) ?? []
}

const SUMMARY_NAMES = new Set(['summa', 'totalt', 'total', 'totaler', 'summering', 'sum', 'totalsumma', 'summa totalt', 'grand total', 'delsumma'])

function isSummaryName(name: string): boolean {
  const n = normalizeHeader(name)
  return SUMMARY_NAMES.has(n) || /^(summa|totalt|total|delsumma)\b/.test(n)
}

/** Avrundar till hela ören. */
function roundKr(n: number): number {
  return Math.round(n * 100) / 100
}

function cell(row: CsvRow, col: number | null): string {
  if (col === null) return ''
  return (row.cells[col] ?? '').trim()
}

export function buildProjects(draft: ImportDraft, mapping: ColumnMapping = draft.mapping): ImportResult {
  const outcomes: RowOutcome[] = []
  const issues: ImportIssue[] = []
  const projects: ProjectRow[] = []
  const stats = { dataRows: 0, imported: 0, withWarnings: 0, invalid: 0, summary: 0, empty: 0 }

  if (draft.fatal) {
    issues.push({ line: null, severity: 'error', message: draft.fatal })
    return { projects, outcomes, issues, stats }
  }
  for (const w of draft.fileWarnings) issues.push({ line: null, severity: 'warning', message: w })

  const mappingProblems = validateMapping(mapping)
  if (mappingProblems.length > 0) {
    for (const p of mappingProblems) issues.push({ line: null, severity: 'error', field: p.field, message: p.message })
    return { projects, outcomes, issues, stats }
  }

  const headerWidth = draft.rows[draft.headerRowIndex]?.cells.length ?? 0
  const categoryDefs = mappedCategories(mapping)
  const seen = new Map<string, number>()

  for (const row of draft.rows.slice(draft.headerRowIndex + 1)) {
    if (isEmptyRow(row)) {
      stats.empty++
      outcomes.push({ line: row.line, cells: row.cells, status: 'empty', project: null, messages: [] })
      continue
    }
    stats.dataRows++
    const errors: string[] = []
    const warnings: string[] = []
    const addError = (msg: string, field?: FieldKey) => {
      errors.push(msg)
      issues.push({ line: row.line, severity: 'error', field, message: msg })
    }
    const addWarning = (msg: string, field?: FieldKey) => {
      warnings.push(msg)
      issues.push({ line: row.line, severity: 'warning', field, message: msg })
    }

    const name = cell(row, mapping.project)
    const projectId = cell(row, mapping.projectId)
    const displayName = name || projectId

    if (displayName && isSummaryName(displayName)) {
      stats.summary++
      const msg = `Raden "${displayName}" ser ut att vara en summarad och räknas inte som ett projekt (summor beräknas automatiskt).`
      issues.push({ line: row.line, severity: 'info', message: msg })
      outcomes.push({ line: row.line, cells: row.cells, status: 'summary', project: null, messages: [msg] })
      continue
    }

    if (!displayName) addError('Projektnamn/projektnummer saknas.', 'project')

    if (headerWidth > 1 && row.cells.length !== headerWidth && row.cells.length > 1) {
      addWarning(
        `Raden har ${row.cells.length} kolumner men rubrikraden har ${headerWidth}. Kontrollera att värdena hamnat i rätt kolumn.`,
      )
    }

    const readNumber = (key: FieldKey, required: boolean): number | null => {
      const raw = cell(row, mapping[key])
      const label = FIELD_BY_KEY[key].label
      const parsed = parseNumber(raw, draft.decimal)
      if (parsed.kind === 'empty') {
        if (required) addError(`${label} saknas.`, key)
        return null
      }
      if (parsed.kind === 'invalid') {
        addError(`${label}: ${parsed.reason}.`, key)
        return null
      }
      if (parsed.note) addWarning(`${label}: ${parsed.note}.`, key)
      return parsed.value
    }

    const revenue = readNumber('revenue', true)
    const hasTotals = mapping.budgetCost !== null && mapping.actualCost !== null
    let budgetCost = hasTotals ? readNumber('budgetCost', true) : null
    let actualCost = hasTotals ? readNumber('actualCost', true) : null

    // Kostnadsslag: tom cell = 0 kr, ogiltigt värde = fel.
    const categories: CategoryAmount[] = []
    let anyCategoryValue = false
    for (const c of categoryDefs) {
      const b = readNumber(c.budgetField, false)
      const a = readNumber(c.actualField, false)
      if (b !== null || a !== null) anyCategoryValue = true
      if ((b ?? 0) < 0 || (a ?? 0) < 0) addWarning(`${c.label}: negativt belopp.`, (b ?? 0) < 0 ? c.budgetField : c.actualField)
      categories.push({ key: c.key, budget: b ?? 0, actual: a ?? 0 })
    }
    if (categoryDefs.length > 0) {
      const sumBudget = roundKr(categories.reduce((s, c) => s + c.budget, 0))
      const sumActual = roundKr(categories.reduce((s, c) => s + c.actual, 0))
      if (!hasTotals) {
        if (!anyCategoryValue) addError('Inga kostnader angivna i kostnadsslagen.')
        budgetCost = sumBudget
        actualCost = sumActual
      } else if (budgetCost !== null && actualCost !== null) {
        const diffBudget = roundKr(budgetCost - sumBudget)
        const diffActual = roundKr(actualCost - sumActual)
        const tolerance = (total: number) => Math.max(1, Math.abs(total) * 0.005)
        if (Math.abs(diffBudget) > tolerance(budgetCost)) {
          addWarning(
            `Kostnadsslagen summerar till ${formatKr(sumBudget)} men budgeterad kostnad är ${formatKr(budgetCost)}. Skillnaden visas som "Ej fördelat".`,
            'budgetCost',
          )
        }
        if (Math.abs(diffActual) > tolerance(actualCost)) {
          addWarning(
            `Kostnadsslagen summerar till ${formatKr(sumActual)} men faktisk kostnad är ${formatKr(actualCost)}. Skillnaden visas som "Ej fördelat".`,
            'actualCost',
          )
        }
        if (diffBudget !== 0 || diffActual !== 0) categories.push({ key: 'unallocated', budget: diffBudget, actual: diffActual })
      }
    }
    const hasHours = mapping.budgetHours !== null && mapping.actualHours !== null
    let budgetHours = hasHours ? readNumber('budgetHours', false) : null
    let actualHours = hasHours ? readNumber('actualHours', false) : null

    if (revenue !== null && revenue < 0) addWarning('Intäkten är negativ (kreditering?). Marginal i procent blir missvisande.', 'revenue')
    if (revenue === 0) addWarning('Intäkten är 0 kr – marginal i procent kan inte beräknas för projektet.', 'revenue')
    if (budgetCost !== null && budgetCost < 0) addWarning('Budgeterad kostnad är negativ.', 'budgetCost')
    if (actualCost !== null && actualCost < 0) addWarning('Faktisk kostnad är negativ.', 'actualCost')
    if (actualCost === 0 && budgetCost !== null && budgetCost > 0) {
      addWarning('Faktisk kostnad är 0 kr. Har projektet startat och är kostnaderna bokförda?', 'actualCost')
    }
    if (budgetHours !== null && budgetHours < 0) {
      addError('Budgeterade timmar kan inte vara negativa.', 'budgetHours')
      budgetHours = null
    }
    if (actualHours !== null && actualHours < 0) {
      addError('Faktiska timmar kan inte vara negativa.', 'actualHours')
      actualHours = null
    }
    if (hasHours && errors.length === 0 && (budgetHours === null) !== (actualHours === null)) {
      addWarning(
        budgetHours === null
          ? 'Budgeterade timmar saknas – timavvikelse beräknas inte för projektet.'
          : 'Faktiska timmar saknas – timavvikelse beräknas inte för projektet.',
      )
      budgetHours = null
      actualHours = null
    }

    if (errors.length > 0 || revenue === null || budgetCost === null || actualCost === null) {
      stats.invalid++
      outcomes.push({ line: row.line, cells: row.cells, status: 'error', project: null, messages: [...errors, ...warnings] })
      continue
    }

    const key = normalizeHeader(projectId || name)
    const firstLine = seen.get(key)
    if (firstLine !== undefined) {
      addWarning(`Projektet "${displayName}" finns redan på rad ${firstLine}. Båda raderna räknas – kontrollera att det inte är en dubblett.`)
    } else {
      seen.set(key, row.line)
    }

    const project: ProjectRow = {
      line: row.line,
      name: displayName,
      projectId: projectId || null,
      customer: cell(row, mapping.customer) || null,
      revenue,
      budgetCost,
      actualCost,
      budgetHours,
      actualHours,
      categories,
    }
    projects.push(project)
    stats.imported++
    if (warnings.length > 0) stats.withWarnings++
    outcomes.push({ line: row.line, cells: row.cells, status: warnings.length > 0 ? 'warning' : 'ok', project, messages: warnings })
  }

  if (stats.dataRows === 0) {
    issues.push({ line: null, severity: 'error', message: 'Filen innehåller inga datarader under rubrikraden.' })
  } else if (projects.length === 0) {
    issues.push({ line: null, severity: 'error', message: 'Ingen rad kunde importeras. Kontrollera kolumnvalen och decimaltecknet.' })
  }

  return { projects, outcomes, issues, stats }
}
