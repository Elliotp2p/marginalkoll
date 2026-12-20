import { useMemo, useState } from 'react'
import { STATUS_LABELS, type ProjectAnalysis, type ProjectStatus } from '../../lib/analysis'
import { formatHours, formatKr, formatPct, formatPts } from '../../lib/format'
import { Icon } from '../Icon'

type SortKey =
  | 'name'
  | 'status'
  | 'revenue'
  | 'budgetCost'
  | 'actualCost'
  | 'costDeviation'
  | 'costDeviationPct'
  | 'plannedMarginPct'
  | 'actualMarginPct'
  | 'marginChangePts'
  | 'hoursDeviationPct'

const STATUS_RANK: Record<ProjectStatus, number> = { critical: 0, watch: 1, ok: 2 }

const COLUMNS: { key: SortKey; label: string; num?: boolean; hoursOnly?: boolean }[] = [
  { key: 'name', label: 'Projekt' },
  { key: 'status', label: 'Status' },
  { key: 'revenue', label: 'Intäkt', num: true },
  { key: 'budgetCost', label: 'Budg. kostnad', num: true },
  { key: 'actualCost', label: 'Fakt. kostnad', num: true },
  { key: 'costDeviation', label: 'Avvikelse', num: true },
  { key: 'costDeviationPct', label: 'Avv. %', num: true },
  { key: 'plannedMarginPct', label: 'Plan. marg.', num: true },
  { key: 'actualMarginPct', label: 'Fakt. marg.', num: true },
  { key: 'marginChangePts', label: 'Förändring', num: true },
  { key: 'hoursDeviationPct', label: 'Timmar', num: true, hoursOnly: true },
]

function sortValue(p: ProjectAnalysis, key: SortKey): number | string {
  switch (key) {
    case 'name':
      return p.name.toLocaleLowerCase('sv-SE')
    case 'status':
      return STATUS_RANK[p.status]
    default: {
      const v = p[key]
      return v === null ? Number.NEGATIVE_INFINITY : v
    }
  }
}

export function ProjectTable({ projects }: { projects: ProjectAnalysis[] }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'costDeviation', dir: 'desc' })
  const [status, setStatus] = useState<ProjectStatus | 'all'>('all')
  const [query, setQuery] = useState('')
  const hasHours = projects.some((p) => p.hoursDeviation !== null)
  const hasCustomer = projects.some((p) => p.customer)

  const counts = useMemo(() => {
    const c: Record<ProjectStatus, number> = { ok: 0, watch: 0, critical: 0 }
    for (const p of projects) c[p.status]++
    return c
  }, [projects])

  const q = query.trim().toLocaleLowerCase('sv-SE')
  const rows = projects
    .filter(
      (p) =>
        (status === 'all' || p.status === status) &&
        (!q || [p.name, p.projectId, p.customer].some((s) => s?.toLocaleLowerCase('sv-SE').includes(q))),
    )
    .toSorted((a, b) => {
      const av = sortValue(a, sort.key)
      const bv = sortValue(b, sort.key)
      const cmp = typeof av === 'string' && typeof bv === 'string' ? av.localeCompare(bv, 'sv-SE') : (av as number) - (bv as number)
      return sort.dir === 'asc' ? cmp : -cmp
    })

  const toggleSort = (key: SortKey) => {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'name' || key === 'status' ? 'asc' : 'desc' }))
  }

  const columns = COLUMNS.filter((c) => !c.hoursOnly || hasHours)

  return (
    <section className="panel panel--flush" aria-labelledby="projects-title">
      <div className="panel__head">
        <div>
          <h2 id="projects-title" className="panel__title">
            Alla projekt
          </h2>
          <p className="muted small">Klicka på en kolumnrubrik för att sortera.</p>
        </div>
        <div className="table-tools">
          <div className="segmented" role="group" aria-label="Filtrera på status">
            <button type="button" aria-pressed={status === 'all'} onClick={() => setStatus('all')}>
              Alla ({projects.length})
            </button>
            {(['critical', 'watch', 'ok'] as ProjectStatus[]).map((s) => (
              <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)}>
                {STATUS_LABELS[s]} ({counts[s]})
              </button>
            ))}
          </div>
          <label className="search">
            <span className="sr-only">Sök projekt</span>
            <input className="input input--sm" type="search" placeholder="Sök projekt…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
        </div>
      </div>
      <div className="table-wrap">
        <table className="data-table data-table--projects">
          <caption className="sr-only">Alla projekt</caption>
          <thead>
            <tr>
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={`${c.num ? 'num' : ''}${c.key === 'name' ? ' sticky-col' : ''}`}
                  aria-sort={sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  <button type="button" className="sort-button" onClick={() => toggleSort(c.key)}>
                    {c.label}
                    <span className={`sort-button__icon${sort.key === c.key ? ' is-active' : ''}`} aria-hidden="true">
                      {sort.key === c.key ? (sort.dir === 'asc' ? '↑' : '↓') : '↕'}
                    </span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.line}>
                <th scope="row" className="sticky-col cell-project">
                  <span className="cell-project__name">{p.name}</span>
                  {(p.projectId && p.projectId !== p.name) || (hasCustomer && p.customer) ? (
                    <span className="cell-project__meta">{[p.projectId !== p.name ? p.projectId : null, p.customer].filter(Boolean).join(' · ')}</span>
                  ) : null}
                </th>
                <td>
                  <span className={`status status--${p.status}`} title={p.statusReasons.join(', ') || 'Inom gränserna'}>
                    <Icon name={p.status === 'ok' ? 'check' : 'alert'} size={14} />
                    {STATUS_LABELS[p.status]}
                  </span>
                </td>
                <td className="num">{formatKr(p.revenue)}</td>
                <td className="num">{formatKr(p.budgetCost)}</td>
                <td className="num">{formatKr(p.actualCost)}</td>
                <td className={`num ${p.costDeviation > 0 ? 'text-negative' : p.costDeviation < 0 ? 'text-positive' : ''}`}>
                  {formatKr(p.costDeviation, { sign: true })}
                </td>
                <td className={`num ${p.costDeviation > 0 ? 'text-negative' : p.costDeviation < 0 ? 'text-positive' : ''}`}>
                  {formatPct(p.costDeviationPct, { sign: true })}
                </td>
                <td className="num">{formatPct(p.plannedMarginPct)}</td>
                <td className={`num ${p.actualMargin < 0 ? 'text-negative' : ''}`}>{formatPct(p.actualMarginPct)}</td>
                <td className={`num ${p.marginChangePts !== null && p.marginChangePts < 0 ? 'text-negative' : p.marginChangePts !== null && p.marginChangePts > 0 ? 'text-positive' : ''}`}>
                  {formatPts(p.marginChangePts)}
                </td>
                {hasHours && (
                  <td className={`num ${p.hoursDeviation !== null && p.hoursDeviation > 0 ? 'text-negative' : ''}`} title={p.hoursDeviation !== null ? formatHours(p.hoursDeviation, { sign: true }) : 'Timmar saknas'}>
                    {p.hoursDeviation === null ? '–' : formatPct(p.hoursDeviationPct, { sign: true })}
                  </td>
                )}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="empty-cell muted">
                  Inga projekt matchar filtret.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
