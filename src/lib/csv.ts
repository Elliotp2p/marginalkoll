/**
 * CSV-läsning utan externa beroenden.
 *
 * - Avkodar UTF-8 (med eller utan BOM) och faller tillbaka på Windows-1252,
 *   som svensk Excel ofta använder för "CSV (semikolonavgränsad)".
 * - Identifierar avgränsare (semikolon, komma, tabb).
 * - Följer RFC 4180: citattecken, dubblerade citattecken och radbrytningar
 *   inuti fält.
 */

export type Delimiter = ';' | ',' | '\t'

export type TextEncodingName = 'utf-8' | 'windows-1252'

export interface DecodedText {
  text: string
  encoding: TextEncodingName
}

export interface CsvRow {
  /** Radnummer i filen (1-baserat), där raden börjar. */
  line: number
  cells: string[]
}

export const DELIMITER_LABELS: Record<Delimiter, string> = {
  ';': 'Semikolon (;)',
  ',': 'Komma (,)',
  '\t': 'Tabb',
}

export function decodeBytes(bytes: Uint8Array): DecodedText {
  let start = 0
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) start = 3
  const body = bytes.subarray(start)
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(body)
    return { text, encoding: 'utf-8' }
  } catch {
    const text = new TextDecoder('windows-1252').decode(body)
    return { text, encoding: 'windows-1252' }
  }
}

/** Räknar avgränsare utanför citattecken på en rad. */
function countOutsideQuotes(line: string, ch: string): number {
  let inQuotes = false
  let n = 0
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"') inQuotes = !inQuotes
    else if (c === ch && !inQuotes) n++
  }
  return n
}

export function detectDelimiter(text: string): Delimiter {
  // Excel kan skriva "sep=;" på första raden.
  const sepHint = text.match(/^sep=(.)\r?\n/i)
  if (sepHint && (sepHint[1] === ';' || sepHint[1] === ',' || sepHint[1] === '\t')) {
    return sepHint[1] as Delimiter
  }

  const lines = text
    .split(/\r\n|\n|\r/)
    .filter((l) => l.trim() !== '')
    .slice(0, 30)
  if (lines.length === 0) return ';'

  const candidates: Delimiter[] = [';', '\t', ',']
  let best: Delimiter = ';'
  let bestScore = -1
  for (const d of candidates) {
    const counts = lines.map((l) => countOutsideQuotes(l, d))
    const nonZero = counts.filter((c) => c > 0)
    if (nonZero.length === 0) continue
    // Den vanligaste antalet avgränsare per rad (typvärde).
    const freq = new Map<number, number>()
    for (const c of nonZero) freq.set(c, (freq.get(c) ?? 0) + 1)
    let mode = 0
    let modeFreq = 0
    for (const [c, f] of freq) {
      if (f > modeFreq || (f === modeFreq && c > mode)) {
        mode = c
        modeFreq = f
      }
    }
    // Poäng: hur många rader som är konsekventa, viktat med antal kolumner.
    const score = (modeFreq / lines.length) * 100 + Math.min(mode, 20)
    if (score > bestScore) {
      bestScore = score
      best = d
    }
  }
  return best
}

export interface ParsedCsv {
  rows: CsvRow[]
  /** Radnummer där ett citattecken öppnades men aldrig stängdes. */
  unterminatedQuoteLine: number | null
}

export function parseCsv(text: string, delimiter: Delimiter): ParsedCsv {
  let src = text
  let lineOffset = 0
  const sepHint = src.match(/^sep=.\r?\n/i)
  if (sepHint) {
    src = src.slice(sepHint[0].length)
    lineOffset = 1
  }

  const rows: CsvRow[] = []
  let cells: string[] = []
  let field = ''
  let inQuotes = false
  let line = 1 + lineOffset
  let rowStartLine = line
  let fieldStarted = false
  let quoteOpenedAt = 0

  const pushField = () => {
    cells.push(field)
    field = ''
    fieldStarted = false
  }
  const pushRow = () => {
    pushField()
    rows.push({ line: rowStartLine, cells })
    cells = []
  }

  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        if (c === '\n') line++
        else if (c === '\r' && src[i + 1] !== '\n') line++
        field += c
      }
      continue
    }

    if (c === '"' && !fieldStarted) {
      inQuotes = true
      quoteOpenedAt = line
      fieldStarted = true
    } else if (c === delimiter) {
      pushField()
    } else if (c === '\r' || c === '\n') {
      if (c === '\r' && src[i + 1] === '\n') i++
      pushRow()
      line++
      rowStartLine = line
    } else {
      field += c
      if (c !== ' ' && c !== '\t') fieldStarted = true
    }
  }
  // Sista raden om filen inte slutar med radbrytning.
  const unterminated = inQuotes
  if (field !== '' || cells.length > 0 || unterminated) pushRow()

  return { rows, unterminatedQuoteLine: unterminated ? quoteOpenedAt : null }
}

export function isEmptyRow(row: CsvRow): boolean {
  return row.cells.every((c) => c.trim() === '')
}
