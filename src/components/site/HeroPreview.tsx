import { sampleAnalysis } from '../../content/sample'
import { largestDeviations, STATUS_LABELS } from '../../lib/analysis'
import { formatKr, formatKrCompact, formatPct, formatPts } from '../../lib/format'

/** Förhandsvisning av produkten, beräknad från exempeldatan (inte en bild). */
export function HeroPreview() {
  const { totals: t, projects } = sampleAnalysis
  const rows = largestDeviations(projects, 5).sort((a, b) => b.costDeviation - a.costDeviation)
  const lo = Math.min(0, ...rows.map((p) => p.costDeviation))
  const hi = Math.max(0, ...rows.map((p) => p.costDeviation))
  const pos = (v: number) => ((v - lo) / (hi - lo || 1)) * 100

  return (
    <div className="preview-card" aria-label="Exempel på analys med påhittade projekt" role="img">
      <div className="preview-card__bar">
        <span className="preview-card__dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span>Projektanalys · exempeldata</span>
      </div>
      <div className="preview-card__body">
        <div className="preview-card__kpis">
          <div>
            <span className="pc-label">Omsättning</span>
            <span className="pc-value">{formatKrCompact(t.revenue)}</span>
          </div>
          <div>
            <span className="pc-label">Kostnadsavvikelse</span>
            <span className="pc-value pc-value--neg">{t.costDeviation > 0 ? '+' : ''}{formatKrCompact(t.costDeviation)}</span>
          </div>
          <div>
            <span className="pc-label">Projektmarginal</span>
            <span className="pc-value">{formatPct(t.actualMarginPct)}</span>
            <span className="pc-sub">plan {formatPct(t.plannedMarginPct)} · {formatPts(t.marginChangePts)}</span>
          </div>
        </div>
        <p className="pc-section">Största avvikelser mot budget</p>
        <ul className="pc-bars">
          {rows.map((p) => {
            const left = Math.min(pos(0), pos(p.costDeviation))
            const width = Math.abs(pos(p.costDeviation) - pos(0))
            return (
              <li key={p.line}>
                <span className="pc-bars__name">{p.name}</span>
                <span className="pc-bars__track">
                  <span
                    className={`pc-bars__bar ${p.costDeviation > 0 ? 'is-over' : 'is-under'}`}
                    style={{ left: `${left}%`, width: `${width}%` }}
                  />
                </span>
                <span className="pc-bars__value">{formatKr(p.costDeviation, { sign: true })}</span>
              </li>
            )
          })}
        </ul>
        <div className="pc-status">
          <span className="status status--critical">{t.statusCounts.critical} {STATUS_LABELS.critical.toLowerCase()}</span>
          <span className="status status--watch">{t.statusCounts.watch} bevaka</span>
          <span className="status status--ok">{t.statusCounts.ok} enligt plan</span>
        </div>
      </div>
    </div>
  )
}
