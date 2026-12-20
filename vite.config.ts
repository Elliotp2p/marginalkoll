/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Strikt Content-Security-Policy i produktionsbygget. Sidan laddar inga
 * externa resurser: typsnitt ligger lokalt och CSV-filer behandlas i
 * webbläsaren, så inget behöver – eller får – skickas till andra domäner.
 * (Läggs inte på i dev-läge eftersom Vites HMR kräver inline-skript.)
 */
function contentSecurityPolicy(): Plugin {
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' mailto:",
    // frame-ancestors fungerar bara som HTTP-header – se public/_headers.
  ].join('; ')
  return {
    name: 'marginalkoll-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`,
      )
    },
  }
}

export default defineConfig({
  plugins: [react(), contentSecurityPolicy()],
  build: {
    sourcemap: false,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
})
