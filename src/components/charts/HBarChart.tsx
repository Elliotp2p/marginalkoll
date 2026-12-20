import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react'
import { niceTicks } from '../../lib/chart'

export interface ChartSeries {
  name: string
  /** CSS-klass som ger stapeln dess färg, t.ex. "bar--budget". */
  className: string
}

export interface ChartRow {
  id: string
  label: string
  sublabel?: string
  values: (number | null)[]
}

interface Props {
  rows: ChartRow[]
  series: ChartSeries[]
  format: (value: number) => string
  formatAxis?: (value: number) => string
  /** Vilket serieindex som visas som värde vid stapelns slut. */
  labelSeries?: number
  /** Valfri färg per värde (t.ex. rött för överskridande). */
  classFor?: (value: number, seriesIndex: number) => string | undefined
  /** Extra rader i tooltip. */
  tooltipExtra?: (row: ChartRow) => { label: string; value: string }[]
  ariaLabel: string
  valueFormat?: (value: number) => string
}

export function HBarChart({ rows, series, format, formatAxis, labelSeries, classFor, tooltipExtra, ariaLabel, valueFormat }: Props) {
  const id = useId()
  const bodyRef = useRef<HTMLDivElement>(null)
  const axisRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<{ id: string; x: number; y: number } | null>(null)
  // Antal axelvärden anpassas efter tillgänglig bredd så att etiketterna inte krockar.
  const [tickCount, setTickCount] = useState(4)

  useEffect(() => {
    const el = axisRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width
      if (w > 0) setTickCount(Math.max(2, Math.min(5, Math.floor(w / 85))))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const { min, max, ticks } = useMemo(() => {
    const all = rows.flatMap((r) => r.values.filter((v): v is number => v !== null))
    const dataMin = Math.min(0, ...all)
    const dataMax = Math.max(0, ...all)
    // Domänen följer datan (med lite luft) så att staplarna fyller ytan;
    // bara axelvärden inom domänen visas.
    let lo = dataMin < 0 ? dataMin * 1.06 : 0
    let hi = dataMax > 0 ? dataMax * 1.04 : 0
    if (lo === hi) hi = lo + 1
    const t = niceTicks(lo, hi, tickCount).filter((v) => v >= lo - 1e-9 && v <= hi + 1e-9)
    if (t.length === 0) t.push(0)
    lo = Math.min(lo, t[0])
    hi = Math.max(hi, t[t.length - 1])
    return { min: lo, max: hi, ticks: t }
  }, [rows, tickCount])

  const span = max - min
  const pos = (v: number) => ((v - min) / span) * 100
  const zero = pos(0)
  const endSeries = labelSeries ?? series.length - 1
  const fmtValue = valueFormat ?? format

  const showAt = (rowId: string, e: MouseEvent<HTMLDivElement>) => {
    const body = bodyRef.current
    if (!body) return
    const rect = body.getBoundingClientRect()
    setActive({ id: rowId, x: e.clientX - rect.left, y: e.clientY - rect.top })
  }
  const showFocus = (rowId: string, el: HTMLElement) => {
    const body = bodyRef.current
    if (!body) return
    const b = body.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    setActive({ id: rowId, x: r.left - b.left + r.width * 0.6, y: r.top - b.top + r.height / 2 })
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') setActive(null)
  }

  const activeRow = active ? rows.find((r) => r.id === active.id) : null

  return (
    <figure className="hbar" aria-label={ariaLabel}>
      {series.length > 1 && (
        <ul className="chart-legend" aria-label="Förklaring">
          {series.map((s) => (
            <li key={s.name}>
              <span className={`chart-legend__swatch ${s.className}`} aria-hidden="true" />
              {s.name}
            </li>
          ))}
        </ul>
      )}
      <div className="hbar__body" ref={bodyRef} onMouseLeave={() => setActive(null)}>
        <div className="hbar__grid" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className={`hbar__gridline${t === 0 ? ' is-zero' : ''}`} style={{ left: `${pos(t)}%` }} />
          ))}
        </div>
        <ul className="hbar__rows">
          {rows.map((row) => {
            const endValue = row.values[endSeries]
            return (
              <li key={row.id}>
                <div
                  className={`hbar__row${active?.id === row.id ? ' is-active' : ''}`}
                  role="group"
                  tabIndex={0}
                  aria-describedby={active?.id === row.id ? `${id}-tip` : undefined}
                  aria-label={`${row.label}: ${series.map((s, i) => `${s.name} ${row.values[i] === null ? 'saknas' : format(row.values[i] as number)}`).join(', ')}`}
                  onMouseMove={(e) => showAt(row.id, e)}
                  onFocus={(e) => showFocus(row.id, e.currentTarget)}
                  onBlur={() => setActive(null)}
                  onKeyDown={onKey}
                >
                  <div className="hbar__label">
                    <span className="hbar__label-main">{row.label}</span>
                    {row.sublabel && <span className="hbar__label-sub">{row.sublabel}</span>}
                  </div>
                  <div className="hbar__track">
                    {min < 0 && <span className="hbar__zero" style={{ left: `${zero}%` }} aria-hidden="true" />}
                    {row.values.map((v, i) => {
                      if (v === null) return <span key={i} className="hbar__bar-slot" />
                      const left = Math.min(pos(v), zero)
                      const width = Math.max(Math.abs(pos(v) - zero), v === 0 ? 0 : 0.4)
                      const style: CSSProperties = { left: `${left}%`, width: `${width}%` }
                      const cls = classFor?.(v, i) ?? series[i].className
                      return (
                        <span key={i} className="hbar__bar-slot">
                          <span className={`hbar__bar ${cls}${v < 0 ? ' is-negative' : ''}`} style={style} />
                        </span>
                      )
                    })}
                  </div>
                  <div className="hbar__value">{endValue === null || endValue === undefined ? '–' : fmtValue(endValue)}</div>
                </div>
              </li>
            )
          })}
        </ul>
        <div className="hbar__axis" aria-hidden="true" ref={axisRef}>
          {ticks.map((t, i) => (
            <span key={t} style={{ left: `${pos(t)}%` }} className={i === 0 && pos(t) < 8 ? 'is-first' : i === ticks.length - 1 && pos(t) > 92 ? 'is-last' : undefined}>
              {(formatAxis ?? format)(t)}
            </span>
          ))}
        </div>
        {active && activeRow && (
          <div
            id={`${id}-tip`}
            role="tooltip"
            className="chart-tooltip"
            style={{ left: active.x, top: active.y }}
          >
            <div className="chart-tooltip__title">{activeRow.label}</div>
            {series.map((s, i) => (
              <div key={s.name} className="chart-tooltip__row">
                <span className={`chart-legend__swatch ${activeRow.values[i] !== null ? classFor?.(activeRow.values[i] as number, i) ?? s.className : s.className}`} aria-hidden="true" />
                <span>{s.name}</span>
                <strong>{activeRow.values[i] === null ? 'saknas' : format(activeRow.values[i] as number)}</strong>
              </div>
            ))}
            {tooltipExtra?.(activeRow).map((x) => (
              <div key={x.label} className="chart-tooltip__row chart-tooltip__row--extra">
                <span />
                <span>{x.label}</span>
                <strong>{x.value}</strong>
              </div>
            ))}
          </div>
        )}
      </div>
    </figure>
  )
}
