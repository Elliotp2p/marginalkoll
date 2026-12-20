interface Props {
  label: string
  value: string
  sub?: string
  hint?: string
  tone?: 'negative' | 'positive' | 'neutral'
  emphasis?: boolean
}

export function KpiCard({ label, value, sub, hint, tone = 'neutral', emphasis }: Props) {
  return (
    <div className={`kpi kpi--${tone}${emphasis ? ' kpi--emphasis' : ''}`}>
      <p className="kpi__label">{label}</p>
      <p className="kpi__value">{value}</p>
      {sub && <p className="kpi__sub">{sub}</p>}
      {hint && <p className={`kpi__hint kpi__hint--${tone}`}>{hint}</p>}
    </div>
  )
}
