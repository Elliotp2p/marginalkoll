import { Link } from 'react-router-dom'
import { CONTACT_EMAIL, mailtoUrl } from '../../config'
import { Logo } from './Logo'

const YEAR = new Date().getFullYear()

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div className="site-footer__brand">
          <Logo />
          <p>Projektuppföljning för bygg- och hantverksföretag. Budget mot utfall, projekt för projekt.</p>
        </div>
        <nav className="site-footer__nav" aria-label="Sidfot">
          <div>
            <h2 className="site-footer__heading">Produkt</h2>
            <ul>
              <li><Link to="/analys">Analysera projekt</Link></li>
              <li><Link to="/analys?demo=1">Demo med exempeldata</Link></li>
              <li><Link to="/#pilot">Pilot</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="site-footer__heading">Information</h2>
            <ul>
              <li><Link to="/#sakerhet">Säkerhet</Link></li>
              <li><Link to="/integritet">Integritet och datahantering</Link></li>
              <li><Link to="/#fragor">Vanliga frågor</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="site-footer__heading">Kontakt</h2>
            <ul>
              <li><a href={mailtoUrl('Fråga om Marginalkoll')}>{CONTACT_EMAIL}</a></li>
            </ul>
          </div>
        </nav>
      </div>
      <div className="container site-footer__bottom">
        <span>© {YEAR} Marginalkoll</span>
        <span>Era filer analyseras lokalt i webbläsaren och sparas inte.</span>
      </div>
    </footer>
  )
}
