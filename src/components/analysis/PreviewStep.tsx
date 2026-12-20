import { useMemo, useState } from 'react'
import { COST_CATEGORIES, FIELDS, mappedCategories, validateMapping, type ColumnMapping, type FieldDef, type FieldKey } from '../../lib/columns'
import { DELIMITER_LABELS, type Delimiter } from '../../lib/csv'
import { formatHours, formatInt, formatKr, pluralize } from '../../lib/format'
import { getHeaders, type ImportDraft, type ImportIssue, type ImportResult, type RowOutcome } from '../../lib/importer'
import type { DecimalSeparator } from '../../lib/numbers'
import { Icon } from '../Icon'

interface Props {
  draft: ImportDraft
  mapping: ColumnMapping
  result: ImportResult
  isSample: boolean
  onMappingChange: (m: ColumnMapping) => void
  onOverridesChange: (o: Partial<Pick<ImportDraft, 'delimiter' | 'decimal' | 'headerRowIndex'>>) => void
  onBack: () => void
  onAnalyze: () => void
}

const STATUS_TEXT: Record<RowOutcome['status'], string> = {
  ok: 'Importeras',
  warning: 'Importeras, med varning',
  error: 'Räknas inte',
  summary: 'Summarad, hoppas över',
  empty: 'Tom rad',
}

const ROW_LIMIT = 100

