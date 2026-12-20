/**
 * PDF-rapport för internt bruk. Skapas helt i webbläsaren med jsPDF –
 * inga uppgifter skickas till någon server.
 */

import { jsPDF } from 'jspdf'
import { autoTable, type CellHookData, type UserOptions } from 'jspdf-autotable'
import { companyResult, largestDeviations, STATUS_LABELS, THRESHOLDS, type Analysis, type ProjectStatus } from './analysis'
import { formatHours, formatKr, formatPct, formatPts, pdfSafe } from './format'
import type { ImportResult } from './importer'
import { saveFile } from './download'
import { buildObservations, buildRecommendations } from './insights'

export interface ReportOptions {
  companyName?: string
  period?: string
  sourceFileName?: string
  overheads?: number | null
  generatedAt?: Date
  importStats?: ImportResult['stats']
  /** Komprimering av PDF-strömmar (av i tester för att kunna läsa texten). */
  compress?: boolean
}

type RGB = [number, number, number]

const C = {
  ink: [17, 24, 39] as RGB,
  text: [45, 52, 64] as RGB,
  muted: [107, 114, 128] as RGB,
  line: [226, 228, 233] as RGB,
  soft: [246, 247, 249] as RGB,
  accent: [23, 87, 172] as RGB,
  accentLight: [132, 185, 243] as RGB,
  negative: [180, 35, 24] as RGB,
  warning: [161, 84, 8] as RGB,
  positive: [6, 112, 72] as RGB,
}

const STATUS_COLOR: Record<ProjectStatus, RGB> = { ok: C.positive, watch: C.warning, critical: C.negative }

const PAGE = { w: 210, h: 297, margin: 16 }
const CONTENT_W = PAGE.w - PAGE.margin * 2
const BOTTOM = PAGE.h - 20

const t = pdfSafe

function dateSv(d: Date): string {
  return d.toLocaleDateString('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit' })
}

export function reportFileName(date = new Date()): string {
  return `marginalkoll-rapport-${dateSv(date)}.pdf`
}

