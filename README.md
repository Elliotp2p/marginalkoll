# Marginalkoll

Projektuppföljning för svenska bygg- och hantverksföretag. Marginalkoll läser en
CSV-export med en rad per projekt och jämför budget mot utfall: kostnader,
timmar och marginal. Den visar vilka projekt som går sämre än planerat och var
företaget tappar pengar, och skapar en PDF-rapport för internt bruk.

All behandling sker i webbläsaren. Filen laddas inte upp till någon server och
sparas inte.

## Kom igång

Kräver Node.js 20 eller senare.

```bash
npm install
npm run dev        # utvecklingsserver på http://localhost:5173
```

| Kommando            | Vad det gör                                          |
| ------------------- | ---------------------------------------------------- |
| `npm run dev`       | Startar utvecklingsservern                           |
| `npm run build`     | Typkontroll och produktionsbygge till `dist/`        |
| `npm run preview`   | Kör produktionsbygget lokalt (http://localhost:4173) |
| `npm test`          | Kör alla tester (Vitest)                             |
| `npm run typecheck` | TypeScript-kontroll                                  |
| `npm run lint`      | Lint (oxlint, varningar räknas som fel)              |
| `npm run check`     | Allt ovan i följd                                    |

Demo med exempeldata: http://localhost:5173/analys?demo=1

## Innan publicering

1. **Kontaktuppgifter** – `kontakt@marginalkoll.se` är en platshållare.
   Sätt miljövariabeln `VITE_CONTACT_EMAIL` i hostingtjänsten, eller ändra
   `DEFAULT_CONTACT_EMAIL` i `src/config.ts`. `npm run build` skriver en
   varning så länge platshållaren används. Telefon (valfritt) anges i samma fil.
2. **Pilottexter** – granska `src/content/pilot.ts` och FAQ-svaret om pris i
   `src/pages/Landing.tsx`. Inga priser eller platsantal anges i dag.
3. **Domän** – när domänen är bestämd: lägg gärna till `og:url` och en
   delningsbild (`og:image`, absolut adress) i `index.html`.

## Publicering

Sidan är helt statisk (`dist/`) och behöver ingen server, databas eller
API-nycklar. Inget publiceras automatiskt – stegen nedan görs av ägaren.

| Fil                        | Syfte                                                         |
| -------------------------- | ------------------------------------------------------------- |
| `netlify.toml`             | Byggkommando (`npm run build`), mapp (`dist`), Node 22        |
| `public/_headers`          | CSP, HSTS, X-Frame-Options m.fl. (Netlify och Cloudflare Pages) |
| `public/_redirects`        | Alla sökvägar → `index.html` (React Router)                   |
| `public/robots.txt`        | Tillåter indexering av startsidan, inte analysverktyget       |
| `.github/workflows/ci.yml` | Kör `npm run check` vid varje push och pull request           |

**Netlify:** *Add new site → Import from Git* → välj repot. Inställningarna
läses från `netlify.toml`. Lägg till `VITE_CONTACT_EMAIL` under
*Site configuration → Environment variables*.

**Cloudflare Pages:** *Workers & Pages → Create → Pages → Connect to Git*.
Build command `npm run build`, output directory `dist`, miljövariabler
`NODE_VERSION=22` och `VITE_CONTACT_EMAIL`.

**Annan värd:** ladda upp innehållet i `dist/`, skicka headers motsvarande
`public/_headers` och låt alla sökvägar svara med `index.html`.

## Struktur

```
src/
  lib/                 Kärnlogik utan UI – fullt testad
    csv.ts             Avkodning (UTF-8/Windows-1252), avgränsare, RFC 4180-tolkning
    numbers.ts         Svenska/internationella talformat, decimaltecken
    columns.ts         Igenkänning av kolumnnamn, rubrikrad, validering av mappning
    importer.ts        Fil → validerade projektrader, med förklaring för varje rad
    analysis.ts        Marginaler, avvikelser, status, totaler
    insights.ts        Observationer och förbättringsområden (regelbaserade)
    pdf.ts             PDF-rapport (jsPDF, laddas först vid behov)
  components/
    analysis/          Uppladdning, granskning, dashboard, projekttabell
    charts/            Stapeldiagram i HTML/CSS med tooltip och tangentbordsstöd
    site/              Sidhuvud, sidfot, kontaktformulär, hero
  pages/               Startsida, analys, integritet, 404
  content/             Redigerbara texter (pilot) och exempelanalys
  styles/              Designsystem (CSS-variabler, inga ramverk)
```

## Beräkningar

Alla belopp exkl. moms.

| Mått                      | Formel                                        |
| ------------------------- | --------------------------------------------- |
| Planerad projektmarginal  | intäkt − budgeterad kostnad                   |
| Faktisk projektmarginal   | intäkt − faktisk kostnad                      |
| Kostnadsavvikelse         | faktisk − budgeterad kostnad (positiv = dyrare) |
| Marginal %                | marginal / intäkt                             |
| Förändring (p.e.)         | faktisk marginal % − planerad marginal %      |
| Timavvikelse              | faktiska − budgeterade timmar                 |
| Avvikelse per kostnadsslag | utfall − budget för material, arbete, UE, övrigt |

- Totala procentsatser räknas på summor (vägda efter intäkt), aldrig som
  medelvärde av projektens procent.
- Summor räknas i ören för att undvika flyttalsfel.
- **Projektmarginal är inte vinst.** Omkostnader, avskrivningar, finansiella
  poster och skatt ingår inte. Ett uppskattat rörelseresultat visas bara om
  användaren själv anger omkostnaderna.

Status (gränser i `THRESHOLDS` i `src/lib/analysis.ts`):

- **Kritisk** – negativ projektmarginal, kostnader > 15 % över budget eller
  marginal ≥ 10 p.e. under plan.
- **Bevaka** – kostnader > 5 % över budget, marginal ≥ 3 p.e. under plan eller
  timmar > 15 % över budget.

## CSV-import

- Semikolon, komma och tabb identifieras automatiskt (även Excels `sep=`-rad).
- UTF-8 med/utan BOM och Windows-1252 (äldre svensk Excel).
- Talformat: `1 234,50`, `1.234,50`, `1,234.50`, `−1 200 kr`, `(500)`, `12 h`,
  `1,23E+05`. `tkr` avvisas medvetet i stället för att tyst ge fel skala.
- Kolumnnamn känns igen i många varianter ("Kalkylkostnad", "Utfall kostnad",
  "Timbudget" …) och kan alltid ändras manuellt.
- Titelrader före tabellen hoppas över; summarader ("Summa", "Totalt") räknas
  inte som projekt.
- Varje rad får en status: importerad, importerad med varning, felaktig (räknas
  inte, med orsak och radnummer), summarad eller tom. Ingen rad försvinner utan
  förklaring.
- Kostnadsslag (valfritt): budget och utfall för material, arbete,
  underentreprenörer och övrigt. Tom cell = 0 kr. Finns ingen totalkostnad
  räknas den fram ur kostnadsslagen. Finns den, jämförs den med summan av
  kostnadsslagen: skillnaden visas som "Ej fördelat" och ger en varning om den
  är större än 0,5 % (minst 1 kr).
- Gränser: 10 MB och 10 000 rader. `.xlsx` avvisas med instruktion om hur man
  sparar som CSV.

## Säkerhet

- Ingen backend, inga API-nycklar, inga cookies, ingen lokal lagring av
  kunddata, inga analys- eller spårningsskript.
- Typsnitt levereras från samma domän (inga externa anrop).
- Strikt Content-Security-Policy i produktionsbygget (`connect-src 'self'`),
  plus headers i `public/_headers`.
- Inga källkartor i produktionsbygget.
- Kontaktformuläret öppnar besökarens e-postprogram (`mailto:`) – inget skickas
  automatiskt.
