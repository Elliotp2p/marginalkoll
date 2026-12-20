import { Link } from 'react-router-dom'
import { ContactSection } from '../components/site/ContactSection'
import { HeroPreview } from '../components/site/HeroPreview'
import { Reveal } from '../components/site/Reveal'
import { Icon, type IconName } from '../components/Icon'
import { mailtoUrl } from '../config'
import { PILOT_REQUIREMENTS, PILOT_STEPS } from '../content/pilot'
import { sampleAnalysis, sampleObservations } from '../content/sample'
import { largestOverruns, THRESHOLDS } from '../lib/analysis'
import { formatKr, formatPct, formatPts } from '../lib/format'

const PROBLEMS = [
  {
    title: 'Överskridanden syns för sent',
    text: 'När slutfakturan är skickad går projektet inte att rädda. Men lärdomen går att ta med till nästa kalkyl – om den blir synlig.',
  },
  {
    title: 'Siffrorna finns, överblicken saknas',
    text: 'Budget och utfall ligger i olika system och Excel-flikar. Att jämföra projekt för projekt tar tid som ingen har.',
  },
  {
    title: 'Samma misstag i nästa anbud',
    text: 'Utan efterkalkyl återkommer de underskattade timmarna och de glömda posterna. Marginalen krymper utan att någon ser varför.',
  },
]

const STEPS = [
  {
    title: 'Exportera',
    text: 'Ta ut projektdata som CSV från ert projekt- eller ekonomisystem, eller spara er Excel-uppföljning som CSV. En rad per projekt.',
  },
  {
    title: 'Granska',
    text: 'Marginalkoll känner igen kolumnerna, tolkar svenska talformat och visar exakt hur varje rad lästs in – innan något räknas.',
  },
  {
    title: 'Agera',
    text: 'Se avvikelser, marginal och timmar per projekt, vilka jobb som drar ner resultatet och vad som är värt att ändra. Spara som PDF.',
  },
]

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'chart', title: 'Kostnadsavvikelse per projekt', text: 'Budget mot faktisk kostnad i kronor och procent, sorterat så att de största tappen syns först.' },
  { icon: 'target', title: 'Planerad mot faktisk marginal', text: 'Per projekt och totalt. Totalen vägs efter intäkt – ett stort projekt väger tyngre än ett litet.' },
  { icon: 'clock', title: 'Timmar och kostnadsslag', text: 'Se om avvikelsen ligger i arbetstid, material, underentreprenörer eller övriga kostnader.' },
  { icon: 'layers', title: 'Observationer och förbättringsområden', text: 'Konkreta punkter som bygger på era egna siffror, inte allmänna råd.' },
  { icon: 'report', title: 'PDF-rapport', text: 'Ett internt underlag till ledningsmötet eller genomgången med projektledarna.' },
  { icon: 'alert', title: 'Tydlig status', text: 'Enligt plan, Bevaka eller Kritisk – med fasta gränser som går att förklara för alla.' },
]