export function createReport(analysis: Analysis, options: ReportOptions = {}): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: options.compress ?? true })
  const generatedAt = options.generatedAt ?? new Date()
  const { totals, projects } = analysis
  let y = PAGE.margin

  doc.setProperties({
    title: 'Marginalkoll – projektrapport',
    subject: 'Projektuppföljning: budget mot utfall',
    creator: 'Marginalkoll',
  })

  const setText = (size: number, color: RGB = C.text, style: 'normal' | 'bold' = 'normal') => {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    doc.setTextColor(...color)
  }

  const ensureSpace = (needed: number) => {
    if (y + needed > BOTTOM) {
      doc.addPage()
      y = PAGE.margin + 4
    }
  }

  const paragraph = (text: string, size = 9.5, color: RGB = C.text, indent = 0, lineGap = 1.45) => {
    setText(size, color)
    const lines = doc.splitTextToSize(t(text), CONTENT_W - indent) as string[]
    const lh = (size * 0.3528) * lineGap
    for (const line of lines) {
      ensureSpace(lh)
      doc.text(line, PAGE.margin + indent, y)
      y += lh
    }
  }

  // Avsnitten numreras löpande eftersom kostnadsslag bara finns med när filen har dem.
  let sectionNo = 0
  const sectionTitle = (title: string, minFollowing = 30) => {
    const num = String(++sectionNo).padStart(2, '0')
    ensureSpace(14 + minFollowing)
    y += 4
    setText(8, C.accent, 'bold')
    doc.text(num, PAGE.margin, y)
    setText(13, C.ink, 'bold')
    doc.text(t(title), PAGE.margin + 8, y)
    y += 3
    doc.setDrawColor(...C.line)
    doc.setLineWidth(0.3)
    doc.line(PAGE.margin, y, PAGE.margin + CONTENT_W, y)
    y += 6
  }

  // ---------- Försättsdel ----------
  setText(9, C.accent, 'bold')
  doc.text('MARGINALKOLL', PAGE.margin, y + 2)
  setText(8, C.muted)
  doc.text(t(`Internt underlag – konfidentiellt · Skapad ${dateSv(generatedAt)}`), PAGE.w - PAGE.margin, y + 2, { align: 'right' })
  y += 14

  setText(22, C.ink, 'bold')
  doc.text(t('Projektrapport: budget mot utfall'), PAGE.margin, y)
  y += 8
  const subtitleParts = [options.companyName, options.period].filter((s): s is string => !!s && s.trim() !== '')
  setText(10.5, C.muted)
  doc.text(
    t(subtitleParts.length > 0 ? subtitleParts.join(' · ') : `${projects.length} projekt`),
    PAGE.margin,
    y,
  )
  y += 5
  if (options.sourceFileName) {
    setText(8.5, C.muted)
    const statsText = options.importStats
      ? ` · ${options.importStats.imported} projekt importerade${options.importStats.invalid > 0 ? `, ${options.importStats.invalid} rader med fel ej medräknade` : ''}`
      : ''
    doc.text(t(`Källa: ${options.sourceFileName}${statsText}`), PAGE.margin, y)
    y += 4
  }

  // ---------- Ekonomisk sammanfattning ----------
  sectionTitle('Ekonomisk sammanfattning', 60)

  const kpis: { label: string; value: string; sub?: string; color?: RGB }[] = [
    { label: 'Omsättning (projektintäkter)', value: formatKr(totals.revenue), sub: `${projects.length} projekt` },
    { label: 'Budgeterade kostnader', value: formatKr(totals.budgetCost) },
    { label: 'Faktiska kostnader', value: formatKr(totals.actualCost) },
    {
      label: 'Kostnadsavvikelse',
      value: formatKr(totals.costDeviation, { sign: true }),
      sub: `${formatPct(totals.costDeviationPct, { sign: true })} mot budget`,
      color: totals.costDeviation > 0 ? C.negative : totals.costDeviation < 0 ? C.positive : C.ink,
    },
    {
      label: 'Projektmarginal (utfall)',
      value: formatKr(totals.actualMargin),
      sub: `${formatPct(totals.actualMarginPct)} av intäkterna`,
      color: totals.actualMargin < 0 ? C.negative : C.ink,
    },
    {
      label: 'Planerad projektmarginal',
      value: formatKr(totals.plannedMargin),
      sub: `${formatPct(totals.plannedMarginPct)} · utfall ${formatPts(totals.marginChangePts)}`,
    },
  ]
  const boxW = (CONTENT_W - 8) / 3
  const boxH = 22
  kpis.forEach((k, i) => {
    const col = i % 3
    const row = Math.floor(i / 3)
    const x = PAGE.margin + col * (boxW + 4)
    const by = y + row * (boxH + 4)
    doc.setFillColor(...C.soft)
    doc.setDrawColor(...C.line)
    doc.roundedRect(x, by, boxW, boxH, 1.5, 1.5, 'FD')
    setText(7.5, C.muted)
    doc.text(t(k.label), x + 4, by + 6)
    setText(13, k.color ?? C.ink, 'bold')
    doc.text(t(k.value), x + 4, by + 13.5)
    if (k.sub) {
      setText(7.5, C.muted)
      doc.text(t(k.sub), x + 4, by + 18.5)
    }
  })
  y += boxH * 2 + 4 + 8

  if (options.overheads !== undefined && options.overheads !== null && options.overheads > 0) {
    const r = companyResult(totals, options.overheads)
    ensureSpace(20)
    doc.setDrawColor(...C.line)
    doc.roundedRect(PAGE.margin, y, CONTENT_W, 16, 1.5, 1.5, 'S')
    setText(8, C.muted)
    doc.text(t('Uppskattat rörelseresultat (projektmarginal − angivna omkostnader)'), PAGE.margin + 4, y + 6)
    setText(12, r.operatingResult < 0 ? C.negative : C.ink, 'bold')
    doc.text(t(`${formatKr(r.operatingResult)}  (${formatPct(r.operatingResultPct)})`), PAGE.margin + 4, y + 12.5)
    setText(8, C.muted)
    doc.text(t(`Omkostnader: ${formatKr(options.overheads)}`), PAGE.w - PAGE.margin - 4, y + 12.5, { align: 'right' })
    y += 22
  }

  // Status
  setText(9, C.text)
  const statusLine = (['critical', 'watch', 'ok'] as ProjectStatus[])
    .map((s) => `${totals.statusCounts[s]} ${STATUS_LABELS[s].toLowerCase()}`)
    .join('  ·  ')
  paragraph(`Projektstatus: ${statusLine}. ${totals.overBudgetCount} projekt blev dyrare än budget (totalt ${formatKr(totals.overrunTotal)}), ${totals.underBudgetCount} blev billigare (totalt ${formatKr(totals.underrunTotal)}).`)
  y += 2

  // Viktig skillnad
  ensureSpace(22)
  const noteText =
    'Projektmarginal är intäkt minus direkta projektkostnader. Det är inte företagets vinst: omkostnader som lokaler, fordon, administration och försäljning, samt avskrivningar, finansiella poster och skatt, ingår inte.'
  setText(8.5, C.text)
  const noteLines = doc.splitTextToSize(t(noteText), CONTENT_W - 10) as string[]
  const noteH = noteLines.length * 4.2 + 6
  doc.setFillColor(238, 244, 252)
  doc.rect(PAGE.margin, y, CONTENT_W, noteH, 'F')
  doc.setFillColor(...C.accent)
  doc.rect(PAGE.margin, y, 1.2, noteH, 'F')
  noteLines.forEach((line, i) => doc.text(line, PAGE.margin + 5, y + 5.5 + i * 4.2))
  y += noteH + 4

  // ---------- Observationer ----------
  const observations = buildObservations(analysis)
  sectionTitle('Viktigaste observationer', 20)
  for (const o of observations) {
    ensureSpace(14)
    const color = o.tone === 'negative' ? C.negative : o.tone === 'positive' ? C.positive : C.accent
    doc.setFillColor(...color)
    doc.circle(PAGE.margin + 1.2, y - 1.1, 0.9, 'F')
    setText(9.5, C.ink, 'bold')
    const titleLines = doc.splitTextToSize(t(o.title), CONTENT_W - 6) as string[]
    titleLines.forEach((line) => {
      doc.text(line, PAGE.margin + 5, y)
      y += 4.6
    })
    paragraph(o.text, 9, C.text, 5)
    y += 2.5
  }

  // ---------- Förbättringsområden ----------
  const recs = buildRecommendations(analysis)
  sectionTitle('Konkreta förbättringsområden', 20)
  recs.forEach((r, i) => {
    ensureSpace(14)
    setText(9.5, C.accent, 'bold')
    doc.text(`${i + 1}.`, PAGE.margin, y)
    setText(9.5, C.ink, 'bold')
    const titleLines = doc.splitTextToSize(t(r.title), CONTENT_W - 6) as string[]
    titleLines.forEach((line) => {
      doc.text(line, PAGE.margin + 6, y)
      y += 4.6
    })
    paragraph(r.text, 9, C.text, 6)
    y += 2.5
  })

  // ---------- Kostnadsavvikelser ----------
  sectionTitle('Kostnadsavvikelser', 70)
  paragraph('Faktisk minus budgeterad kostnad. Positivt värde = dyrare än budget (tappad marginal). Diagrammet visar de tio största avvikelserna åt båda håll.', 8.5, C.muted)
  y += 2
  drawDeviationChart(doc, largestDeviations(projects, 10).sort((a, b) => b.costDeviation - a.costDeviation), y)
  y += Math.min(10, projects.length) * 7 + 10

  const byDeviation = [...projects].sort((a, b) => b.costDeviation - a.costDeviation)
  table(doc, {
    startY: y,
    margin: { left: PAGE.margin, right: PAGE.margin, bottom: 20 },
    head: [['Projekt', 'Budget', 'Utfall', 'Avvikelse', 'Avv. %', 'Status']],
    body: byDeviation.map((p) => [
      t(p.name),
      t(formatKr(p.budgetCost)),
      t(formatKr(p.actualCost)),
      t(formatKr(p.costDeviation, { sign: true })),
      t(formatPct(p.costDeviationPct, { sign: true })),
      t(STATUS_LABELS[p.status]),
    ]),
    ...tableStyle(),
    columnStyles: {
      0: { cellWidth: 58 },
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'left' },
    },
    didParseCell: (data: CellHookData) => {
      if (data.section !== 'body') return
      const p = byDeviation[data.row.index]
      if (data.column.index === 3 || data.column.index === 4) {
        if (p.costDeviation > 0) data.cell.styles.textColor = C.negative
        else if (p.costDeviation < 0) data.cell.styles.textColor = C.positive
      }
      if (data.column.index === 5) {
        data.cell.styles.textColor = STATUS_COLOR[p.status]
        data.cell.styles.fontStyle = 'bold'
      }
    },
  })
  y = lastTableY(doc) + 6

  // ---------- Kostnadsslag (om filen har dem) ----------
  if (totals.categories.length > 0) {
    const cats = totals.categories
    sectionTitle('Kostnadsslag', 40)
    paragraph(
      'Budget mot utfall per kostnadsslag för alla projekt. Visar var avvikelsen uppstod.' +
        (cats.some((c) => c.key === 'unallocated') ? ' "Ej fördelat" är skillnaden mellan totalkostnaden och summan av kostnadsslagen i filen.' : ''),
      8.5,
      C.muted,
    )
    y += 2
    const catBudget = cats.reduce((s, c) => s + c.budget, 0)
    const catActual = cats.reduce((s, c) => s + c.actual, 0)
    table(doc, {
      startY: y,
      margin: { left: PAGE.margin, right: PAGE.margin, bottom: 20 },
      head: [['Kostnadsslag', 'Budget', 'Utfall', 'Avvikelse', 'Avv. %', 'Andel av överskr.']],
      body: cats.map((c) => [
        t(c.label),
        t(formatKr(c.budget)),
        t(formatKr(c.actual)),
        t(formatKr(c.deviation, { sign: true })),
        t(formatPct(c.deviationPct, { sign: true })),
        t(c.shareOfOverrun !== null ? formatPct(c.shareOfOverrun, { digits: 0 }) : '–'),
      ]),
      foot: [['Totalt', t(formatKr(catBudget)), t(formatKr(catActual)), t(formatKr(catActual - catBudget, { sign: true })), '', '']],
      ...tableStyle(),
      footStyles: { fontStyle: 'bold', textColor: C.ink, fillColor: C.soft },
      columnStyles: { 0: { cellWidth: 52 }, 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
      didParseCell: (data: CellHookData) => {
        if (data.section !== 'body' || (data.column.index !== 3 && data.column.index !== 4)) return
        const dev = cats[data.row.index].deviation
        if (dev > 0.5) data.cell.styles.textColor = C.negative
        else if (dev < -0.5) data.cell.styles.textColor = C.positive
      },
    })
    y = lastTableY(doc) + 6
  }

  // ---------- Timavvikelser ----------
  const withHours = projects.filter((p) => p.hoursDeviation !== null)
  sectionTitle('Timavvikelser', 30)
  if (totals.hours && withHours.length > 0) {
    paragraph(
      `Totalt ${formatHours(totals.hours.actual)} mot budgeterade ${formatHours(totals.hours.budget)}: ${formatHours(totals.hours.deviation, { sign: true })} (${formatPct(totals.hours.deviationPct, { sign: true })}). ${totals.hours.overBudgetCount} av ${totals.hours.projectCount} projekt hade fler timmar än budgeterat.`,
      9,
    )
    y += 2
    const byHours = [...withHours].sort((a, b) => (b.hoursDeviation as number) - (a.hoursDeviation as number))
    table(doc, {
      startY: y,
      margin: { left: PAGE.margin, right: PAGE.margin, bottom: 20 },
      head: [['Projekt', 'Budget', 'Utfall', 'Avvikelse', 'Avv. %']],
      body: byHours.map((p) => [
        t(p.name),
        t(formatHours(p.budgetHours)),
        t(formatHours(p.actualHours)),
        t(formatHours(p.hoursDeviation, { sign: true })),
        t(formatPct(p.hoursDeviationPct, { sign: true })),
      ]),
      ...tableStyle(),
      columnStyles: { 0: { cellWidth: 70 }, 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
      didParseCell: (data: CellHookData) => {
        if (data.section !== 'body' || (data.column.index !== 3 && data.column.index !== 4)) return
        const dev = byHours[data.row.index].hoursDeviation as number
        if (dev > 0) data.cell.styles.textColor = C.negative
        else if (dev < 0) data.cell.styles.textColor = C.positive
      },
    })
    y = lastTableY(doc) + 6
  } else {
    paragraph('Filen innehöll inga timmar (budgeterade och faktiska), så timavvikelser kunde inte beräknas.', 9, C.muted)
  }

  // ---------- Projekt för projekt ----------
  sectionTitle('Projekt för projekt', 30)
  const byMargin = [...projects].sort((a, b) => (a.actualMarginPct ?? -Infinity) - (b.actualMarginPct ?? -Infinity))
  table(doc, {
    startY: y,
    margin: { left: PAGE.margin, right: PAGE.margin, bottom: 20 },
    head: [['Projekt', 'Intäkt', 'Planerad marg.', 'Faktisk marg.', 'Marg. %', 'Förändring', 'Status']],
    body: byMargin.map((p) => [
      t(p.projectId && p.projectId !== p.name ? `${p.projectId} ${p.name}` : p.name),
      t(formatKr(p.revenue)),
      t(formatPct(p.plannedMarginPct)),
      t(formatKr(p.actualMargin)),
      t(formatPct(p.actualMarginPct)),
      t(formatPts(p.marginChangePts)),
      t(STATUS_LABELS[p.status]),
    ]),
    ...tableStyle(),
    styles: { ...tableStyle().styles, fontSize: 7.8 },
    columnStyles: {
      0: { cellWidth: 50 },
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
    },
    didParseCell: (data: CellHookData) => {
      if (data.section !== 'body') return
      const p = byMargin[data.row.index]
      if ((data.column.index === 3 || data.column.index === 4) && p.actualMargin < 0) data.cell.styles.textColor = C.negative
      if (data.column.index === 5 && p.marginChangePts !== null) {
        if (p.marginChangePts < 0) data.cell.styles.textColor = C.negative
        else if (p.marginChangePts > 0) data.cell.styles.textColor = C.positive
      }
      if (data.column.index === 6) {
        data.cell.styles.textColor = STATUS_COLOR[p.status]
        data.cell.styles.fontStyle = 'bold'
      }
    },
  })
  y = lastTableY(doc) + 8

  // ---------- Definitioner ----------
  ensureSpace(50)
  setText(10, C.ink, 'bold')
  doc.text(t('Definitioner och statusgränser'), PAGE.margin, y)
  y += 5.5
  const defs = [
    'Planerad projektmarginal = intäkt − budgeterad kostnad. Faktisk projektmarginal = intäkt − faktisk kostnad.',
    'Kostnadsavvikelse = faktisk − budgeterad kostnad. Totala procentsatser räknas på summor, vägda efter intäkt.',
    'Förändring = faktisk marginal % − planerad marginal %, i procentenheter (p.e.).',
    `Kritisk: negativ projektmarginal, kostnader mer än ${THRESHOLDS.criticalCostOverrun * 100} % över budget eller marginal minst ${THRESHOLDS.criticalMarginDrop} p.e. under plan.`,
    `Bevaka: kostnader mer än ${THRESHOLDS.watchCostOverrun * 100} % över budget, marginal minst ${THRESHOLDS.watchMarginDrop} p.e. under plan eller timmar mer än ${THRESHOLDS.watchHoursOverrun * 100} % över budget.`,
    'Rapporten bygger enbart på uppgifterna i den importerade filen. Kontrollera underlaget innan beslut fattas.',
  ]
  for (const d of defs) paragraph(`•  ${d}`, 8, C.muted)

  // ---------- Sidfot på alla sidor ----------
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setDrawColor(...C.line)
    doc.setLineWidth(0.3)
    doc.line(PAGE.margin, PAGE.h - 12, PAGE.w - PAGE.margin, PAGE.h - 12)
    setText(7.5, C.muted)
    doc.text(t(`Marginalkoll · Internt underlag${options.companyName ? ` · ${options.companyName}` : ''}`), PAGE.margin, PAGE.h - 7.5)
    doc.text(`Sida ${i} av ${pages}`, PAGE.w - PAGE.margin, PAGE.h - 7.5, { align: 'right' })
  }

  return doc
}

