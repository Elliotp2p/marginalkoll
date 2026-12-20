import { describe, expect, it } from 'vitest'
import { analyze } from './analysis'
import { buildProjects, createDraft } from './importer'
import { createReport, reportFileName } from './pdf'
import { SAMPLE_CSV } from './sampleData'

function sampleAnalysis() {
  const result = buildProjects(createDraft('x.csv', SAMPLE_CSV))
  return { analysis: analyze(result.projects), result }
}

describe('PDF-rapport', () => {
  it('innehåller alla avsnitt', () => {
    const { analysis, result } = sampleAnalysis()
    const doc = createReport(analysis, {
      companyName: 'Testbygg AB',
      period: '2025',
      sourceFileName: 'export.csv',
      overheads: 1_500_000,
      importStats: result.stats,
      generatedAt: new Date('2026-01-15T10:00:00Z'),
      compress: false,
    })
    const raw = doc.output()
    for (const heading of [
      'Ekonomisk sammanfattning',
      'Viktigaste observationer',
      'Konkreta f\\366rb\\344ttringsomr\\345den',
      'Kostnadsavvikelser',
      'Kostnadsslag',
      'Underentrepren\\366rer',
      'Timavvikelser',
      'Projekt f\\366r projekt',
      'Definitioner och statusgr\\344nser',
      'Takbyte Granstigen 12',
      'Testbygg AB',
      'Uppskattat r\\366relseresultat',
    ]) {
      expect(raw.includes(heading) || raw.includes(heading.replace(/\\\d{3}/g, (m) => String.fromCharCode(parseInt(m.slice(1), 8))))).toBe(true)
    }
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(2)
  })

  it('fungerar utan timmar och utan omkostnader', () => {
    const r = buildProjects(createDraft('x.csv', 'Projekt;Intäkt;Budgeterad kostnad;Faktisk kostnad\nA;100;80;90\nB;200;150;140'))
    const doc = createReport(analyze(r.projects), { compress: false })
    const raw = doc.output()
    expect(raw).toContain('inga timmar')
    expect(raw).not.toContain('Uppskattat r')
  })

  it('klarar många projekt över flera sidor', () => {
    const rows = ['Projekt;Intäkt;Budgeterad kostnad;Faktisk kostnad;Budgeterade timmar;Faktiska timmar']
    for (let i = 0; i < 150; i++) rows.push(`Projekt ${i};${100000 + i * 1000};${80000 + i * 700};${82000 + i * 760};${100 + i};${105 + i}`)
    const r = buildProjects(createDraft('x.csv', rows.join('\n')))
    const doc = createReport(analyze(r.projects))
    expect(doc.getNumberOfPages()).toBeGreaterThan(4)
  })

  it('filnamn med datum', () => {
    expect(reportFileName(new Date('2026-03-05T12:00:00'))).toBe('marginalkoll-rapport-2026-03-05.pdf')
  })
})
