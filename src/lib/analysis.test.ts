import { describe, expect, it } from 'vitest'
import { analyze, analyzeProject, companyResult, largestCategoryOverrun, largestDeviations, largestOverruns } from './analysis'
import { buildProjects, createDraft, type ProjectRow } from './importer'
import { buildObservations, buildRecommendations } from './insights'
import { SAMPLE_CSV } from './sampleData'

function row(partial: Partial<ProjectRow>): ProjectRow {
  return {
    line: 2,
    name: 'P',
    projectId: null,
    customer: null,
    revenue: 1000,
    budgetCost: 800,
    actualCost: 800,
    budgetHours: null,
    actualHours: null,
    categories: [],
    ...partial,
  }
}

describe('analyzeProject', () => {
  it('räknar marginaler och avvikelser korrekt', () => {
    const p = analyzeProject(row({ revenue: 1_000_000, budgetCost: 800_000, actualCost: 880_000, budgetHours: 500, actualHours: 600 }))
    expect(p.plannedMargin).toBe(200_000)
    expect(p.plannedMarginPct).toBeCloseTo(0.2, 10)
    expect(p.actualMargin).toBe(120_000)
    expect(p.actualMarginPct).toBeCloseTo(0.12, 10)
    expect(p.costDeviation).toBe(80_000)
    expect(p.costDeviationPct).toBeCloseTo(0.1, 10)
    expect(p.marginChangePts).toBeCloseTo(-8, 10)
    expect(p.hoursDeviation).toBe(100)
    expect(p.hoursDeviationPct).toBeCloseTo(0.2, 10)
  })

  it('kostnad under budget ger negativ avvikelse', () => {
    const p = analyzeProject(row({ budgetCost: 800, actualCost: 760 }))
    expect(p.costDeviation).toBe(-40)
    expect(p.actualMargin).toBe(240)
    expect(p.status).toBe('ok')
  })

  it('statusgränser', () => {
    expect(analyzeProject(row({ budgetCost: 800, actualCost: 840 })).status).toBe('watch') // +5 % exakt -> margintapp 4 p.e.
    expect(analyzeProject(row({ revenue: 10000, budgetCost: 8000, actualCost: 8200 })).status).toBe('ok') // +2,5 %, -2 p.e.
    expect(analyzeProject(row({ revenue: 10000, budgetCost: 8000, actualCost: 8300 })).status).toBe('watch') // -3 p.e. exakt
    expect(analyzeProject(row({ revenue: 10000, budgetCost: 8000, actualCost: 8400 })).status).toBe('watch') // +5 %, -4 p.e.
    expect(analyzeProject(row({ revenue: 10000, budgetCost: 8000, actualCost: 9300 })).status).toBe('critical') // +16 %
    expect(analyzeProject(row({ revenue: 100, budgetCost: 80, actualCost: 101 })).status).toBe('critical') // negativ marginal
    expect(analyzeProject(row({ budgetHours: 100, actualHours: 120 })).status).toBe('watch') // timmar +20 %
  })

  it('hanterar nollvärden utan division med noll', () => {
    const p = analyzeProject(row({ revenue: 0, budgetCost: 0, actualCost: 100, budgetHours: 0, actualHours: 10 }))
    expect(p.plannedMarginPct).toBeNull()
    expect(p.actualMarginPct).toBeNull()
    expect(p.costDeviationPct).toBeNull()
    expect(p.hoursDeviationPct).toBeNull()
    expect(p.hoursDeviation).toBe(10)
    expect(p.status).toBe('critical')
  })

  it('undviker flyttalsbrus', () => {
    const p = analyzeProject(row({ revenue: 0.3, budgetCost: 0.1, actualCost: 0.2 }))
    expect(p.costDeviation).toBe(0.1)
    expect(p.actualMargin).toBe(0.1)
  })
})

describe('analyze – totaler', () => {
  it('total marginal % vägs efter intäkt, inte som medelvärde', () => {
    const a = analyze([
      row({ name: 'Stort', revenue: 900_000, budgetCost: 700_000, actualCost: 810_000 }), // 10 %
      row({ name: 'Litet', revenue: 100_000, budgetCost: 50_000, actualCost: 50_000 }), // 50 %
    ])
    // Medelvärde av procent vore 30 %; korrekt vägt värde är 14 %.
    expect(a.totals.actualMarginPct).toBeCloseTo(0.14, 10)
    expect(a.totals.actualMargin).toBe(140_000)
  })

  it('räknar exempelfilen korrekt (stämmer med summaraden)', () => {
    const { projects } = buildProjects(createDraft('x.csv', SAMPLE_CSV))
    const { totals: t } = analyze(projects)
    expect(t.projectCount).toBe(12)
    expect(t.revenue).toBe(14_786_500)
    expect(t.budgetCost).toBe(11_497_000)
    expect(t.actualCost).toBe(12_463_600)
    expect(t.costDeviation).toBe(966_600)
    expect(t.plannedMargin).toBe(3_289_500)
    expect(t.actualMargin).toBe(2_322_900)
    expect(t.plannedMarginPct).toBeCloseTo(3_289_500 / 14_786_500, 12)
    expect(t.actualMarginPct).toBeCloseTo(2_322_900 / 14_786_500, 12)
    // Överskridanden minus besparingar = nettoavvikelse
    expect(t.overrunTotal - t.underrunTotal).toBeCloseTo(t.costDeviation, 6)
    expect(t.overBudgetCount + t.underBudgetCount).toBe(12)
    expect(t.hours).toMatchObject({ budget: 10_540, actual: 11_511, deviation: 971, projectCount: 12 })
    expect(t.statusCounts.ok + t.statusCounts.watch + t.statusCounts.critical).toBe(12)
  })

  it('timmar räknas bara på projekt som har båda värdena', () => {
    const a = analyze([row({ budgetHours: 100, actualHours: 110 }), row({})])
    expect(a.totals.hours).toMatchObject({ budget: 100, actual: 110, projectCount: 1 })
  })

  it('inga timmar alls ger null', () => {
    expect(analyze([row({})]).totals.hours).toBeNull()
  })

  it('tom lista', () => {
    const a = analyze([])
    expect(a.totals.revenue).toBe(0)
    expect(a.totals.actualMarginPct).toBeNull()
  })

  it('summerar stora belopp utan avrundningsfel', () => {
    const rows = Array.from({ length: 1000 }, () => row({ revenue: 1234567.89, budgetCost: 1000000.11, actualCost: 1100000.33 }))
    const { totals } = analyze(rows)
    expect(totals.revenue).toBe(1_234_567_890)
    expect(totals.actualCost).toBe(1_100_000_330)
  })
})

