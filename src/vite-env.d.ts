/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Kontaktadress som visas på sidan. Inte hemlig – hamnar i den publicerade koden. */
  readonly VITE_CONTACT_EMAIL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** Finns bara när sidan visas som förhandsversion på claude.ai. */
interface ClaudeDownloads {
  save(request: { filename: string; data: Blob }): Promise<{ status: string }>
}

interface Window {
  claude?: { use?: (name: string) => Promise<unknown> }
}
