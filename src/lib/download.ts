/** Hjälpfunktioner för nedladdning av filer som skapas i webbläsaren. */

export function downloadText(fileName: string, text: string, mime = 'text/csv;charset=utf-8') {
  // BOM gör att Excel öppnar UTF-8-filen med rätt å, ä och ö.
  const blob = new Blob(['\ufeff', text], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const TEMPLATE_FILE_NAME = 'marginalkoll-mall.csv'

export const TEMPLATE_CSV = [
  'Projektnr;Projekt;Kund;Intäkt (kr);Budgeterad kostnad;Faktisk kostnad;Budgeterade timmar;Faktiska timmar',
  '1001;Exempelprojekt A;Kund AB;500 000;400 000;420 000;300;320',
  '1002;Exempelprojekt B;Privatkund;250 000;190 000;185 000;150;140',
].join('\r\n')
