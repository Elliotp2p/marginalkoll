/**
 * Tolkning av tal från CSV-celler.
 *
 * Hanterar svenska och internationella format:
 *   "1 234,50"  "1.234,50"  "1,234.50"  "1234.5"  "−1 200 kr"  "(500)"  "12 h"
 *
 * Decimaltecknet bestäms per fil (se detectDecimalSeparator) men värden som
 * innehåller både punkt och komma tolkas alltid entydigt (sista tecknet är
 * decimaltecknet).
 */

export type DecimalSeparator = ',' | '.'

export type ParsedNumber =
  | { kind: 'number'; value: number; note?: string }
  | { kind: 'empty' }
  | { kind: 'invalid'; reason: string }

/** Största belopp vi accepterar – skyddar mot felaktigt tolkade värden. */
const MAX_ABS_VALUE = 1e12

// Vanliga enheter och valutor som kan stå före eller efter talet.
// "tkr" (tusental kronor) tas medvetet INTE bort – det skulle ge fel skala
// utan att användaren märker det. Sådana värden blir ogiltiga i stället.
const UNIT_PATTERN = /^(?:sek|kr|kronor)(?![a-zåäö])\.?|(?<![a-zåäö])(?:sek|kr|kronor|:-|h|tim|timmar|timme)\.?$/i

// Alla sorters mellanslag: vanligt, hårt (NBSP), smalt hårt (NNBSP), tunt m.fl.
const WHITESPACE = /[\s\u00a0\u2007\u2009\u202f]/g

const MINUS_CHARS = /^[-\u2212\u2013\u2012]/

function isValidGrouping(digits: string, sep: string): boolean {
  const parts = digits.split(sep)
  if (parts.length < 2) return false
  if (!/^\d{1,3}$/.test(parts[0])) return false
  return parts.slice(1).every((p) => /^\d{3}$/.test(p))
}

export function parseNumber(raw: string | undefined | null, decimal: DecimalSeparator): ParsedNumber {
  if (raw === undefined || raw === null) return { kind: 'empty' }
  let s = String(raw).trim()
  if (s === '' || s === '-' || s === '\u2013') return { kind: 'empty' }

  const original = s

  // Ta bort enheter, t.ex. "1 200 kr", "SEK 1200", "12 h". Upprepa för "kr :-".
  for (let i = 0; i < 3; i++) {
    const next = s.replace(UNIT_PATTERN, '').trim()
    if (next === s) break
    s = next
  }

  s = s.replace(WHITESPACE, '').replace(/['’]/g, '')
  if (s === '') return { kind: 'invalid', reason: `"${original}" innehåller inget tal` }

  let negative = false
  if (/^\(.*\)$/.test(s)) {
    negative = true
    s = s.slice(1, -1)
  }
  if (MINUS_CHARS.test(s)) {
    negative = !negative
    s = s.slice(1)
  } else if (s.startsWith('+')) {
    s = s.slice(1)
  }
  if (/[-\u2212]$/.test(s)) {
    // Bokföringsformat med minus efter talet, t.ex. "1200-"
    negative = !negative
    s = s.slice(0, -1)
  }

  // Vetenskaplig notation från Excel, t.ex. "1,23E+05"
  let exponent = 0
  const expMatch = s.match(/^(.+?)[eE]([+-]?\d{1,3})$/)
  if (expMatch) {
    s = expMatch[1]
    exponent = Number(expMatch[2])
  }

  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) {
    return { kind: 'invalid', reason: `"${original}" är inte ett giltigt tal` }
  }

  let note: string | undefined
  let normalized: string
  const hasComma = s.includes(',')
  const hasDot = s.includes('.')

  if (hasComma && hasDot) {
    const decimalChar = s.lastIndexOf(',') > s.lastIndexOf('.') ? ',' : '.'
    const groupChar = decimalChar === ',' ? '.' : ','
    const [intPart, fracPart, ...rest] = s.split(decimalChar)
    if (rest.length > 0 || fracPart === '' || !/^\d+$/.test(fracPart)) {
      return { kind: 'invalid', reason: `"${original}" har ett otydligt talformat` }
    }
    if (intPart.includes(groupChar) && !isValidGrouping(intPart, groupChar)) {
      return { kind: 'invalid', reason: `"${original}" har felaktig tusentalsavgränsning` }
    }
    normalized = intPart.split(groupChar).join('') + '.' + fracPart
  } else if (hasComma || hasDot) {
    const sep = hasComma ? ',' : '.'
    const count = s.split(sep).length - 1
    if (sep === decimal) {
      if (count === 1) {
        normalized = s.replace(sep, '.')
      } else if (isValidGrouping(s, sep)) {
        normalized = s.split(sep).join('')
      } else {
        return { kind: 'invalid', reason: `"${original}" har för många decimaltecken` }
      }
    } else if (isValidGrouping(s, sep)) {
      // t.ex. "1.500" i en fil med decimalkomma = 1500
      normalized = s.split(sep).join('')
    } else if (count === 1) {
      // t.ex. "12.5" i en fil med decimalkomma – tolkas som decimaltal
      normalized = s.replace(sep, '.')
      note = `"${original}" tolkades som decimaltal (${normalized.replace('.', ',')})`
    } else {
      return { kind: 'invalid', reason: `"${original}" har ett otydligt talformat` }
    }
  } else {
    normalized = s
  }

  if (normalized.startsWith('.') || normalized.endsWith('.')) {
    return { kind: 'invalid', reason: `"${original}" är inte ett giltigt tal` }
  }

  let value = Number(normalized)
  if (exponent !== 0) value = value * 10 ** exponent
  if (!Number.isFinite(value)) {
    return { kind: 'invalid', reason: `"${original}" är inte ett giltigt tal` }
  }
  if (Math.abs(value) > MAX_ABS_VALUE) {
    return { kind: 'invalid', reason: `"${original}" är orimligt stort` }
  }
  if (negative) value = -value
  if (Object.is(value, -0)) value = 0
  return note ? { kind: 'number', value, note } : { kind: 'number', value }
}

/**
 * Gissar filens decimaltecken utifrån värdena i de numeriska kolumnerna.
 * Ett komma följt av 1–2 siffror i slutet är ett starkt tecken på decimalkomma,
 * motsvarande för punkt. Värden med exakt tre siffror efter tecknet är
 * tvetydiga och räknas inte.
 */
export function detectDecimalSeparator(values: string[], delimiter: string): DecimalSeparator {
  let comma = 0
  let dot = 0
  for (const raw of values) {
    const v = raw.replace(WHITESPACE, '')
    if (/\d,\d{1,2}(?!\d)/.test(v) && !/\.\d{1,2}$/.test(v)) comma++
    if (/\d\.\d{1,2}(?!\d)/.test(v) && !/,\d{1,2}$/.test(v)) dot++
    if (/\d\.\d{3},\d/.test(v)) comma++
    if (/\d,\d{3}\.\d/.test(v)) dot++
  }
  if (comma > dot) return ','
  if (dot > comma) return '.'
  // Oavgjort: semikolon- och tabbseparerade filer kommer nästan alltid från
  // svensk Excel och använder decimalkomma.
  return delimiter === ',' ? '.' : ','
}
