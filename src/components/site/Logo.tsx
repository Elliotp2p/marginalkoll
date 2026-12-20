export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="7" fill="#0f1b2d" />
      <rect x="8" y="13" width="5" height="11" rx="1.2" fill="#84b9f3" />
      <rect x="15.5" y="8" width="5" height="16" rx="1.2" fill="#ffffff" />
      <path d="M23 21.5h3" stroke="#84b9f3" strokeWidth="2" strokeLinecap="round" />
      <path d="M23 17.5h3" stroke="#84b9f3" strokeWidth="2" strokeLinecap="round" opacity=".55" />
    </svg>
  )
}

export function Logo() {
  return (
    <span className="logo">
      <LogoMark />
      <span className="logo__word">Marginalkoll</span>
    </span>
  )
}
