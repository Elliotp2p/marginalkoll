import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Logo } from './Logo'

const NAV = [
  { to: '/#sa-fungerar-det', label: 'Så fungerar det' },
  { to: '/#demo', label: 'Demo' },
  { to: '/#pilot', label: 'Pilot' },
  { to: '/#sakerhet', label: 'Säkerhet' },
  { to: '/#kontakt', label: 'Kontakt' },
]

export function SiteHeader() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const close = () => setOpen(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    document.body.classList.add('no-scroll')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('no-scroll')
    }
  }, [open])

  return (
    <header className={`site-header${scrolled ? ' is-scrolled' : ''}${open ? ' is-open' : ''}`}>
      <div className="container site-header__inner">
        <Link to="/" className="site-header__brand" aria-label="Marginalkoll, till startsidan" onClick={close}>
          <Logo />
        </Link>
        <nav className="site-nav" aria-label="Huvudmeny">
          <ul id="huvudmeny" className="site-nav__list">
            {NAV.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="site-nav__link" onClick={close}>
                  {item.label}
                </Link>
              </li>
            ))}
            <li className="site-nav__cta-mobile">
              <NavLink to="/analys" className="btn btn--primary btn--block" onClick={close}>
                Analysera era projekt
              </NavLink>
            </li>
          </ul>
        </nav>
        <div className="site-header__actions">
          <NavLink to="/analys" className="btn btn--primary btn--sm site-header__cta">
            Analysera projekt
          </NavLink>
          <button
            type="button"
            className="menu-toggle"
            aria-expanded={open}
            aria-controls="huvudmeny"
            onClick={() => setOpen((o) => !o)}
          >
            <span className="sr-only">{open ? 'Stäng meny' : 'Öppna meny'}</span>
            <span className="menu-toggle__bar menu-toggle__bar--top" />
            <span className="menu-toggle__bar menu-toggle__bar--bottom" />
          </button>
        </div>
      </div>
    </header>
  )
}