const FAQ = [
  {
    q: 'Vilka system fungerar Marginalkoll med?',
    a: 'Alla system och Excel-filer som kan sparas som CSV. Marginalkoll har inga direkta integrationer i dag – ni exporterar en fil och laddar upp den. Semikolon, komma, decimalkomma och svenska tecken från äldre Excel hanteras.',
  },
  {
    q: 'Hur ska filen se ut?',
    a: 'En rad per projekt med projektnamn eller projektnummer, intäkt, budgeterad kostnad och faktisk kostnad. Timmar, kund och kostnader per kostnadsslag (material, arbete, UE, övrigt) är valfria. Kolumnerna behöver inte heta något särskilt – ni ser och kan ändra hur de tolkas innan analysen. Det finns en mall att ladda ner i verktyget.',
  },
  {
    q: 'Laddas vår data upp någonstans?',
    a: 'Nej. Filen läses och analyseras i er webbläsare och skickas inte till någon server. Den sparas inte heller – när ni stänger fliken är den borta. PDF-rapporten skapas också lokalt.',
  },
  {
    q: 'Vad är skillnaden mellan projektmarginal och vinst?',
    a: 'Projektmarginal är intäkt minus direkta projektkostnader. Företagets vinst påverkas dessutom av omkostnader som lokaler, fordon och administration, samt avskrivningar, räntor och skatt. Marginalkoll visar projektmarginalen och kan uppskatta rörelseresultatet om ni anger era omkostnader.',
  },
  {
    q: 'När räknas ett projekt som kritiskt?',
    a: `När projektmarginalen är negativ, kostnaderna är mer än ${THRESHOLDS.criticalCostOverrun * 100} % över budget eller marginalen är minst ${THRESHOLDS.criticalMarginDrop} procentenheter lägre än planerat. "Bevaka" gäller från ${THRESHOLDS.watchCostOverrun * 100} % kostnadsöverskridande, ${THRESHOLDS.watchMarginDrop} procentenheters marginaltapp eller ${THRESHOLDS.watchHoursOverrun * 100} % fler timmar än budget.`,
  },
  {
    q: 'Ersätter Marginalkoll vår redovisning eller vårt projektsystem?',
    a: 'Nej. Marginalkoll är ett analysverktyg ovanpå de siffror ni redan har. Bokföring, fakturering och tidrapportering sköts som i dag.',
  },
  {
    q: 'Vad kostar det?',
    a: 'Upplägg och villkor för piloten går vi igenom i introsamtalet, innan ni bestämmer er. Hör av er så berättar vi mer.',
  },
]

