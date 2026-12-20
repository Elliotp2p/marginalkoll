/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Kontaktadress som visas på sidan. Inte hemlig – hamnar i den publicerade koden. */
  readonly VITE_CONTACT_EMAIL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
