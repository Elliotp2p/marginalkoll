import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import AnalysisPage from './AnalysisPage'

function renderPage(path = '/analys') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AnalysisPage />
    </MemoryRouter>,
  )
}

function csvFile(text: string, name = 'export.csv') {
  return new File([text], name, { type: 'text/csv' })
}

const GOOD = [
  'Projekt;Intäkt;Budgeterad kostnad;Faktisk kostnad;Budgeterade timmar;Faktiska timmar',
  'Takbyte;1 000 000;800 000;900 000;500;600',
  'Badrum;300 000;220 000;210 000;150;140',
  'Trasig rad;abc;100;100;1;1',
  'Summa;1 300 000;1 020 000;1 110 000;650;740',
].join('\n')

describe('Analysflödet', () => {
  it('ladda upp → granska → resultat', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.upload(screen.getByTestId('file-input'), csvFile(GOOD))

    // Granskning: rätt antal och tydliga meddelanden
    expect(await screen.findByText('2 projekt kan analyseras')).toBeInTheDocument()
    expect(screen.getAllByText(/Intäkt: "abc" är inte ett giltigt tal/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/summarad/).length).toBeGreaterThan(0)

    await user.click(screen.getByRole('button', { name: /Analysera 2 projekt/ }))

    // Dashboard: korrekta totaler
    expect(await screen.findByRole('heading', { name: 'Resultat' })).toBeInTheDocument()
    const kpis = screen.getByRole('region', { name: 'Nyckeltal' })
    expect(within(kpis).getByText('1 300 000 kr')).toBeInTheDocument() // omsättning
    expect(within(kpis).getByText('+90 000 kr')).toBeInTheDocument() // avvikelse
    expect(within(kpis).getByText('190 000 kr')).toBeInTheDocument() // projektmarginal
    expect(screen.getByRole('button', { name: /1 rad med fel räknas inte/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Viktigaste observationerna' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Förbättringsområden' })).toBeInTheDocument()
  })

  it('xlsx-fil avvisas med instruktion', async () => {
    const user = userEvent.setup({ applyAccept: false })
    renderPage()
    await user.upload(screen.getByTestId('file-input'), new File(['x'], 'rapport.xlsx'))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Spara som/)
  })

  it('fil utan igenkända kolumner kan mappas manuellt', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.upload(screen.getByTestId('file-input'), csvFile('Namn;Belopp;A;B\nX;100;80;90'))
    expect(await screen.findByText('Inga projekt kan analyseras ännu')).toBeInTheDocument()
    const selects = screen.getAllByRole('combobox')
    // Kolumnvalen kommer efter de tre filformatsvalen (avgränsare, decimal, rubrikrad)
    const [project, , , revenue, budget, actual] = selects.slice(3)
    await user.selectOptions(project, 'Namn')
    await user.selectOptions(revenue, 'Belopp')
    await user.selectOptions(budget, 'A')
    await user.selectOptions(actual, 'B')
    expect(await screen.findByText('1 projekt kan analyseras')).toBeInTheDocument()
  })

  it('demo via länk visar resultat direkt', async () => {
    renderPage('/analys?demo=1')
    expect(await screen.findByText('Ni tittar på exempeldata')).toBeInTheDocument()
    expect(screen.getByText('14 786 500 kr')).toBeInTheDocument()
  })

  it('visar kostnadsslagen för exempeldata', async () => {
    renderPage('/analys?demo=1')
    const table = await screen.findByRole('table', { name: 'Kostnader per kostnadsslag' })
    expect(within(table).getByText('Underentreprenörer')).toBeInTheDocument()
    expect(within(table).getByText('+392 100 kr')).toBeInTheDocument()
  })

  it('projekttabellen kan filtreras på status', async () => {
    const user = userEvent.setup()
    renderPage('/analys?demo=1')
    const table = await screen.findByRole('table', { name: 'Alla projekt' })
    const before = within(table).getAllByRole('row').length
    await user.click(screen.getByRole('button', { name: /^Kritisk \(\d+\)/ }))
    const after = within(table).getAllByRole('row').length
    expect(after).toBeLessThan(before)
  })
})
