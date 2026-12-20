import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, MemoryRouter } from 'react-router-dom'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource-variable/newsreader/opsz.css'
import './styles/base.css'
import './styles/site.css'
import './styles/charts.css'
import './styles/analysis.css'
import App from './App'

// Förhandsversionen (npm run build:preview) körs i en sandlåda på claude.ai där
// adressfältet inte kan ändras – där hålls navigeringen i minnet.
const Router = import.meta.env.MODE === 'artifact' ? MemoryRouter : BrowserRouter

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router>
      <App />
    </Router>
  </StrictMode>,
)
