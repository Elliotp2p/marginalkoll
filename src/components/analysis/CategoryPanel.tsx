import type { CategoryTotal, Totals } from '../../lib/analysis'
import { formatAxisKr, formatKr, formatPct } from '../../lib/format'
import { HBarChart, type ChartRow } from '../charts/HBarChart'

const SERIES = [
  { name: 'Budget', className: 'bar--budget' },
  { name: 'Utfall', className: 'bar--actual' },
]

interface Props {
  totals: Totals
}

/** Kostnader per kostnadsslag: diagram budget mot utfall plus tabell med avvikelser. */
export function CategoryPanel({ totals }: Props) {
  const categories = totals.categories
  const rows: ChartRow[] = categories.map((c) => ({
    id: c.key,
    label: c.label,
    sublabel: formatPct(c.deviationPct, { sign: true }),
    values: [c.budget, c.actual],
  }))
  const byKey = new Map(categories.map((c) => [c.key, c]))
  const sumBudget = categories.reduce((s, c) => s + c.budget, 0)
  const sumActual = categories.reduce((s, c) => s + c.actual, 0)
  const hasUnallocated = byKey.has('unallocated')

  return (
    <section className="panel" aria-labelledby="category-title">
      <h2 id="category-title" className="panel__title">
        Kostnadsslag: var avvikelsen uppstod
      </h2>
      <p className="muted small">
        Budget mot utfall för alla projekt. Procent = avvikelse mot kostnadsslagets budget. Andel = kostnadsslagets del av det samlade
        överskridandet.
        {hasUnallocated && ' "Ej fördelat" är skillnaden mellan totalkostnaden och summan av kostnadsslagen i filen.'}
      </p>
      <div className="category-layout">
        <HBarChart
          ariaLabel="Budgeterade och faktiska kostnader per kostnadsslag"
          rows={rows}
          series={SERIES}
          format={(v) => formatKr(v)}
          formatAxis={formatAxisKr}
          tooltipExtra={(row) => {
            const c = byKey.get(row.id as CategoryTotal['key'])
            return c ? [{ label: 'Avvikelse', value: formatKr(c.deviation, { sign: true }) }] : []
          }}
        />
        <div className="table-wrap">
          <table className="data-table data-table--compact">
            <caption className="sr-only">Kostnader per kostnadsslag</caption>
            <thead>
              <tr>
                <th scope="col">Kostnadsslag</th>
                <th scope="col" className="num hide-sm">
                  Budget
                </th>
                <th scope="col" className="num hide-sm">
                  Utfall
                </th>
                <th scope="col" className="num">
                  Avvikelse
                </th>
                <th scope="col" className="num">
                  Andel
                </th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.key}>
                  <th scope="row">{c.label}</th>
                  <td className="num hide-sm">{formatKr(c.budget)}</td>
                  <td className="num hide-sm">{formatKr(c.actual)}</td>
                  <td className={`num ${c.deviation > 0.5 ? 'text-negative' : c.deviation < -0.5 ? 'text-positive' : ''}`}>
                    {formatKr(c.deviation, { sign: true })}
                    <span className="cell-sub">{formatPct(c.deviationPct, { sign: true })}</span>
                  </td>
                  <td className="num">{c.shareOfOverrun !== null ? formatPct(c.shareOfOverrun, { digits: 0 }) : '–'}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Totalt</th>
                <td className="num hide-sm">{formatKr(sumBudget)}</td>
                <td className="num hide-sm">{formatKr(sumActual)}</td>
                <td className={`num ${sumActual - sumBudget > 0.5 ? 'text-negative' : ''}`}>{formatKr(sumActual - sumBudget, { sign: true })}</td>
                <td className="num" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </section>
  )
}
