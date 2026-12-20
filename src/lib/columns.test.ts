import { describe, expect, it } from 'vitest'
import { autoMap, classifyHeader, detectHeaderRow, emptyMapping, validateMapping } from './columns'
import { SAMPLE_CSV } from './sampleData'

const best = (h: string) => classifyHeader(h)[0]?.field ?? null

describe('classifyHeader', () => {
  it.each([
    ['Projekt', 'project'],
    ['Projektnamn', 'project'],
    ['Benämning', 'project'],
    ['Projektnr', 'projectId'],
    ['Projekt nr', 'projectId'],
    ['Kund', 'customer'],
    ['Beställare', 'customer'],
    ['Intäkt', 'revenue'],
    ['Intäkter (kr)', 'revenue'],
    ['Omsättning', 'revenue'],
    ['Kontraktsvärde', 'revenue'],
    ['Fakturerat', 'revenue'],
    ['Budgeterad kostnad', 'budgetCost'],
    ['Budgetkostnad', 'budgetCost'],
    ['Kalkylkostnad', 'budgetCost'],
    ['Kostnad budget (kr)', 'budgetCost'],
    ['Faktisk kostnad', 'actualCost'],
    ['Utfall kostnad', 'actualCost'],
    ['Kostnadsutfall', 'actualCost'],
    ['Upparbetad kostnad', 'actualCost'],
    ['Bokförd kostnad', 'actualCost'],
    ['Kostnad', 'actualCost'],
    ['Budgeterade timmar', 'budgetHours'],
    ['Timbudget', 'budgetHours'],
    ['Tid budget (h)', 'budgetHours'],
    ['Faktiska timmar', 'actualHours'],
    ['Utfall tim', 'actualHours'],
    ['Timmar', 'actualHours'],
    ['Budget cost', 'budgetCost'],
    ['Actual cost', 'actualCost'],
    ['Revenue', 'revenue'],
    ['Planned hours', 'budgetHours'],
    ['Actual hours', 'actualHours'],
  ])('%s -> %s', (header, field) => {
    expect(best(header)).toBe(field)
  })

  it('timkostnad är en kostnad, inte timmar', () => {
    expect(best('Budgeterad timkostnad')).toBe('budgetCost')
  })
  it('projektledare är inte projektnamnet', () => {
    expect(best('Projektledare')).toBeNull()
    expect(best('Projektstatus')).toBeNull()
  })
})

describe('autoMap', () => {
  it('mappar en typisk svensk export', () => {
    const m = autoMap(['Projektnr', 'Projekt', 'Kund', 'Intäkt (kr)', 'Budgeterad kostnad', 'Faktisk kostnad', 'Budgeterade timmar', 'Faktiska timmar'])
    expect(m).toEqual({ ...emptyMapping(), projectId: 0, project: 1, customer: 2, revenue: 3, budgetCost: 4, actualCost: 5, budgetHours: 6, actualHours: 7 })
  })
  it('väljer den tydliga kolumnen före den vaga', () => {
    const m = autoMap(['Projekt', 'Kostnad', 'Budgeterad kostnad', 'Faktisk kostnad', 'Intäkt'])
    expect(m.actualCost).toBe(3)
    expect(m.budgetCost).toBe(2)
  })
})

describe('detectHeaderRow', () => {
  it('hoppar över titelrader före tabellen', () => {
    const rows = [
      { line: 1, cells: ['Projektuppföljning 2025', '', ''] },
      { line: 2, cells: ['Utskriven 2025-12-01', '', ''] },
      { line: 3, cells: ['Projekt', 'Intäkt', 'Budgeterad kostnad', 'Faktisk kostnad'] },
      { line: 4, cells: ['A', '100', '80', '90'] },
    ]
    expect(detectHeaderRow(rows)).toBe(2)
  })
})

describe('validateMapping', () => {
  it('kräver projekt, intäkt och kostnader', () => {
    const problems = validateMapping({ ...emptyMapping(), project: null, projectId: null, customer: null, revenue: null, budgetCost: 1, actualCost: 2, budgetHours: null, actualHours: null })
    expect(problems.map((p) => p.field)).toEqual(['project', 'revenue'])
  })
  it('kräver båda timkolumnerna eller ingen', () => {
    const problems = validateMapping({ ...emptyMapping(), project: 0, projectId: null, customer: null, revenue: 1, budgetCost: 2, actualCost: 3, budgetHours: 4, actualHours: null })
    expect(problems).toHaveLength(1)
    expect(problems[0].field).toBe('actualHours')
  })
  it('upptäcker samma kolumn för två fält', () => {
    const problems = validateMapping({ ...emptyMapping(), project: 0, projectId: null, customer: null, revenue: 1, budgetCost: 2, actualCost: 2, budgetHours: null, actualHours: null })
    expect(problems[0].message).toMatch(/Samma kolumn/)
  })
})

describe('kostnadsslag', () => {
  it('känner igen kostnadsslag före totalkostnad', () => {
    expect(best('Budget material')).toBe('budgetMaterial')
    expect(best('Utfall material')).toBe('actualMaterial')
    expect(best('Materialkostnad budget')).toBe('budgetMaterial')
    expect(best('Faktisk materialkostnad')).toBe('actualMaterial')
    expect(best('Budget arbete')).toBe('budgetLabor')
    expect(best('Lönekostnad utfall')).toBe('actualLabor')
    expect(best('Budget UE')).toBe('budgetSubcontract')
    expect(best('Utfall UE')).toBe('actualSubcontract')
    expect(best('Underentreprenörer kalkyl')).toBe('budgetSubcontract')
    expect(best('Budget övrigt')).toBe('budgetOther')
    expect(best('Övriga kostnader utfall')).toBe('actualOther')
  })

  it('timmar och intäkt påverkas inte', () => {
    expect(best('Budget arbete (h)')).toBe('budgetHours')
    expect(best('Arbetstimmar utfall')).toBe('actualHours')
    expect(best('Budgeterad kostnad')).toBe('budgetCost')
    expect(best('Intäkt material')).toBe('revenue')
  })

  it('mappar exempelfilens alla kolumner', () => {
    const headers = SAMPLE_CSV.split('\n')[0].split(';')
    const m = autoMap(headers)
    expect(m).toEqual({
      projectId: 0, project: 1, customer: 2, revenue: 3, budgetCost: 4, actualCost: 5, budgetHours: 6, actualHours: 7,
      budgetMaterial: 8, actualMaterial: 9, budgetLabor: 10, actualLabor: 11, budgetSubcontract: 12, actualSubcontract: 13, budgetOther: 14, actualOther: 15,
    })
  })

  it('totalkostnad krävs inte när kostnadsslag finns', () => {
    const m = { ...emptyMapping(), project: 0, revenue: 1, budgetMaterial: 2, actualMaterial: 3 }
    expect(validateMapping(m)).toEqual([])
  })

  it('kräver budget och utfall för varje kostnadsslag', () => {
    const problems = validateMapping({ ...emptyMapping(), project: 0, revenue: 1, budgetCost: 2, actualCost: 3, budgetMaterial: 4 })
    expect(problems.map((p) => p.field)).toContain('actualMaterial')
  })

  it('kräver båda totalkolumnerna eller ingen när kostnadsslag finns', () => {
    const problems = validateMapping({ ...emptyMapping(), project: 0, revenue: 1, budgetCost: 2, budgetMaterial: 4, actualMaterial: 5 })
    expect(problems.map((p) => p.field)).toContain('actualCost')
  })
})
