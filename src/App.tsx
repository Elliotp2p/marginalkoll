import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { SiteFooter } from './components/site/SiteFooter'
import { SiteHeader } from './components/site/SiteHeader'
import { Landing } from './pages/Landing'
import { NotFound } from './pages/NotFound'
import { Privacy } from './pages/Privacy'

// Analysverktyget laddas först när det behövs, så att startsidan blir snabb.
const AnalysisPage = lazy(() => import('./pages/AnalysisPage'))

const TITLES: Record<string, string> = {
  '/': 'Marginalkoll – se vilka projekt som tappar marginal',
  '/analys': 'Analysera projekt – Marginalkoll',
  '/integritet': 'Integritet och datahantering – Marginalkoll',
}

function ScrollManager() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    document.title = TITLES[pathname] ?? 'Marginalkoll'
    if (hash) {
      const el = document.getElementById(decodeURIComponent(hash.slice(1)))
      if (el) {
        el.scrollIntoView()
        return
      }
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

export default function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        Hoppa till innehållet
      </a>
      <ScrollManager />
      <SiteHeader />
      <main id="main">
        <Suspense fallback={<div className="page-loading" role="status">Laddar…</div>}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/analys" element={<AnalysisPage />} />
            <Route path="/integritet" element={<Privacy />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <SiteFooter />
    </>
  )
}
