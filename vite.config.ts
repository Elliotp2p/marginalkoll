/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig, loadEnv, type Plugin } from 'vite'

const PLACEHOLDER_EMAIL = 'kontakt@marginalkoll.se'

/**
 * Varnar vid bygget så länge kontaktadressen är platshållaren, så att sidan
 * inte publiceras med en adress som ingen läser.
 */
function contactEmailCheck(): Plugin {
  return {
    name: 'marginalkoll-contact-email',
    apply: 'build',
    configResolved(config) {
      const env = loadEnv(config.mode, config.root, 'VITE_')
      const source = readFileSync(new URL('./src/config.ts', import.meta.url), 'utf8')
      const fallback = /DEFAULT_CONTACT_EMAIL = '([^']*)'/.exec(source)?.[1]
      const email = env.VITE_CONTACT_EMAIL?.trim() || fallback
      if (email === PLACEHOLDER_EMAIL) {
        config.logger.warn(
          `\n⚠  Kontaktadressen är fortfarande platshållaren ${PLACEHOLDER_EMAIL}.\n` +
            '   Sätt VITE_CONTACT_EMAIL eller ändra DEFAULT_CONTACT_EMAIL i src/config.ts innan sidan publiceras.\n',
        )
      }
    },
  }
}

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
  plugins: [react(), contentSecurityPolicy(), contactEmailCheck()],
  build: {
    sourcemap: false,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
})
