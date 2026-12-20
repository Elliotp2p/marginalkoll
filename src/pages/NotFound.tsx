import { Link } from 'react-router-dom'

export function NotFound() {
  return (
    <section className="section">
      <div className="container narrow">
        <p className="eyebrow">404</p>
        <h1 className="section-title">Sidan finns inte</h1>
        <p className="section-lead">Länken kan vara fel eller sidan flyttad.</p>
        <Link to="/" className="btn btn--primary">
          Till startsidan
        </Link>
      </div>
    </section>
  )
}