export function PreviewStep({ draft, mapping, result, isSample, onMappingChange, onOverridesChange, onBack, onAnalyze }: Props) {
  const headers = getHeaders(draft)
  const [filter, setFilter] = useState<'all' | 'problems'>('all')
  const [showAllIssues, setShowAllIssues] = useState(false)
  const mappingProblems = validateMapping(mapping)
  const { stats } = result
  const hasHours = mapping.budgetHours !== null && mapping.actualHours !== null
  const firstDataRow = draft.rows.slice(draft.headerRowIndex + 1).find((r) => r.cells.some((c) => c.trim() !== ''))

  const fileIssues = result.issues.filter((i) => i.line === null)
  const rowIssues = result.issues.filter((i) => i.line !== null)
  const sortedRowIssues = useMemo(() => {
    const order = { error: 0, warning: 1, info: 2 }
    return [...rowIssues].sort((a, b) => order[a.severity] - order[b.severity] || (a.line ?? 0) - (b.line ?? 0))
  }, [rowIssues])
  const visibleIssues = showAllIssues ? sortedRowIssues : sortedRowIssues.slice(0, 8)

  const rows = result.outcomes.filter((o) => o.status !== 'empty' && (filter === 'all' || o.status !== 'ok'))
  const problemCount = result.outcomes.filter((o) => o.status === 'error' || o.status === 'warning' || o.status === 'summary').length

  const setField = (key: FieldKey, value: string) => {
    onMappingChange({ ...mapping, [key]: value === '' ? null : Number(value) })
  }

  const raw = (o: RowOutcome, key: FieldKey) => {
    const col = mapping[key]
    return col === null ? '' : (o.cells[col] ?? '').trim()
  }

  const categoriesMapped = mappedCategories(mapping).length

  const renderField = (f: FieldDef) => {
    const col = mapping[f.key]
    const example = col !== null && firstDataRow ? (firstDataRow.cells[col] ?? '').trim() : ''
    const problem = mappingProblems.find((p) => p.field === f.key)
    const required = f.required && !(categoriesMapped > 0 && (f.key === 'budgetCost' || f.key === 'actualCost'))
    const markRequired = required || f.key === 'project'
    return (
      <label key={f.key} className={`mapping__row${problem ? ' has-error' : ''}`}>
        <span className="mapping__field">
          {f.label}
          {markRequired && <span className="mapping__req" aria-label="krävs">*</span>}
        </span>
        <select className="input" value={col ?? ''} onChange={(e) => setField(f.key, e.target.value)}>
          <option value="">{markRequired ? '– Välj kolumn –' : '– Används inte –'}</option>
          {headers.map((h, i) => (
            <option key={i} value={i}>
              {h || `Kolumn ${i + 1}`}
            </option>
          ))}
        </select>
        <span className="mapping__example" title={example}>
          {example ? `t.ex. ${example}` : ''}
        </span>
      </label>
    )
  }

  return (
    <div className="preview">
      {isSample && (
        <div className="alert alert--info">
          <Icon name="info" />
          <div>
            <strong>Exempeldata</strong>
            <p>Projekten är påhittade och visar hur en export från svensk Excel tolkas (semikolon, decimalkomma, en summarad längst ner).</p>
          </div>
        </div>
      )}

      <section className="import-summary" aria-label="Sammanfattning av importen">
        <div className="import-summary__main">
          <span className={`import-summary__icon ${result.projects.length > 0 ? 'is-ok' : 'is-error'}`}>
            <Icon name={result.projects.length > 0 ? 'check' : 'alert'} size={22} />
          </span>
          <div>
            <p className="import-summary__title">
              {result.projects.length > 0
                ? `${pluralize(result.projects.length, 'projekt', 'projekt')} kan analyseras`
                : 'Inga projekt kan analyseras ännu'}
            </p>
            <p className="muted">
              {draft.fileName} · {formatInt(stats.dataRows)} datarader
            </p>
          </div>
        </div>
        <dl className="import-summary__stats">
          <div>
            <dt>Importeras</dt>
            <dd>{formatInt(stats.imported)}</dd>
          </div>
          <div className={stats.withWarnings > 0 ? 'is-warning' : ''}>
            <dt>Med varning</dt>
            <dd>{formatInt(stats.withWarnings)}</dd>
          </div>
          <div className={stats.invalid > 0 ? 'is-error' : ''}>
            <dt>Med fel, räknas inte</dt>
            <dd>{formatInt(stats.invalid)}</dd>
          </div>
          <div>
            <dt>Summarader</dt>
            <dd>{formatInt(stats.summary)}</dd>
          </div>
          <div>
            <dt>Tomma rader</dt>
            <dd>{formatInt(stats.empty)}</dd>
          </div>
        </dl>
      </section>

      <div className="preview__grid">
        <section className="panel" aria-labelledby="settings-title">
          <h2 id="settings-title" className="panel__title">
            Filformat
          </h2>
          <p className="muted small">Identifierat automatiskt. Ändra om siffrorna nedan ser fel ut.</p>
          <div className="form-grid">
            <label className="field">
              <span className="field__label">Teckenkodning</span>
              <input className="input" value={draft.encoding === 'utf-8' ? 'UTF-8' : 'Windows-1252 (äldre Excel)'} readOnly />
            </label>
            <label className="field">
              <span className="field__label">Avgränsare</span>
              <select className="input" value={draft.delimiter} onChange={(e) => onOverridesChange({ delimiter: e.target.value as Delimiter })}>
                {(Object.keys(DELIMITER_LABELS) as Delimiter[]).map((d) => (
                  <option key={d} value={d}>
                    {DELIMITER_LABELS[d]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field__label">Decimaltecken</span>
              <select className="input" value={draft.decimal} onChange={(e) => onOverridesChange({ decimal: e.target.value as DecimalSeparator })}>
                <option value=",">Komma (1 234,50)</option>
                <option value=".">Punkt (1,234.50)</option>
              </select>
            </label>
            <label className="field">
              <span className="field__label">Rubrikrad</span>
              <select
                className="input"
                value={draft.headerRowIndex}
                onChange={(e) => onOverridesChange({ headerRowIndex: Number(e.target.value) })}
              >
                {draft.rows.slice(0, 15).map((r, i) => (
                  <option key={r.line} value={i}>
                    Rad {r.line}: {r.cells.filter((c) => c.trim()).slice(0, 3).join(', ').slice(0, 40) || '(tom)'}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <section className="panel" aria-labelledby="mapping-title">
          <h2 id="mapping-title" className="panel__title">
            Kolumner
          </h2>
          <p className="muted small">Kontrollera att varje uppgift hämtas från rätt kolumn.</p>
          <div className="mapping">{FIELDS.filter((f) => f.group === 'main').map(renderField)}</div>
          <details className="category-fields" open={categoriesMapped > 0}>
            <summary>
              Kostnadsslag <span>(valfritt{categoriesMapped > 0 ? `, ${categoriesMapped} av ${COST_CATEGORIES.length} valda` : ''})</span>
            </summary>
            <p className="muted small">
              Med budget och utfall per kostnadsslag visar analysen om avvikelsen ligger i material, arbete, underentreprenörer eller övrigt. Saknas
              totalkostnad räknas den fram som summan av kostnadsslagen.
            </p>
            <div className="mapping">{FIELDS.filter((f) => f.group === 'category').map(renderField)}</div>
          </details>
          <p className="muted small">* Projekt kan vara antingen projektnamn eller projektnummer.</p>
        </section>
      </div>

      {(fileIssues.length > 0 || sortedRowIssues.length > 0) && (
        <section className="panel" aria-labelledby="issues-title">
          <h2 id="issues-title" className="panel__title">
            Att kontrollera
          </h2>
          {fileIssues.length > 0 && (
            <ul className="issue-list">
              {fileIssues.map((i, n) => (
                <IssueItem key={`f${n}`} issue={i} />
              ))}
            </ul>
          )}
          {sortedRowIssues.length > 0 && (
            <>
              <ul className="issue-list">
                {visibleIssues.map((i, n) => (
                  <IssueItem key={n} issue={i} />
                ))}
              </ul>
              {sortedRowIssues.length > 8 && (
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setShowAllIssues((s) => !s)}>
                  {showAllIssues ? 'Visa färre' : `Visa alla ${sortedRowIssues.length} meddelanden`}
                </button>
              )}
            </>
          )}
        </section>
      )}

      {result.outcomes.length > 0 && (
        <section className="panel panel--flush" aria-labelledby="rows-title">
          <div className="panel__head">
            <div>
              <h2 id="rows-title" className="panel__title">
                Så tolkades raderna
              </h2>
              <p className="muted small">Belopp och timmar som de kommer att räknas. Rader med fel visar originalvärdet.</p>
            </div>
            <div className="segmented" role="group" aria-label="Filtrera rader">
              <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
                Alla
              </button>
              <button type="button" aria-pressed={filter === 'problems'} onClick={() => setFilter('problems')}>
                Med anmärkning ({problemCount})
              </button>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table data-table--preview">
              <thead>
                <tr>
                  <th scope="col">Rad</th>
                  <th scope="col">Status</th>
                  <th scope="col">Projekt</th>
                  <th scope="col" className="num">Intäkt</th>
                  <th scope="col" className="num">Budg. kostnad</th>
                  <th scope="col" className="num">Fakt. kostnad</th>
                  {hasHours && <th scope="col" className="num">Budg. tim</th>}
                  {hasHours && <th scope="col" className="num">Fakt. tim</th>}
                  <th scope="col">Kommentar</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, ROW_LIMIT).map((o) => {
                  const p = o.project
                  return (
                    <tr key={o.line} className={`row--${o.status}`}>
                      <td className="muted">{o.line}</td>
                      <td>
                        <span className={`row-status row-status--${o.status}`}>
                          <Icon name={o.status === 'ok' ? 'check' : o.status === 'error' ? 'x' : o.status === 'summary' ? 'info' : 'alert'} size={15} />
                          {STATUS_TEXT[o.status]}
                        </span>
                      </td>
                      <td className="cell-project">{p ? p.name : raw(o, 'project') || raw(o, 'projectId') || '–'}</td>
                      <td className="num">{p ? formatKr(p.revenue) : raw(o, 'revenue')}</td>
                      <td className="num">{p ? formatKr(p.budgetCost) : raw(o, 'budgetCost')}</td>
                      <td className="num">{p ? formatKr(p.actualCost) : raw(o, 'actualCost')}</td>
                      {hasHours && <td className="num">{p ? formatHours(p.budgetHours) : raw(o, 'budgetHours')}</td>}
                      {hasHours && <td className="num">{p ? formatHours(p.actualHours) : raw(o, 'actualHours')}</td>}
                      <td className="cell-message">{o.messages.join(' ')}</td>
                    </tr>
                  )
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={hasHours ? 9 : 7} className="muted empty-cell">
                      Inga rader med anmärkning.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {rows.length > ROW_LIMIT && (
            <p className="table-note muted small">
              Visar de första {ROW_LIMIT} av {formatInt(rows.length)} rader. Alla rader ingår i analysen enligt statusen ovan.
            </p>
          )}
        </section>
      )}

      <div className="action-bar">
        <button type="button" className="btn btn--ghost" onClick={onBack}>
          <Icon name="arrowLeft" size={18} /> Välj en annan fil
        </button>
        <div className="action-bar__right">
          {stats.invalid > 0 && result.projects.length > 0 && (
            <span className="action-bar__note">
              {pluralize(stats.invalid, 'rad', 'rader')} med fel räknas inte
            </span>
          )}
          <button type="button" className="btn btn--primary" onClick={onAnalyze} disabled={result.projects.length === 0}>
            Analysera {result.projects.length > 0 ? pluralize(result.projects.length, 'projekt', 'projekt') : ''}
            <Icon name="arrowRight" size={18} />
          </button>
        </div>
      </div>
    </div>
  )
}

function IssueItem({ issue }: { issue: ImportIssue }) {
  const icon = issue.severity === 'error' ? 'x' : issue.severity === 'warning' ? 'alert' : 'info'
  return (
    <li className={`issue issue--${issue.severity}`}>
      <Icon name={icon} size={17} />
      <span>
        {issue.line !== null && <strong>Rad {issue.line}: </strong>}
        {issue.message}
      </span>
    </li>
  )
}
