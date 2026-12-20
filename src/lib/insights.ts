/**
 * Observationer och förbättringsområden.
 *
 * Allt härleds direkt ur siffrorna i filen med fasta regler – inga gissningar
 * om orsaker som inte syns i datan. Formuleringarna säger "kan tyda på" där
 * det är en tolkning snarare än ett faktum.
 */

import { largestOverruns, THRESHOLDS, type Analysis, type CategoryTotal } from './analysis'
import type { CategoryKey } from './importer'
import { formatHours, formatKr, formatPct, formatPts, joinSv, pluralize } from './format'

export type InsightTone = 'negative' | 'positive' | 'neutral'

export interface Insight {
  id: string
  tone: InsightTone
  title: string
  text: string
}

export interface Recommendation {
  id: string
  title: string
  text: string
}

export function buildObservations(analysis: Analysis): Insight[] {
  const { totals: t, projects } = analysis
  const out: Insight[] = []
  if (projects.length === 0) return out

  // 1. Helheten
  if (t.actualMarginPct !== null && t.plannedMarginPct !== null && t.marginChangePts !== null) {
    const diff = t.marginChangePts
    const direction = diff < -0.05 ? 'lägre' : diff > 0.05 ? 'högre' : 'samma som'
    out.push({
      id: 'total-margin',
      tone: diff < -0.05 ? 'negative' : diff > 0.05 ? 'positive' : 'neutral',
      title: `Projektmarginal ${formatPct(t.actualMarginPct)} mot planerade ${formatPct(t.plannedMarginPct)}`,
      text:
        direction === 'samma som'
          ? `Projekten gav totalt ${formatKr(t.actualMargin)} i projektmarginal, i nivå med kalkylen.`
          : `Projekten gav totalt ${formatKr(t.actualMargin)} i projektmarginal. Det är ${formatPts(Math.abs(diff), { sign: false })} ${direction} än planerat, en skillnad på ${formatKr(Math.abs(t.costDeviation))}.`,
    })
  }

  // 2. Var pengarna tappas – koncentration av överskridanden
  const overruns = largestOverruns(projects, projects.length)
  if (overruns.length > 0) {
    const top = overruns.slice(0, Math.min(3, overruns.length))
    const topSum = top.reduce((a, p) => a + p.costDeviation, 0)
    const share = t.overrunTotal > 0 ? topSum / t.overrunTotal : 0
    const names = top.map((p) => p.name)
    const text =
      overruns.length === 1
        ? `${names[0]} är det enda projektet som blev dyrare än budget, med ${formatKr(top[0].costDeviation)}.`
        : `${overruns.length} av ${projects.length} projekt blev dyrare än budget, totalt ${formatKr(t.overrunTotal)}. ${joinSv(names)} står för ${formatPct(share, { digits: 0 })} av överskridandet.`
    out.push({
      id: 'overrun-concentration',
      tone: 'negative',
      title: `${formatKr(t.overrunTotal)} över budget i projekt som gick sämre än planerat`,
      text,
    })
  } else {
    out.push({
      id: 'no-overruns',
      tone: 'positive',
      title: 'Inget projekt blev dyrare än budget',
      text: 'Samtliga projekt landade på eller under budgeterad kostnad.',
    })
  }

  // 3. Förlustprojekt
  const losses = projects.filter((p) => p.actualMargin < 0).sort((a, b) => a.actualMargin - b.actualMargin)
  if (losses.length > 0) {
    const list = losses.slice(0, 3).map((p) => `${p.name} (${formatKr(p.actualMargin)})`)
    const lossSum = losses.reduce((a, p) => a + p.actualMargin, 0)
    out.push({
      id: 'loss-projects',
      tone: 'negative',
      title: `${pluralize(losses.length, 'projekt', 'projekt')} med negativ projektmarginal`,
      text: `${joinSv(list)}${losses.length > 3 ? ` med flera` : ''}. Tillsammans ${formatKr(lossSum)} – kostnaderna översteg intäkterna redan innan omkostnader.`,
    })
  }

  // 4. Timmar
  if (t.hours && t.hours.deviationPct !== null) {
    const h = t.hours
    const heavy = projects.filter((p) => p.hoursDeviationPct !== null && p.hoursDeviationPct > THRESHOLDS.watchHoursOverrun)
    const over = h.deviation > 0
    out.push({
      id: 'hours',
      tone: h.deviationPct !== null && h.deviationPct > 0.02 ? 'negative' : h.deviationPct !== null && h.deviationPct < -0.02 ? 'positive' : 'neutral',
      title: over
        ? `${formatHours(h.deviation)} mer arbetstid än budgeterat (${formatPct(h.deviationPct, { sign: true })})`
        : `${formatHours(Math.abs(h.deviation))} mindre arbetstid än budgeterat (${formatPct(h.deviationPct, { sign: true })})`,
      text:
        heavy.length > 0
          ? `I ${pluralize(heavy.length, 'projekt', 'projekt')} överskreds timbudgeten med mer än ${THRESHOLDS.watchHoursOverrun * 100} %: ${joinSv(heavy.slice(0, 4).map((p) => p.name))}${heavy.length > 4 ? ' m.fl.' : ''}.`
          : `Inget projekt överskred timbudgeten med mer än ${THRESHOLDS.watchHoursOverrun * 100} %.`,
    })
  }

  // 5. Kostnadsslag
  if (t.categories.length > 0) {
    const over = categoryOverruns(t.categories)
    if (over.length > 0) {
      const [top, second] = over
      const projectsWithCategories = projects.filter((p) => p.categories.length > 0).length
      out.push({
        id: 'category-driver',
        tone: 'negative',
        title: `Störst avvikelse i ${top.key === 'unallocated' ? 'ej fördelade kostnader' : top.label.toLowerCase()}: ${formatKr(top.deviation, { sign: true })}`,
        text:
          `${top.label} blev ${formatKr(top.deviation)} dyrare än budget` +
          (top.deviationPct !== null ? ` (${formatPct(top.deviationPct, { sign: true })})` : '') +
          (over.length > 1 && top.shareOfOverrun !== null ? ` och står för ${formatPct(top.shareOfOverrun, { digits: 0 })} av överskridandet per kostnadsslag` : '') +
          `. Överskridandet syns i ${top.projectsOver} av ${projectsWithCategories} projekt.` +
          (second ? ` Därefter kommer ${second.label.toLowerCase()} med ${formatKr(second.deviation, { sign: true })}.` : ''),
      })
    } else {
      out.push({
        id: 'category-ok',
        tone: 'positive',
        title: 'Alla kostnadsslag höll budget',
        text: 'Material, arbete, underentreprenörer och övriga kostnader landade sammantaget på eller under budget.',
      })
    }
  }

  // 6. Samband timmar och kostnader
  const costOver = projects.filter((p) => p.costDeviationPct !== null && p.costDeviationPct > THRESHOLDS.watchCostOverrun && p.hoursDeviationPct !== null)
  if (costOver.length >= 2) {
    const alsoHours = costOver.filter((p) => (p.hoursDeviationPct as number) > THRESHOLDS.watchCostOverrun)
    if (alsoHours.length / costOver.length >= 0.6) {
      out.push({
        id: 'hours-driver',
        tone: 'neutral',
        title: 'Arbetstiden följer med kostnadsöverskridandena',
        text: `I ${alsoHours.length} av ${costOver.length} projekt som gick mer än ${THRESHOLDS.watchCostOverrun * 100} % över kostnadsbudget överskreds även timbudgeten. Det kan tyda på att tidsåtgången är en huvudorsak snarare än materialpriser.`,
      })
    } else if (alsoHours.length / costOver.length <= 0.3 && t.categories.length === 0) {
      out.push({
        id: 'non-hours-driver',
        tone: 'neutral',
        title: 'Överskridandena beror inte främst på arbetstid',
        text: `Bara ${alsoHours.length} av ${costOver.length} projekt med kostnadsöverskridande hade också fler timmar än budgeterat. Avvikelsen kan istället ligga i material, underentreprenörer eller andra kostnader.`,
      })
    }
  }

  // 7. Projekt som gick bättre
  if (t.underBudgetCount > 0) {
    out.push({
      id: 'underruns',
      tone: 'positive',
      title: `${pluralize(t.underBudgetCount, 'projekt', 'projekt')} blev billigare än budget`,
      text: `Tillsammans ${formatKr(t.underrunTotal)} under budget. Titta på vad som fungerade i dessa projekt – kalkyl, bemanning eller inköp – och använd det som referens.`,
    })
  }

  // 8. Kund med störst avvikelse
  const byCustomer = new Map<string, number>()
  for (const p of projects) {
    if (!p.customer) continue
    byCustomer.set(p.customer, (byCustomer.get(p.customer) ?? 0) + p.costDeviation)
  }
  if (byCustomer.size >= 2) {
    const [worst, dev] = [...byCustomer.entries()].sort((a, b) => b[1] - a[1])[0]
    if (dev > 0 && t.overrunTotal > 0 && dev / t.overrunTotal >= 0.4) {
      out.push({
        id: 'customer',
        tone: 'neutral',
        title: `Störst avvikelse hos kunden ${worst}`,
        text: `Projekten för ${worst} gick sammantaget ${formatKr(dev)} över budget. Se över kalkylunderlag och avtal för den kunden.`,
      })
    }
  }

  return out
}

