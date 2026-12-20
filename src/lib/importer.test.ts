import { describe, expect, it } from 'vitest'
import { buildProjects, checkFileMeta, createDraft, FileValidationError } from './importer'
import { SAMPLE_CSV } from './sampleData'

const HEADER = 'Projekt;Intäkt;Budgeterad kostnad;Faktisk kostnad;Budgeterade timmar;Faktiska timmar'

function importText(text: string) {
  const draft = createDraft('test.csv', text)
  return { draft, result: buildProjects(draft) }
}

describe('import av exempelfilen', () => {
  it('läser alla 12 projekt och hoppar över summaraden med förklaring', () => {
    const { draft, result } = importText(SAMPLE_CSV)
    expect(draft.delimiter).toBe(';')
    expect(draft.decimal).toBe(',')
    expect(result.projects).toHaveLength(12)
    expect(result.stats).toMatchObject({ dataRows: 13, imported: 12, invalid: 0, summary: 1 })
    expect(result.issues.filter((i) => i.severity === 'info')).toHaveLength(1)
    expect(result.projects[1]).toMatchObject({
      name: 'Takbyte Granstigen 12',
      projectId: '2302',
      customer: 'Brf',
      revenue: 1480000,
      budgetCost: 1125000,
      actualCost: 1302400,
      budgetHours: 980,
      actualHours: 1160,
    })
  })

  it('fungerar likadant som Windows-1252-bytes', () => {
    const bytes = new Uint8Array([...SAMPLE_CSV].map((c) => {
      const map: Record<string, number> = { å: 0xe5, ä: 0xe4, ö: 0xf6, Å: 0xc5, Ä: 0xc4, Ö: 0xd6, é: 0xe9 }
      return map[c] ?? c.charCodeAt(0)
    }))
    const draft = createDraft('test.csv', bytes)
    expect(draft.encoding).toBe('windows-1252')
    const result = buildProjects(draft)
    expect(result.projects).toHaveLength(12)
    expect(result.projects[2].name).toBe('Tillbyggnad villa Ekbacken')
  })
})

describe('olika filformat', () => {
  it('vanlig CSV med komma och decimalpunkt', () => {
    const { draft, result } = importText('Project,Revenue,Budget cost,Actual cost\nA,1000.50,800,850.25\nB,"2,000.00",1500,1400')
    expect(draft.delimiter).toBe(',')
    expect(draft.decimal).toBe('.')
    expect(result.projects.map((p) => [p.revenue, p.actualCost])).toEqual([
      [1000.5, 850.25],
      [2000, 1400],
    ])
  })

  it('komma som avgränsare med citerade decimalkomma-värden', () => {
    const { result, draft } = importText('Projekt,Intäkt,Budgeterad kostnad,Faktisk kostnad\nA,"1 000,50","800,00","850,25"')
    expect(draft.delimiter).toBe(',')
    expect(draft.decimal).toBe(',')
    expect(result.projects[0]).toMatchObject({ revenue: 1000.5, budgetCost: 800, actualCost: 850.25 })
  })

  it('tabbseparerad fil (kopierad från Excel)', () => {
    const { result } = importText('Projekt\tIntäkt\tKalkylkostnad\tUtfall kostnad\nA\t1 000\t800\t900')
    expect(result.projects).toHaveLength(1)
  })

  it('titelrader före rubrikraden', () => {
    const { draft, result } = importText(`Projektrapport;;;\nPeriod 2025;;;\n;;;\n${'Projekt;Intäkt;Budgeterad kostnad;Faktisk kostnad'}\nA;100;80;90`)
    expect(draft.headerRowIndex).toBe(3)
    expect(result.projects).toHaveLength(1)
    expect(result.projects[0].line).toBe(5)
  })

  it('timmar är valfria', () => {
    const { result } = importText('Projekt;Intäkt;Budgeterad kostnad;Faktisk kostnad\nA;100;80;90')
    expect(result.projects[0]).toMatchObject({ budgetHours: null, actualHours: null })
  })

  it('projektnummer används som namn när namn saknas', () => {
    const { result } = importText('Projektnr;Intäkt;Budgeterad kostnad;Faktisk kostnad\n1001;100;80;90')
    expect(result.projects[0].name).toBe('1001')
  })
})

