/** Hjälpfunktioner för nedladdning av filer som skapas i webbläsaren. */

export class DownloadDeclinedError extends Error {}

/**
 * Sparar en fil hos användaren. I förhandsversionen på claude.ai körs sidan i
 * en sandlåda där vanliga nedladdningar blockeras; där används plattformens
 * nedladdningsfunktion i stället (användaren bekräftar).
 */
export async function saveFile(fileName: string, blob: Blob): Promise<void> {
  const host = window.claude
  if (host && typeof host.use === 'function') {
    const downloads = (await host.use('downloads')) as ClaudeDownloads | null
    if (!downloads) throw new Error('Nedladdning är inte tillgänglig i den här vyn.')
    try {
      await downloads.save({ filename: fileName, data: blob })
    } catch (e) {
      if ((e as { code?: string })?.code === 'declined') throw new DownloadDeclinedError()
      throw e
    }
    return
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadText(fileName: string, text: string, mime = 'text/csv;charset=utf-8'): Promise<void> {
  // BOM gör att Excel öppnar UTF-8-filen med rätt å, ä och ö.
  return saveFile(fileName, new Blob(['\ufeff', text], { type: mime }))
}

export const TEMPLATE_FILE_NAME = 'marginalkoll-mall.csv'

export const TEMPLATE_CSV = [
  'Projektnr;Projekt;Kund;Intäkt (kr);Budgeterad kostnad;Faktisk kostnad;Budgeterade timmar;Faktiska timmar',
  '1001;Exempelprojekt A;Kund AB;500 000;400 000;420 000;300;320',
  '1002;Exempelprojekt B;Privatkund;250 000;190 000;185 000;150;140',
].join('\r\n')

export const TEMPLATE_CATEGORIES_FILE_NAME = 'marginalkoll-mall-kostnadsslag.csv'

/** Mall med kostnadsslag. Kostnadsslagen summerar till totalkostnaden på varje rad. */
export const TEMPLATE_CATEGORIES_CSV = [
  'Projektnr;Projekt;Kund;Intäkt (kr);Budgeterad kostnad;Faktisk kostnad;Budgeterade timmar;Faktiska timmar;Budget material;Utfall material;Budget arbete;Utfall arbete;Budget UE;Utfall UE;Budget övrigt;Utfall övrigt',
  '1001;Exempelprojekt A;Kund AB;500 000;400 000;420 000;300;320;150 000;155 000;180 000;192 000;50 000;50 000;20 000;23 000',
  '1002;Exempelprojekt B;Privatkund;250 000;190 000;185 000;150;140;70 000;72 000;95 000;88 000;15 000;15 000;10 000;10 000',
].join('\r\n')