/**
 * autoTable med rubrik- och summarad justerade som kolumnen (columnStyles
 * gäller annars bara tabellkroppen, så högerställda belopp fick vänsterställd rubrik).
 */
function table(doc: jsPDF, options: UserOptions) {
  const userHook = options.didParseCell
  autoTable(doc, {
    ...options,
    didParseCell: (data: CellHookData) => {
      if (data.section !== 'body') {
        const halign = options.columnStyles?.[data.column.index]?.halign
        if (halign) data.cell.styles.halign = halign
      }
      userHook?.(data)
    },
  })
}

function tableStyle() {
  return {
    theme: 'plain' as const,
    styles: { font: 'helvetica', fontSize: 8.3, cellPadding: { top: 1.8, bottom: 1.8, left: 2, right: 2 }, textColor: C.text, lineColor: C.line, lineWidth: 0 },
    headStyles: { fontStyle: 'bold' as const, textColor: C.muted, fillColor: C.soft, fontSize: 7.6 },
    alternateRowStyles: { fillColor: [251, 251, 252] as RGB },
  }
}

function lastTableY(doc: jsPDF): number {
  return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY
}

/** Divergerande stapeldiagram: överskridande åt höger (rött), besparing åt vänster (blått). */
function drawDeviationChart(doc: jsPDF, items: Analysis['projects'], top: number) {
  if (items.length === 0) return
  const labelW = 58
  const valueW = 26
  const chartX = PAGE.margin + labelW
  const chartW = CONTENT_W - labelW - valueW
  const maxAbs = Math.max(...items.map((p) => Math.abs(p.costDeviation)), 1)
  const hasNeg = items.some((p) => p.costDeviation < 0)
  const hasPos = items.some((p) => p.costDeviation > 0)
  const zeroX = hasNeg && hasPos ? chartX + chartW / 2 : hasNeg ? chartX + chartW : chartX
  const scale = (hasNeg && hasPos ? chartW / 2 : chartW) / maxAbs
  const rowH = 7
  const barH = 4

  items.forEach((p, i) => {
    const cy = top + i * rowH
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.8)
    doc.setTextColor(...C.text)
    const label = doc.splitTextToSize(t(p.name), labelW - 4)[0] as string
    doc.text(label, PAGE.margin, cy + barH - 0.6)
    const w = Math.max(Math.abs(p.costDeviation) * scale, 0.4)
    doc.setFillColor(...(p.costDeviation > 0 ? C.negative : C.accent))
    const x = p.costDeviation >= 0 ? zeroX : zeroX - w
    doc.rect(x, cy, w, barH, 'F')
    doc.setTextColor(...C.text)
    doc.text(t(formatKr(p.costDeviation, { sign: true })), PAGE.margin + CONTENT_W, cy + barH - 0.6, { align: 'right' })
  })
  doc.setDrawColor(...C.muted)
  doc.setLineWidth(0.3)
  doc.line(zeroX, top - 2, zeroX, top + items.length * rowH - 1)
}

/** Skapar och laddar ner rapporten. */
export function downloadReport(analysis: Analysis, options: ReportOptions = {}): Promise<void> {
  const doc = createReport(analysis, options)
  return saveFile(reportFileName(options.generatedAt), doc.output('blob'))
}
