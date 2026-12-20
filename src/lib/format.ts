/** Svensk formatering av belopp, procent och timmar. */

const kr0 = new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 0 })
const num1 = new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 1, minimumFractionDigits: 1 })
const num0 = new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 0 })
const compact = new Intl.NumberFormat('sv-SE', { notation: 'compact', maximumFractionDigits: 1 })

/** Intl använder U+2212 (minus) och hårda mellanslag; vi behåller dem på skärm. */
export function formatKr(value: number, opts: { sign?: boolean } = {}): string {
  const rounded = Math.round(value)
  const s = kr0.format(Object.is(rounded, -0) ? 0 : rounded)
  const prefix = opts.sign && rounded > 0 ? '+' : ''
  return `${prefix}${s} kr`
}

export function formatKrCompact(value: number): string {
  if (Math.abs(value) < 10_000) return formatKr(value)
  const abs = Math.abs(value)
  const sign = value < 0 ? '\u2212' : ''
  if (abs >= 1_000_000) return `${sign}${num1.format(abs / 1_000_000)} mkr`
  return `${sign}${num0.format(abs / 1000)} tkr`
}

export function formatAxisKr(value: number): string {
  if (value === 0) return '0'
  const abs = Math.abs(value)
  const sign = value < 0 ? '\u2212' : ''
  if (abs >= 1_000_000) return `${sign}${num1.format(abs / 1_000_000).replace(/,0$/, '')} mkr`
  if (abs >= 1000) return `${sign}${num0.format(abs / 1000)} tkr`
  return `${sign}${num0.format(abs)}`
}

export function formatPct(value: number | null, opts: { sign?: boolean; digits?: number } = {}): string {
  if (value === null || !Number.isFinite(value)) return '–'
  const digits = opts.digits ?? 1
  const f = new Intl.NumberFormat('sv-SE', { maximumFractionDigits: digits, minimumFractionDigits: digits })
  const pct = value * 100
  const rounded = Number(pct.toFixed(digits))
  const prefix = opts.sign && rounded > 0 ? '+' : ''
  return `${prefix}${f.format(Object.is(rounded, -0) ? 0 : rounded)} %`
}

/** Procentenheter, t.ex. "−2,4 p.e." */
export function formatPts(value: number | null, opts: { sign?: boolean } = { sign: true }): string {
  if (value === null || !Number.isFinite(value)) return '–'
  const rounded = Number(value.toFixed(1))
  const prefix = opts.sign && rounded > 0 ? '+' : ''
  return `${prefix}${num1.format(Object.is(rounded, -0) ? 0 : rounded)} p.e.`
}

export function formatHours(value: number | null, opts: { sign?: boolean } = {}): string {
  if (value === null || !Number.isFinite(value)) return '–'
  const rounded = Math.round(value)
  const prefix = opts.sign && rounded > 0 ? '+' : ''
  return `${prefix}${num0.format(Object.is(rounded, -0) ? 0 : rounded)} h`
}

export function formatInt(value: number): string {
  return num0.format(value)
}

export function formatCompact(value: number): string {
  return compact.format(value)
}

/** Text som säkert kan skrivas med PDF-standardtypsnitt (WinAnsi). */
export function pdfSafe(text: string): string {
  return text
    .replace(/\u2212/g, '-')
    .replace(/[\u202f\u2009\u2007]/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u2192/g, '->')
}

export function pluralize(n: number, one: string, many: string): string {
  return `${formatInt(n)} ${n === 1 ? one : many}`
}

export function joinSv(items: string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} och ${items[items.length - 1]}`
}
