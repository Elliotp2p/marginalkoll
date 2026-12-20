import { Link } from 'react-router-dom'
import { mailtoUrl } from '../config'

export function Privacy() {
  return (
    <article className="section prose-page">
      <div className="container narrow prose">
        <p className="eyebrow">Integritet och datahantering</p>
        <h1 className="section-title">Så hanteras era uppgifter</h1>
        <p className="section-lead">
          Marginalkoll är byggt för att projektekonomi ska kunna analyseras utan att lämna företaget. Här beskrivs exakt
          vad som händer med en fil ni väljer.
        </p>

        <h2>CSV-filen</h2>
        <ul>
          <li>Filen läses av er webbläsare med webbläsarens inbyggda filfunktioner. Den laddas inte upp till någon server.</li>
          <li>Tolkning, beräkningar, diagram och PDF-rapport görs i webbläsaren på er dator.</li>
          <li>
            Uppgifterna sparas inte – inte i webbläsarens lagring, inte i cookies och inte hos oss. När ni laddar om sidan
            eller stänger fliken är de borta.
          </li>
          <li>Filer större än 10 MB och fler än 10 000 rader avvisas, och filer som inte är text (t.ex. .xlsx) läses inte.</li>
        </ul>

        <h2>Sidan</h2>
        <ul>
          <li>Inga analys- eller spårningsverktyg, inga annonsskript och inga cookies används.</li>
          <li>Typsnitt och all kod levereras från samma server som sidan. Inga externa tjänster anropas.</li>
          <li>
            En strikt säkerhetspolicy (Content-Security-Policy) gör att sidan inte kan skicka data till andra domäner,
            även om en tredje part skulle försöka.
          </li>
        </ul>

        <h2>PDF-rapporten</h2>
        <p>
          Rapporten skapas i webbläsaren och sparas direkt på er dator. Den innehåller företagsuppgifter och bör hanteras
          som ett internt dokument.
        </p>

        <h2>Kontaktformuläret</h2>
        <p>
          Formuläret öppnar ert eget e-postprogram med meddelandet ifyllt. Inget skickas förrän ni själva trycker på
          skicka. Uppgifterna ni skickar använder vi bara för att svara er.
        </p>

        <h2>Frågor</h2>
        <p>
          <a href={mailtoUrl('Fråga om datahantering')}>Kontakta oss</a> om ni har frågor om hur uppgifter hanteras.{' '}
          <Link to="/analys">Till analysverktyget</Link>
        </p>
      </div>
    </article>
  )
}
