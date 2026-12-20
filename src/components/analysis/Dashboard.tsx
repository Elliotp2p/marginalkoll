import { useMemo, useState } from 'react'
import { companyResult, largestCategoryOverrun, largestOverruns, STATUS_LABELS, THRESHOLDS, type Analysis } from '../../lib/analysis'
import { formatAxisKr, formatHours, formatKr, formatPct, formatPts, pluralize } from '../../lib/format'
import { DownloadDeclinedError } from '../../lib/download'
import type { ImportResult } from '../../lib/importer'
import { buildObservations, buildRecommendations } from '../../lib/insights'
import { parseNumber } from '../../lib/numbers'
import { HBarChart, type ChartRow } from '../charts/HBarChart'
import { Icon } from '../Icon'
import { CategoryPanel } from './CategoryPanel'
import { KpiCard } from './KpiCard'
import { ProjectTable } from './ProjectTable'

interface Props {
  analysis: Analysis
  result: ImportResult
  fileName: string
  isSample: boolean
  onReset: () => void
  onShowImport: () => void
}

const SERIES_PLAN_ACTUAL = [
  { name: 'Budget / plan', className: 'bar--budget' },
  { name: 'Utfall', className: 'bar--actual' },
]

export function Dashboard({ analysis, result, fileName, isSample, onReset, onShowImport }: Props) {
  const { totals: t, projects } = analysis
  const [companyName, setCompanyName] = useState('')
  const [period, setPeriod] = useState('')
  const [overheadsRaw, setOverheadsRaw] = useState('')
  const [pdfState, setPdfState] = useState<'idle' | 'working' | 'error'>('idle')

  const overheadsParsed = parseNumber(overheadsRaw, ',')
  const overheads = overheadsParsed.kind === 'number' && overheadsParsed.value >= 0 ? overheadsParsed.value : null
  const overheadsInvalid = overheadsRaw.trim() !== '' && overheads === null
  const company = overheads !== null ? companyResult(t, overheads) : null

  const observations = useMemo(() => buildObservations(analysis), [analysis])
  const recommendations = useMemo(() => buildRecommendations(analysis), [analysis])
  const topOverruns = useMemo(() => largestOverruns(projects, 5), [projects])

  const comparisonRows: ChartRow[] = [
    { id: 'cost', label: 'Projektkostnader', values: [t.budgetCost, t.actualCost] },
    { id: 'margin', label: 'Projektmarginal', values: [t.plannedMargin, t.actualMargin] },
  ]

  const deviationRows: ChartRow[] = useMemo(
    () =>
      [...projects]
        .sort((a, b) => Math.abs(b.costDeviation) - Math.abs(a.costDeviation))
        .slice(0, 12)
        .sort((a, b) => b.costDeviation - a.costDeviation)
        .map((p) => ({ id: `${p.line}`, label: p.name, sublabel: formatPct(p.costDeviationPct, { sign: true }), values: [p.costDeviation] })),
    [projects],
  )

  const marginRows: ChartRow[] = useMemo(
    () =>
      projects
        .filter((p) => p.marginChangePts !== null)
        .sort((a, b) => (a.marginChangePts as number) - (b.marginChangePts as number))
        .slice(0, 12)
        .map((p) => ({ id: `${p.line}`, label: p.name, values: [p.plannedMarginPct, p.actualMarginPct] })),
    [projects],
  )

  const hoursRows: ChartRow[] = useMemo(
    () =>
      projects
        .filter((p) => p.hoursDeviation !== null)
        .sort((a, b) => (b.hoursDeviation as number) - (a.hoursDeviation as number))
        .slice(0, 12)
        .map((p) => ({ id: `${p.line}`, label: p.name, sublabel: formatPct(p.hoursDeviationPct, { sign: true }), values: [p.budgetHours, p.actualHours] })),
    [projects],
  )

  const createPdf = async () => {
    setPdfState('working')
    try {
      const { downloadReport } = await import('../../lib/pdf')
      await downloadReport(analysis, {
        companyName: companyName.trim() || undefined,
        period: period.trim() || undefined,
        sourceFileName: fileName,
        overheads,
        importStats: result.stats,
      })
      setPdfState('idle')
    } catch (e) {
      setPdfState(e instanceof DownloadDeclinedError ? 'idle' : 'error')
    }
  }

  const deviationTone = t.costDeviation > 0 ? 'negative' : t.costDeviation < 0 ? 'positive' : 'neutral'

  return (
    <div className="dashboard">
      <div className="dashboard__bar">
        <div className="dashboard__meta">
          <Icon name="file" size={18} />
          <span>
            <strong>{fileName}</strong> · {pluralize(t.projectCount, 'projekt', 'projekt')}
            {result.stats.invalid > 0 && (
              <>
                {' · '}
                <button type="button" className="link-button link-button--warning" onClick={onShowImport}>
                  {pluralize(result.stats.invalid, 'rad', 'rader')} med fel räknas inte
                </button>
              </>
            )}
          </span>
        </div>
        <div className="dashboard__actions">
          <button type="button" className="btn btn--ghost btn--sm" onClick={onShowImport}>
            <Icon name="table" size={16} /> Visa importen
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onReset}>
            <Icon name="refresh" size={16} /> Ny fil
          </button>
          <button type="button" className="btn btn--primary btn--sm" onClick={createPdf} disabled={pdfState === 'working'}>
            <Icon name="download" size={16} /> {pdfState === 'working' ? 'Skapar PDF…' : 'Ladda ner PDF-rapport'}
          </button>
        </div>
      </div>

      {pdfState === 'error' && (
        <div className="alert alert--error" role="alert">
          <Icon name="alert" />
          <div>
            <strong>PDF:en kunde inte skapas</strong>
            <p>Försök igen. Om felet kvarstår, prova en annan webbläsare.</p>
          </div>
        </div>
      )}

      {isSample && (
        <div className="alert alert--info">
          <Icon name="info" />
          <div>
            <strong>Ni tittar på exempeldata</strong>
            <p>Tolv påhittade projekt från ett byggföretag. Ladda upp en egen CSV-fil för att se er egen analys – den lämnar inte datorn.</p>
          </div>
          <button type="button" className="btn btn--secondary btn--sm alert__action" onClick={onReset}>
            Ladda upp egen fil
          </button>
        </div>
      )}

      {/* ---------- Nyckeltal ---------- */}
      <section aria-labelledby="kpi-title">
        <h2 id="kpi-title" className="sr-only">
          Nyckeltal
        </h2>
        <div className="kpi-grid">
          <KpiCard label="Omsättning" value={formatKr(t.revenue)} sub={`Projektintäkter, ${pluralize(t.projectCount, 'projekt', 'projekt')}`} />
          <KpiCard label="Budgeterade kostnader" value={formatKr(t.budgetCost)} sub="Enligt kalkyl" />
          <KpiCard label="Faktiska kostnader" value={formatKr(t.actualCost)} sub="Utfall" />
          <KpiCard
            label="Kostnadsavvikelse"
            value={formatKr(t.costDeviation, { sign: true })}
            sub={`${formatPct(t.costDeviationPct, { sign: true })} mot budget`}
            tone={deviationTone}
            hint={t.costDeviation > 0 ? 'Dyrare än budget' : t.costDeviation < 0 ? 'Billigare än budget' : 'Enligt budget'}
          />
          <KpiCard
            label="Total projektmarginal"
            value={formatKr(t.actualMargin)}
            sub={`${formatPct(t.actualMarginPct)} · planerat ${formatPct(t.plannedMarginPct)}`}
            tone={t.actualMargin < 0 ? 'negative' : 'neutral'}
            hint={t.marginChangePts !== null ? `${formatPts(t.marginChangePts)} mot plan` : undefined}
            emphasis
          />
        </div>
      </section>

      {/* ---------- Plan mot utfall + var pengarna tappas ---------- */}
      <div className="dash-grid dash-grid--2">
        <section className="panel" aria-labelledby="plan-title">
          <h2 id="plan-title" className="panel__title">
            Planerat mot faktiskt utfall
          </h2>
          <p className="muted small">Summa för alla projekt.</p>
          <HBarChart
            ariaLabel="Budgeterade och faktiska kostnader samt planerad och faktisk projektmarginal"
            rows={comparisonRows}
            series={SERIES_PLAN_ACTUAL}
            format={(v) => formatKr(v)}
            formatAxis={formatAxisKr}
          />
          <dl className="mini-stats">
            <div>
              <dt>Projekt dyrare än budget</dt>
              <dd>
                {t.overBudgetCount} av {t.projectCount}
              </dd>
            </div>
            <div>
              <dt>Negativ projektmarginal</dt>
              <dd className={t.negativeMarginCount > 0 ? 'text-negative' : ''}>{t.negativeMarginCount}</dd>
            </div>
            {t.hours && (
              <div>
                <dt>Timmar mot budget</dt>
                <dd className={t.hours.deviation > 0 ? 'text-negative' : ''}>
                  {formatHours(t.hours.deviation, { sign: true })} ({formatPct(t.hours.deviationPct, { sign: true })})
                </dd>
              </div>
            )}
          </dl>
          <div className="status-dist">
            <p className="status-dist__title">Projektstatus</p>
            <div className="status-dist__bar" aria-hidden="true">
              {(['critical', 'watch', 'ok'] as const).map((s) =>
                t.statusCounts[s] > 0 ? (
                  <span key={s} className={`status-dist__seg status-dist__seg--${s}`} style={{ flexGrow: t.statusCounts[s] }} />
                ) : null,
              )}
            </div>
            <ul className="status-dist__legend">
              {(['critical', 'watch', 'ok'] as const).map((s) => (
                <li key={s}>
                  <span className={`status status--${s}`}>
                    <Icon name={s === 'ok' ? 'check' : 'alert'} size={14} />
                    {STATUS_LABELS[s]}
                  </span>
                  <strong>{t.statusCounts[s]}</strong>
                  <span className="muted">{formatPct(t.statusCounts[s] / t.projectCount, { digits: 0 })}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="panel" aria-labelledby="loss-title">
          <h2 id="loss-title" className="panel__title">
            Var företaget tappar pengar
          </h2>
          <p className="muted small">
            {t.overrunTotal > 0
              ? `Projekt dyrare än budget, totalt ${formatKr(t.overrunTotal)}. Andel av hela överskridandet.`
              : 'Inget projekt blev dyrare än budget.'}
          </p>
          {topOverruns.length > 0 ? (
            <ol className="loss-list">
              {topOverruns.map((p, i) => {
                const share = t.overrunTotal > 0 ? p.costDeviation / t.overrunTotal : 0
                const cat = largestCategoryOverrun(p)
                return (
                  <li key={p.line}>
                    <span className="loss-list__rank">{i + 1}</span>
                    <div className="loss-list__body">
                      <div className="loss-list__top">
                        <span className="loss-list__name">{p.name}</span>
                        <span className="loss-list__value">{formatKr(p.costDeviation, { sign: true })}</span>
                      </div>
                      <div className="loss-list__bar" aria-hidden="true">
                        <span style={{ width: `${Math.max(share * 100, 1.5)}%` }} />
                      </div>
                      <div className="loss-list__meta">
                        <span>
                          {formatPct(p.costDeviationPct, { sign: true })} mot budget · marginal {formatPct(p.actualMarginPct)}
                        </span>
                        <span>{formatPct(share, { digits: 0 })} av överskridandet</span>
                      </div>
                      {cat && (
                        <div className="loss-list__cat">
                          Mest i {cat.key === 'unallocated' ? 'ej fördelade kostnader' : cat.label.toLowerCase()}: <strong>{formatKr(cat.deviation, { sign: true })}</strong>
                        </div>
                      )}
                    </div>
                  </li>
                )
              })}
            </ol>
          ) : (
            <div className="empty-state">
              <Icon name="check" size={22} />
              <p>Alla projekt landade på eller under budgeterad kostnad.</p>
            </div>
          )}
          {t.underBudgetCount > 0 && (
            <p className="loss-list__footer muted small">
              {pluralize(t.underBudgetCount, 'projekt', 'projekt')} blev billigare än budget, totalt {formatKr(t.underrunTotal)}. Nettoavvikelse:{' '}
              {formatKr(t.costDeviation, { sign: true })}.
            </p>
          )}
        </section>
      </div>

      {/* ---------- Diagram per projekt ---------- */}
      <div className="dash-grid dash-grid--2">
        <section className="panel" aria-labelledby="dev-title">
          <h2 id="dev-title" className="panel__title">
            Kostnadsavvikelse per projekt
          </h2>
          <p className="muted small">
            Faktisk minus budgeterad kostnad.{' '}
            <span className="legend-inline">
              <span className="chart-legend__swatch bar--over" /> dyrare
            </span>{' '}
            <span className="legend-inline">
              <span className="chart-legend__swatch bar--under" /> billigare
            </span>
            {projects.length > 12 && ' · De 12 största avvikelserna.'}
          </p>
          <HBarChart
            ariaLabel="Kostnadsavvikelse per projekt i kronor"
            rows={deviationRows}
            series={[{ name: 'Avvikelse', className: 'bar--over' }]}
            classFor={(v) => (v > 0 ? 'bar--over' : 'bar--under')}
            format={(v) => formatKr(v, { sign: true })}
            formatAxis={formatAxisKr}
          />
        </section>

        <section className="panel" aria-labelledby="margin-title">
          <h2 id="margin-title" className="panel__title">
            Marginal per projekt
          </h2>
          <p className="muted small">
            Planerad mot faktisk projektmarginal i procent. Störst försämring överst{projects.length > 12 ? ', de 12 sämsta' : ''}.
          </p>
          <HBarChart
            ariaLabel="Planerad och faktisk marginal per projekt i procent"
            rows={marginRows}
            series={[
              { name: 'Planerad', className: 'bar--budget' },
              { name: 'Faktisk', className: 'bar--actual' },
            ]}
            format={(v) => formatPct(v)}
            formatAxis={(v) => formatPct(v, { digits: 0 })}
            tooltipExtra={(row) => {
              const p = projects.find((x) => `${x.line}` === row.id)
              return p ? [{ label: 'Förändring', value: formatPts(p.marginChangePts) }] : []
            }}
          />
        </section>
      </div>

      {t.categories.length > 0 && <CategoryPanel totals={t} />}

      {hoursRows.length > 0 ? (
        <section className="panel" aria-labelledby="hours-title">
          <div className="panel__head panel__head--plain">
            <div>
              <h2 id="hours-title" className="panel__title">
                Timmar: budget mot utfall
              </h2>
              <p className="muted small">
                Störst timöverskridande överst{hoursRows.length >= 12 ? ', de 12 största' : ''}. Procent = avvikelse mot timbudget.
              </p>
            </div>
            {t.hours && (
              <div className="hours-total">
                <span>{formatHours(t.hours.actual)}</span>
                <span className="muted small">av budgeterade {formatHours(t.hours.budget)}</span>
              </div>
            )}
          </div>
          <HBarChart
            ariaLabel="Budgeterade och faktiska timmar per projekt"
            rows={hoursRows}
            series={[
              { name: 'Budgeterade timmar', className: 'bar--budget' },
              { name: 'Faktiska timmar', className: 'bar--actual' },
            ]}
            format={(v) => formatHours(v)}
            tooltipExtra={(row) => {
              const p = projects.find((x) => `${x.line}` === row.id)
              return p ? [{ label: 'Avvikelse', value: `${formatHours(p.hoursDeviation, { sign: true })} (${formatPct(p.hoursDeviationPct, { sign: true })})` }] : []
            }}
          />
        </section>
      ) : (
        <div className="alert alert--neutral">
          <Icon name="clock" />
          <div>
            <strong>Inga timmar i filen</strong>
            <p>Lägg till kolumner för budgeterade och faktiska timmar för att se timavvikelser per projekt.</p>
          </div>
        </div>
      )}

      {/* ---------- Observationer ---------- */}
      <div className="dash-grid dash-grid--insights">
        <section className="panel" aria-labelledby="obs-title">
          <h2 id="obs-title" className="panel__title">
            Viktigaste observationerna
          </h2>
          <ul className="insight-list">
            {observations.map((o) => (
              <li key={o.id} className={`insight insight--${o.tone}`}>
                <span className="insight__marker" aria-hidden="true" />
                <div>
                  <h3 className="insight__title">{o.title}</h3>
                  <p>{o.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section className="panel panel--accent" aria-labelledby="rec-title">
          <h2 id="rec-title" className="panel__title">
            Förbättringsområden
          </h2>
          <ol className="rec-list">
            {recommendations.map((r) => (
              <li key={r.id}>
                <h3 className="rec-list__title">{r.title}</h3>
                <p>{r.text}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* ---------- Projekttabell ---------- */}
      <ProjectTable projects={projects} />

      {/* ---------- Resultat och rapport ---------- */}
      <div className="dash-grid dash-grid--2">
        <section className="panel" aria-labelledby="result-title">
          <h2 id="result-title" className="panel__title">
            Projektmarginal är inte vinst
          </h2>
          <p className="muted">
            Projektmarginalen är intäkter minus direkta projektkostnader. Företagets resultat påverkas också av gemensamma
            kostnader – lokaler, fordon, administration, försäljning – samt avskrivningar, räntor och skatt.
          </p>
          <div className="waterfall">
            <div className="waterfall__row">
              <span>Total projektmarginal</span>
              <strong>{formatKr(t.actualMargin)}</strong>
            </div>
            <label className="waterfall__row waterfall__row--input">
              <span>
                Omkostnader för samma period
                <span className="muted small">Valfritt. Hämta från resultaträkningen.</span>
              </span>
              <span className="input-affix">
                <input
                  className={`input input--num${overheadsInvalid ? ' is-invalid' : ''}`}
                  inputMode="decimal"
                  placeholder="0"
                  value={overheadsRaw}
                  onChange={(e) => setOverheadsRaw(e.target.value)}
                  aria-invalid={overheadsInvalid}
                  aria-describedby={overheadsInvalid ? 'overheads-error' : undefined}
                />
                <span>kr</span>
              </span>
            </label>
            {overheadsInvalid && (
              <p id="overheads-error" className="field-error">
                Ange ett belopp, t.ex. 1 500 000.
              </p>
            )}
            <div className="waterfall__row waterfall__row--total">
              <span>Uppskattat rörelseresultat</span>
              <strong className={company && company.operatingResult < 0 ? 'text-negative' : ''}>
                {company ? `${formatKr(company.operatingResult)} (${formatPct(company.operatingResultPct)})` : '–'}
              </strong>
            </div>
          </div>
          <p className="muted small">
            Uppskattningen förutsätter att alla intäkter finns med i filen. Finansiella poster och skatt ingår inte.
          </p>
        </section>

        <section className="panel" aria-labelledby="report-title">
          <h2 id="report-title" className="panel__title">
            PDF-rapport
          </h2>
          <p className="muted">
            Sammanfattning, observationer, förbättringsområden, kostnads- och timavvikelser samt alla projekt. Skapas i
            webbläsaren.
          </p>
          <div className="form-grid form-grid--2">
            <label className="field">
              <span className="field__label">Företagsnamn (valfritt)</span>
              <input className="input" value={companyName} onChange={(e) => setCompanyName(e.target.value)} maxLength={80} />
            </label>
            <label className="field">
              <span className="field__label">Period (valfritt)</span>
              <input className="input" placeholder="t.ex. Helår 2025" value={period} onChange={(e) => setPeriod(e.target.value)} maxLength={60} />
            </label>
          </div>
          {overheads !== null && overheads > 0 && <p className="muted small">Omkostnaderna ovan och uppskattat rörelseresultat tas med i rapporten.</p>}
          <button type="button" className="btn btn--primary" onClick={createPdf} disabled={pdfState === 'working'}>
            <Icon name="report" size={18} /> {pdfState === 'working' ? 'Skapar PDF…' : 'Skapa PDF-rapport'}
          </button>
        </section>
      </div>

      <p className="dashboard__footnote muted small">
        Status: <strong>Kritisk</strong> = negativ projektmarginal, kostnader mer än {THRESHOLDS.criticalCostOverrun * 100} % över budget eller
        marginal minst {THRESHOLDS.criticalMarginDrop} p.e. under plan. <strong>Bevaka</strong> = kostnader mer än{' '}
        {THRESHOLDS.watchCostOverrun * 100} % över budget, marginal minst {THRESHOLDS.watchMarginDrop} p.e. under plan eller timmar mer än{' '}
        {THRESHOLDS.watchHoursOverrun * 100} % över budget. {STATUS_LABELS.ok}: övriga. Totala procentsatser är vägda efter intäkt.
      </p>
    </div>
  )
}