export function buildRecommendations(analysis: Analysis): Recommendation[] {
  const { totals: t, projects } = analysis
  const out: Recommendation[] = []
  if (projects.length === 0) return out

  const overruns = largestOverruns(projects, 3)
  const topShare = t.overrunTotal > 0 ? overruns.reduce((a, p) => a + p.costDeviation, 0) / t.overrunTotal : 0
  const overShare = t.overBudgetCount / projects.length

  if (overruns.length > 0 && (topShare >= 0.5 || overruns.length <= 3)) {
    out.push({
      id: 'post-calc',
      title: `Gör efterkalkyl på ${joinSv(overruns.map((p) => p.name))}`,
      text: `De står för ${formatPct(topShare, { digits: 0 })} av överskridandet. Gå igenom var kostnaderna avvek – arbete, material, underentreprenörer, maskiner – och om ÄTA-arbeten har fakturerats. Ta med lärdomarna till nästa liknande anbud.`,
    })
  }

  // Kostnadsslag som står för en stor del av överskridandet (alltid det största).
  categoryOverruns(t.categories)
    .filter((c, i) => i === 0 || (c.shareOfOverrun ?? 0) >= 0.3)
    .slice(0, 2)
    .forEach((c) => out.push(categoryRecommendation(c)))

  if (overShare > 0.5 && projects.length >= 4) {
    out.push({
      id: 'systematic',
      title: 'Se över kalkylmodellen, inte bara enskilda projekt',
      text: `${formatPct(overShare, { digits: 0 })} av projekten blev dyrare än budget. När avvikelserna är så spridda tyder det på systematiskt för låga kalkyler, till exempel för lite tid, för låga materialpriser eller saknade poster för etablering och oförutsett.`,
    })
  }

  if (t.hours && t.hours.deviationPct !== null && t.hours.deviationPct > 0.1) {
    out.push({
      id: 'hours',
      title: 'Justera tidsåtgången i kalkylen',
      text: `Timmarna blev ${formatPct(t.hours.deviationPct)} fler än budgeterat. Använd utfallet som underlag för nästa kalkyl och följ upp rapporterade timmar mot budget varje vecka under projektet, så att avvikelser upptäcks medan de går att påverka.`,
    })
  }

  const losses = projects.filter((p) => p.actualMargin < 0)
  if (losses.length > 0) {
    out.push({
      id: 'losses',
      title: 'Gå igenom förlustprojekten med projektledarna',
      text: `${joinSv(losses.slice(0, 4).map((p) => p.name))}${losses.length > 4 ? ' m.fl.' : ''} har negativ projektmarginal. Kontrollera om alla tilläggsarbeten är debiterade, om det finns kostnader som felaktigt bokats på projektet och vad som skiljde dessa jobb från de lönsamma.`,
    })
  }

  if (t.marginChangePts !== null && t.marginChangePts <= -THRESHOLDS.watchMarginDrop) {
    out.push({
      id: 'pricing',
      title: 'Räkna på påslaget i nya anbud',
      text: `Planerad marginal var ${formatPct(t.plannedMarginPct)} men utfallet blev ${formatPct(t.actualMarginPct)}. Om avvikelsen återkommer behöver påslaget i anbuden höjas eller riskerna prissättas tydligare.`,
    })
  }

  const flagged = t.statusCounts.watch + t.statusCounts.critical
  if (flagged / projects.length >= 0.3) {
    out.push({
      id: 'forecast',
      title: 'Inför löpande prognos under projektets gång',
      text: `${pluralize(flagged, 'projekt', 'projekt')} av ${projects.length} hamnade i "Bevaka" eller "Kritisk". Jämför upparbetad kostnad och timmar mot budget varannan vecka och gör en ny slutprognos när avvikelsen passerar ${THRESHOLDS.watchCostOverrun * 100} %.`,
    })
  }

  if (out.length === 0) {
    out.push({
      id: 'keep-going',
      title: 'Fortsätt följa upp på samma sätt',
      text: 'Projekten följer budget väl. Gör analysen regelbundet, till exempel varje månad eller kvartal, så att avvikelser fångas tidigt.',
    })
  }

  return out
}

