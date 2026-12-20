const STEPS = [
  { key: 'upload', label: 'Ladda upp' },
  { key: 'preview', label: 'Granska' },
  { key: 'result', label: 'Resultat' },
] as const

export function Stepper({ current }: { current: (typeof STEPS)[number]['key'] }) {
  const index = STEPS.findIndex((s) => s.key === current)
  return (
    <ol className="stepper" aria-label="Steg">
      {STEPS.map((s, i) => (
        <li
          key={s.key}
          className={`stepper__step${i < index ? ' is-done' : ''}${i === index ? ' is-current' : ''}`}
          aria-current={i === index ? 'step' : undefined}
        >
          <span className="stepper__num" aria-hidden="true">
            {i < index ? '✓' : i + 1}
          </span>
          <span className="stepper__label">{s.label}</span>
        </li>
      ))}
    </ol>
  )
}