export function Landing() {
  const t = sampleAnalysis.totals
  const topOverruns = largestOverruns(sampleAnalysis.projects, 3)

  return (
    <>
      {/* ---------- Hero ---------- */}
      <section className="hero">
        <div className="container hero__inner">
          <div className="hero__copy">
            <p className="eyebrow">Projektuppföljning för bygg och hantverk</p>
            <h1 className="hero__title">Se vilka projekt som äter upp er marginal.</h1>
            <p className="hero__lead">
              Marginalkoll jämför budget mot utfall för varje projekt – kostnader, timmar och marginal – och visar var
              företaget tappar pengar. Ladda upp en CSV-export och få svaret direkt.
            </p>
            <div className="hero__actions">
              <Link to="/analys?demo=1" className="btn btn--primary btn--lg">
                Se demon med exempeldata
              </Link>
              <Link to="/analys" className="btn btn--secondary btn--lg">
                Analysera egen fil
              </Link>
            </div>
            <ul className="hero__facts">
              <li>
                <Icon name="check" size={16} /> Ingen registrering
              </li>
              <li>
                <Icon name="lock" size={16} /> Filen lämnar inte er dator
              </li>
              <li>
                <Icon name="file" size={16} /> Fungerar med CSV från Excel
              </li>
            </ul>
          </div>
          <div className="hero__visual">
            <HeroPreview />
          </div>
        </div>
      </section>

      {/* ---------- Problem ---------- */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <p className="eyebrow">Problemet</p>
            <h2 className="section-title">Kalkylen säger en sak. Utfallet en annan.</h2>
            <p className="section-lead">
              I många bygg- och hantverksföretag blir marginalen lägre än planerat utan att det är tydligt var den tog
              vägen. Det är sällan brist på siffror – det är brist på tid att ställa dem mot varandra.
            </p>
          </Reveal>
          <div className="card-grid card-grid--3">
            {PROBLEMS.map((p, i) => (
              <Reveal key={p.title} className="card card--problem" delay={i * 70}>
                <span className="card__num">0{i + 1}</span>
                <h3 className="card__title">{p.title}</h3>
                <p>{p.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Så fungerar det ---------- */}
      <section className="section section--tinted" id="sa-fungerar-det">
        <div className="container">
          <Reveal className="section-head">
            <p className="eyebrow">Så fungerar det</p>
            <h2 className="section-title">Från export till svar på några minuter</h2>
          </Reveal>
          <ol className="steps">
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.title} className="step" delay={i * 80}>
                <span className="step__num">{i + 1}</span>
                <h3 className="step__title">{s.title}</h3>
                <p>{s.text}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- Funktioner ---------- */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <p className="eyebrow">Det här får ni</p>
            <h2 className="section-title">Svar på frågorna som avgör lönsamheten</h2>
            <p className="section-lead">Vilka projekt gick sämre än planerat? Hur mycket kostade det? Var det timmarna eller något annat?</p>
          </Reveal>
          <div className="card-grid card-grid--3">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} className="feature" delay={(i % 3) * 60}>
                <span className="feature__icon">
                  <Icon name={f.icon} size={20} />
                </span>
                <h3 className="feature__title">{f.title}</h3>
                <p>{f.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Demo ---------- */}
      <section className="section section--ink" id="demo">
        <div className="container">
          <div className="demo">
            <Reveal className="demo__copy">
              <p className="eyebrow eyebrow--light">Demo</p>
              <h2 className="section-title">Så här ser en analys ut</h2>
              <p className="section-lead">
                Tolv påhittade projekt från ett byggföretag: badrum, tak, stambyte, fasad. Planerad marginal{' '}
                {formatPct(t.plannedMarginPct)}, utfall {formatPct(t.actualMarginPct)}. Demon visar exakt vad ni får med
                en egen fil.
              </p>
              <div className="demo__kpis">
                <div>
                  <span className="demo__kpi-label">Kostnadsavvikelse</span>
                  <span className="demo__kpi-value">{formatKr(t.costDeviation, { sign: true })}</span>
                </div>
                <div>
                  <span className="demo__kpi-label">Marginal mot plan</span>
                  <span className="demo__kpi-value">{formatPts(t.marginChangePts)}</span>
                </div>
              </div>
              <Link to="/analys?demo=1" className="btn btn--light btn--lg">
                Öppna hela demon <Icon name="arrowRight" size={18} />
              </Link>
            </Reveal>
            <Reveal className="demo__panel" delay={100}>
              <p className="demo__panel-title">Viktigaste observationerna</p>
              <ul className="demo__obs">
                {sampleObservations.slice(0, 3).map((o) => (
                  <li key={o.id} className={`insight insight--${o.tone}`}>
                    <span className="insight__marker" aria-hidden="true" />
                    <div>
                      <h3 className="insight__title">{o.title}</h3>
                      <p>{o.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="demo__panel-title">Störst överskridande</p>
              <ul className="demo__list">
                {topOverruns.map((p) => (
                  <li key={p.line}>
                    <span>{p.name}</span>
                    <strong>{formatKr(p.costDeviation, { sign: true })}</strong>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ---------- Projektmarginal vs vinst ---------- */}
      <section className="section" id="begrepp">
        <div className="container concept">
          <Reveal className="concept__copy">
            <p className="eyebrow">Rätt siffra för rätt fråga</p>
            <h2 className="section-title">Projektmarginal är inte vinst</h2>
            <p className="section-lead">
              Ett projekt kan ha god marginal och företaget ändå gå med förlust – om omkostnaderna är för höga. Marginalkoll
              håller isär begreppen, så att ni vet vad siffran faktiskt säger.
            </p>
            <p className="muted">
              Analysen visar projektmarginalen. Anger ni omkostnaderna för samma period räknas även ett uppskattat
              rörelseresultat fram.
            </p>
          </Reveal>
          <Reveal className="concept__ladder" delay={80}>
            <div className="ladder">
              <div className="ladder__row">
                <span>Projektintäkter</span>
              </div>
              <div className="ladder__row ladder__row--minus">
                <span>− Direkta projektkostnader</span>
                <span className="ladder__note">material, arbete, UE, maskiner</span>
              </div>
              <div className="ladder__row ladder__row--result is-highlight">
                <span>= Projektmarginal</span>
                <span className="ladder__tag">Marginalkoll</span>
              </div>
              <div className="ladder__row ladder__row--minus">
                <span>− Omkostnader</span>
                <span className="ladder__note">lokaler, fordon, administration</span>
              </div>
              <div className="ladder__row ladder__row--result">
                <span>= Rörelseresultat</span>
                <span className="ladder__tag ladder__tag--soft">om ni anger omkostnader</span>
              </div>
              <div className="ladder__row ladder__row--minus">
                <span>− Finansiella poster och skatt</span>
              </div>
              <div className="ladder__row ladder__row--result">
                <span>= Årets resultat</span>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ---------- Säkerhet ---------- */}
      <section className="section section--tinted" id="sakerhet">
        <div className="container">
          <Reveal className="section-head">
            <p className="eyebrow">Säkerhet</p>
            <h2 className="section-title">Era siffror stannar hos er</h2>
            <p className="section-lead">Projektekonomi är känslig information. Därför är Marginalkoll byggt så att den aldrig behöver lämna er dator.</p>
          </Reveal>
          <div className="card-grid card-grid--4">
            {[
              { icon: 'lock' as const, title: 'Analys i webbläsaren', text: 'CSV-filen läses och beräknas lokalt. Den skickas inte till någon server.' },
              { icon: 'trash' as const, title: 'Inget sparas', text: 'Datan finns bara i fliken medan ni arbetar. Stäng fliken så är den borta.' },
              { icon: 'eye' as const, title: 'Ingen spårning', text: 'Inga analysverktyg, annonsskript eller externa typsnitt laddas på sidan.' },
              { icon: 'shield' as const, title: 'Låst säkerhetspolicy', text: 'En strikt säkerhetspolicy (CSP) hindrar sidan från att skicka data till andra domäner.' },
            ].map((s, i) => (
              <Reveal key={s.title} className="card card--security" delay={i * 60}>
                <span className="feature__icon">
                  <Icon name={s.icon} size={20} />
                </span>
                <h3 className="card__title">{s.title}</h3>
                <p>{s.text}</p>
              </Reveal>
            ))}
          </div>
          <p className="section-foot">
            <Link to="/integritet" className="text-link">
              Läs mer om hur data hanteras <Icon name="arrowRight" size={16} />
            </Link>
          </p>
        </div>
      </section>

      {/* ---------- Pilot ---------- */}
      <section className="section" id="pilot">
        <div className="container pilot">
          <Reveal className="pilot__intro">
            <p className="eyebrow">Pilot</p>
            <h2 className="section-title">Testa Marginalkoll på era egna projekt</h2>
            <p className="section-lead">
              Vi söker bygg- och hantverksföretag som vill testa Marginalkoll på riktiga projekt. Ni får en genomgång av
              lönsamheten i era projekt – vi får veta vad verktyget behöver bli bättre på.
            </p>
            <div className="pilot__needs">
              <h3 className="pilot__needs-title">Det här behöver ni</h3>
              <ul className="check-list">
                {PILOT_REQUIREMENTS.map((r) => (
                  <li key={r}>
                    <Icon name="check" size={18} />
                    {r}
                  </li>
                ))}
              </ul>
            </div>
            <a className="btn btn--primary btn--lg" href={mailtoUrl('Intresseanmälan: pilot med Marginalkoll')}>
              <Icon name="mail" size={18} /> Anmäl intresse för pilot
            </a>
          </Reveal>
          <ol className="timeline">
            {PILOT_STEPS.map((s, i) => (
              <Reveal as="li" key={s.title} className="timeline__item" delay={i * 70}>
                <span className="timeline__dot">{i + 1}</span>
                <div>
                  <h3 className="timeline__title">{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section className="section section--tinted" id="fragor">
        <div className="container faq">
          <Reveal className="section-head section-head--left">
            <p className="eyebrow">Vanliga frågor</p>
            <h2 className="section-title">Bra att veta</h2>
          </Reveal>
          <div className="faq__list">
            {FAQ.map((f) => (
              <details key={f.q} className="faq__item">
                <summary>
                  <span>{f.q}</span>
                  <span className="faq__icon" aria-hidden="true" />
                </summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <ContactSection />
    </>
  )
}