describe('projektmarginal vs företagets resultat', () => {
  it('omkostnader dras bara av när de anges', () => {
    const { totals } = analyze([row({ revenue: 1_000_000, budgetCost: 800_000, actualCost: 850_000 })])
    const r = companyResult(totals, 100_000)
    expect(totals.actualMargin).toBe(150_000)
    expect(r.operatingResult).toBe(50_000)
    expect(r.operatingResultPct).toBeCloseTo(0.05, 10)
  })
})

describe('sortering', () => {
  const rows = [
    row({ name: 'A', actualCost: 900 }),
    row({ name: 'B', actualCost: 600 }),
    row({ name: 'C', actualCost: 850 }),
  ]
  it('största överskridanden', () => {
    expect(largestOverruns(analyze(rows).projects).map((p) => p.name)).toEqual(['A', 'C'])
  })
  it('största avvikelser åt båda håll', () => {
    expect(largestDeviations(analyze(rows).projects).map((p) => p.name)).toEqual(['B', 'A', 'C'])
  })
})

describe('observationer och förbättringsområden', () => {
  it('exempelfilen ger relevanta, sifferbaserade observationer', () => {
    const { projects } = buildProjects(createDraft('x.csv', SAMPLE_CSV))
    const a = analyze(projects)
    const obs = buildObservations(a)
    const ids = obs.map((o) => o.id)
    expect(ids).toContain('total-margin')
    expect(ids).toContain('overrun-concentration')
    expect(ids).toContain('hours')
    const total = obs.find((o) => o.id === 'total-margin')!
    expect(total.text).toContain('2\u00a0322\u00a0900 kr')
    expect(buildRecommendations(a).length).toBeGreaterThan(0)
  })

  it('projekt helt enligt budget ger positiv sammanfattning', () => {
    const a = analyze([row({}), row({ name: 'Q' })])
    expect(buildObservations(a).some((o) => o.id === 'no-overruns')).toBe(true)
    expect(buildRecommendations(a).map((r) => r.id)).toEqual(['keep-going'])
  })

  it('förlustprojekt nämns', () => {
    const a = analyze([row({ name: 'Förlust', revenue: 100, budgetCost: 80, actualCost: 130 }), row({})])
    expect(buildObservations(a).find((o) => o.id === 'loss-projects')?.text).toContain('Förlust')
    expect(buildRecommendations(a).map((r) => r.id)).toContain('losses')
  })
})

describe('kostnadsslag i analysen', () => {
  const analysis = () => analyze(buildProjects(createDraft('x.csv', SAMPLE_CSV)).projects)

  it('summerar exempelfilens kostnadsslag', () => {
    const cats = analysis().totals.categories
    expect(cats.map((c) => [c.key, c.budget, c.actual, c.deviation])).toEqual([
      ['material', 3_755_100, 3_960_100, 205_000],
      ['labor', 4_602_900, 4_995_000, 392_100],
      ['subcontract', 2_208_600, 2_515_800, 307_200],
      ['other', 930_400, 992_700, 62_300],
    ])
    const share = cats.find((c) => c.key === 'labor')?.shareOfOverrun ?? 0
    expect(share).toBeCloseTo(392_100 / 966_600, 10)
    expect(cats.reduce((s, c) => s + c.deviation, 0)).toBe(analysis().totals.costDeviation)
  })

  it('pekar ut arbete som största kostnadsslag i observationer och åtgärder', () => {
    const a = analysis()
    const obs = buildObservations(a).find((o) => o.id === 'category-driver')
    expect(obs?.title).toMatch(/arbete/)
    expect(buildRecommendations(a).map((r) => r.id)).toContain('category-labor')
  })

  it('ger inga kostnadsslag när filen saknar dem', () => {
    const a = analyze([row({})])
    expect(a.totals.categories).toEqual([])
    expect(buildObservations(a).some((o) => o.id.startsWith('category'))).toBe(false)
  })

  it('största kostnadsslag per projekt', () => {
    const p = row({ categories: [
      { key: 'material', budget: 100, actual: 150 },
      { key: 'labor', budget: 100, actual: 180 },
      { key: 'other', budget: 100, actual: 90 },
    ] })
    expect(largestCategoryOverrun(p)).toEqual({ key: 'labor', label: 'Arbete', deviation: 80 })
    expect(largestCategoryOverrun(row({}))).toBeNull()
  })
})