describe('ingen rad försvinner utan förklaring', () => {
  const text = [
    HEADER,
    'Bra projekt;1 000;800;850;10;12',
    ';1 000;800;850;10;12', // namn saknas
    'Fel tal;1 000;abc;850;10;12', // ogiltigt tal
    'Saknar intäkt;;800;850;10;12', // tom obligatorisk
    '', // tom rad
    ';;;;;', // tom rad med avgränsare
    'Negativa timmar;1 000;800;850;-5;12',
    'Totalt;3 000;2 400;2 550;30;36', // summarad
  ].join('\n')

  it('varje datarad hamnar i exakt en kategori', () => {
    const { result } = importText(text)
    const s = result.stats
    expect(s.imported + s.invalid + s.summary).toBe(s.dataRows)
    expect(s).toMatchObject({ dataRows: 6, imported: 1, invalid: 4, summary: 1, empty: 2 })
  })

  it('varje felaktig rad har ett meddelande med radnummer', () => {
    const { result } = importText(text)
    const errorLines = new Set(result.issues.filter((i) => i.severity === 'error').map((i) => i.line))
    expect([...errorLines].sort()).toEqual([3, 4, 5, 8])
    for (const o of result.outcomes.filter((o) => o.status === 'error')) {
      expect(o.messages.length).toBeGreaterThan(0)
    }
  })

  it('felmeddelandena är begripliga', () => {
    const { result } = importText(text)
    const msgs = result.issues.map((i) => i.message).join('\n')
    expect(msgs).toMatch(/Projektnamn\/projektnummer saknas/)
    expect(msgs).toMatch(/Budgeterad kostnad: "abc" är inte ett giltigt tal/)
    expect(msgs).toMatch(/Intäkt saknas/)
    expect(msgs).toMatch(/Budgeterade timmar kan inte vara negativa/)
    expect(msgs).toMatch(/summarad/)
  })
})

describe('varningar', () => {
  it('dubbletter varnas men räknas', () => {
    const { result } = importText(`${HEADER}\nA;100;80;90;1;1\nA;100;80;90;1;1`)
    expect(result.projects).toHaveLength(2)
    expect(result.issues.some((i) => /finns redan på rad 2/.test(i.message))).toBe(true)
  })
  it('bara en av timkolumnerna ifylld ger varning och inga timmar', () => {
    const { result } = importText(`${HEADER}\nA;100;80;90;10;`)
    expect(result.projects[0]).toMatchObject({ budgetHours: null, actualHours: null })
    expect(result.outcomes[0].status).toBe('warning')
  })
  it('fel antal kolumner varnas', () => {
    const { result } = importText(`${HEADER}\nA;100;80;90;10;12;extra`)
    expect(result.issues.some((i) => /7 kolumner/.test(i.message))).toBe(true)
  })
  it('faktisk kostnad 0 varnas', () => {
    const { result } = importText(`${HEADER}\nA;100;80;0;10;12`)
    expect(result.outcomes[0].status).toBe('warning')
  })
})

describe('filkontroller', () => {
  it('avvisar xlsx med instruktion', () => {
    expect(() => checkFileMeta('rapport.xlsx', 100)).toThrow(FileValidationError)
    expect(() => checkFileMeta('rapport.xlsx', 100)).toThrow(/Spara som/)
  })
  it('avvisar för stora filer', () => {
    expect(() => checkFileMeta('a.csv', 11 * 1024 * 1024)).toThrow(/för stor/)
  })
  it('avvisar tomma filer', () => {
    expect(() => checkFileMeta('a.csv', 0)).toThrow(/tom/)
  })
  it('godkänner csv', () => {
    expect(() => checkFileMeta('Export.CSV', 100)).not.toThrow()
  })
  it('binärfil ger begripligt fel', () => {
    const draft = createDraft('x.csv', 'PK\u0003\u0004\u0000\u0000\u0000\u0000\u0000\u0000binary')
    expect(draft.fatal).toMatch(/inte vara en textfil/)
    expect(buildProjects(draft).issues[0].severity).toBe('error')
  })
  it('saknade kolumner ger fel på filnivå', () => {
    const { result } = importText('Namn;Belopp\nA;100')
    expect(result.projects).toHaveLength(0)
    expect(result.issues.some((i) => i.line === null && i.severity === 'error')).toBe(true)
  })
})