/** Kostnadsslag dyrare än budget, störst överskridande först. */
function categoryOverruns(categories: CategoryTotal[]): CategoryTotal[] {
  return categories.filter((c) => c.deviation >= 1).sort((a, b) => b.deviation - a.deviation)
}

const CATEGORY_ADVICE: Record<CategoryKey, { title: string; text: (amount: string) => string }> = {
  labor: {
    title: 'Se över tidsåtgång och bemanning',
    text: (amount) =>
      `Arbetskostnaden blev ${amount} över budget. Jämför kalkylerad och faktisk tid per moment, kontrollera bemanningen och om väntetider, omarbete eller ändrade förutsättningar har drivit upp tiden.`,
  },
  material: {
    title: 'Se över materialpriser och inköp',
    text: (amount) =>
      `Materialkostnaden blev ${amount} över budget. Kontrollera att kalkylen bygger på aktuella priser, jämför inköpen med leverantörsavtalen, följ upp spill och se till att material till ÄTA-arbeten faktureras vidare.`,
  },
  subcontract: {
    title: 'Se över avtalen med underentreprenörer',
    text: (amount) =>
      `Underentreprenörerna kostade ${amount} mer än budgeterat. Gå igenom avtal, avgränsningar och hur ÄTA hanteras mot UE – och kontrollera att tillägg från UE även har debiterats beställaren.`,
  },
  other: {
    title: 'Se över maskiner, hyror och transporter',
    text: (amount) =>
      `Övriga kostnader blev ${amount} över budget. Kontrollera hyrtider för maskiner och bodar, transporter och etablering, och att posterna finns med i kalkylen.`,
  },
  unallocated: {
    title: 'Fördela alla kostnader på kostnadsslag',
    text: (amount) =>
      `${amount} av kostnadsöverskridandet går inte att knyta till ett kostnadsslag, eftersom kostnadsslagen i filen inte summerar till totalkostnaden. Se över kontoplanen eller exporten så att alla kostnader hamnar på ett kostnadsslag.`,
  },
}

function categoryRecommendation(c: CategoryTotal): Recommendation {
  const advice = CATEGORY_ADVICE[c.key]
  return { id: `category-${c.key}`, title: advice.title, text: advice.text(formatKr(c.deviation)) }
}
