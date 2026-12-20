/**
 * "Snygga" axelvärden (1, 2, 2,5 eller 5 gånger en tiopotens) som täcker hela
 * intervallet [min, max]. Första och sista värdet blir diagrammets gränser.
 */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (min === max) return [min, min + 1]
  const span = max - min
  const raw = span / count
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => Math.ceil(max / s) - Math.floor(min / s) <= count + 1) ?? pow * 10
  const start = Math.floor(min / step + 1e-9) * step
  const end = Math.ceil(max / step - 1e-9) * step
  const ticks: number[] = []
  for (let i = 0; start + i * step <= end + step * 1e-9; i++) {
    const v = start + i * step
    ticks.push(Math.abs(v) < step * 1e-9 ? 0 : Number(v.toPrecision(12)))
  }
  return ticks
}