describe('manuella val', () => {
  it('användaren kan byta decimaltecken', () => {
    const text = 'Projekt;Intäkt;Budgeterad kostnad;Faktisk kostnad\nA;1.000;800;900'
    const comma = buildProjects(createDraft('a.csv', text, { decimal: ',' }))
    const dot = buildProjects(createDraft('a.csv', text, { decimal: '.' }))
    expect(comma.projects[0].revenue).toBe(1000)
    expect(dot.projects[0].revenue).toBe(1)
  })
  it('användaren kan ändra kolumnmappning', () => {
    const draft = createDraft('a.csv', 'Namn;Belopp;Kalkyl;Utfall\nA;100;80;90')
    const result = buildProjects(draft, { ...draft.mapping, project: 0, revenue: 1, budgetCost: 2, actualCost: 3 })
    expect(result.projects[0]).toMatchObject({ name: 'A', revenue: 100, budgetCost: 80, actualCost: 90 })
  })
})

describe('kostnadsslag', () => {
  it('läser kostnadsslagen i exempelfilen utan anmärkningar', () => {
    const { result } = importText(SAMPLE_CSV)
    expect(result.stats.withWarnings).toBe(0)
    const p = result.projects[1]
    expect(p.categories.map((c) => c.key)).toEqual(['material', 'labor', 'subcontract', 'other'])
    const sumBudget = p.categories.reduce((s, c) => s + c.budget, 0)
    const sumActual = p.categories.reduce((s, c) => s + c.actual, 0)
    expect(sumBudget).toBe(p.budgetCost)
    expect(sumActual).toBe(p.actualCost)
  })

  it('räknar fram totalkostnaden när den saknas', () => {
    const { result } = importText('Projekt;Intäkt;Budget material;Utfall material;Budget arbete;Utfall arbete\nA;1000;300;320;400;;\nB;500;;;;')
    expect(result.projects).toHaveLength(1)
    expect(result.projects[0]).toMatchObject({ budgetCost: 700, actualCost: 320 })
    expect(result.projects[0].categories).toEqual([
      { key: 'material', budget: 300, actual: 320 },
      { key: 'labor', budget: 400, actual: 0 },
    ])
    expect(result.outcomes.find((o) => o.line === 3)?.messages.join(' ')).toMatch(/Inga kostnader/)
  })

  it('redovisar skillnad mot totalen som "Ej fördelat" och varnar', () => {
    const { result } = importText('Projekt;Intäkt;Budgeterad kostnad;Faktisk kostnad;Budget material;Utfall material\nA;1000;800;900;500;500')
    const p = result.projects[0]
    expect(p.budgetCost).toBe(800)
    expect(p.categories).toContainEqual({ key: 'unallocated', budget: 300, actual: 400 })
    expect(result.issues.filter((i) => i.severity === 'warning' && /Ej fördelat/.test(i.message))).toHaveLength(2)
  })

  it('varnar inte för avrundningsdifferenser', () => {
    const { result } = importText('Projekt;Intäkt;Budgeterad kostnad;Faktisk kostnad;Budget material;Utfall material;Budget arbete;Utfall arbete\nA;100000;80000;90000;40000;45000;39999,6;45000')
    expect(result.stats.withWarnings).toBe(0)
    expect(result.projects[0].categories.find((c) => c.key === 'unallocated')).toEqual({ key: 'unallocated', budget: 0.4, actual: 0 })
  })

  it('ogiltigt belopp i ett kostnadsslag ger fel på raden', () => {
    const { result } = importText('Projekt;Intäkt;Budget UE;Utfall UE\nA;1000;abc;100')
    expect(result.projects).toHaveLength(0)
    expect(result.stats.invalid).toBe(1)
  })

  it('rader utan kostnadsslag får tom lista', () => {
    const { result } = importText(`${HEADER}\nA;100;80;90;10;12`)
    expect(result.projects[0].categories).toEqual([])
  })
})
