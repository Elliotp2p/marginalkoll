import { useRef, useState, type DragEvent } from 'react'
import { Link } from 'react-router-dom'
import { FIELDS } from '../../lib/columns'
import { downloadText, TEMPLATE_CATEGORIES_CSV, TEMPLATE_CATEGORIES_FILE_NAME, TEMPLATE_CSV, TEMPLATE_FILE_NAME } from '../../lib/download'
import { Icon } from '../Icon'

interface Props {
  onFile: (file: File) => void
  onSample: () => void
  error: string | null
  loading: boolean
}

export function UploadStep({ onFile, onSample, error, loading }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) onFile(file)
  }

  return (
    <div className="upload-layout">
      <section className="panel upload-panel" aria-labelledby="upload-title">
        <h2 id="upload-title" className="sr-only">
          Välj fil
        </h2>
        <div
          className={`dropzone${dragging ? ' is-dragging' : ''}${loading ? ' is-loading' : ''}`}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <span className="dropzone__icon">
            <Icon name="upload" size={26} />
          </span>
          <p className="dropzone__title">Dra och släpp en CSV-fil här</p>
          <p className="dropzone__hint">eller</p>
          <button type="button" className="btn btn--primary" onClick={() => inputRef.current?.click()} disabled={loading}>
            {loading ? 'Läser filen…' : 'Välj fil från datorn'}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.txt,.tsv,text/csv"
            className="sr-only"
            aria-label="Välj CSV-fil"
            data-testid="file-input"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) onFile(file)
              e.target.value = ''
            }}
          />
          <p className="dropzone__meta">CSV från Excel eller ert projektsystem · max 10 MB</p>
        </div>

        {error && (
          <div className="alert alert--error" role="alert">
            <Icon name="alert" />
            <div>
              <strong>Filen kunde inte läsas</strong>
              <p>{error}</p>
            </div>
          </div>
        )}

        <div className="upload-alt">
          <div>
            <strong>Vill ni se hur det fungerar först?</strong>
            <p>Prova med påhittade exempelprojekt från ett byggföretag.</p>
          </div>
          <button type="button" className="btn btn--secondary" onClick={onSample}>
            Använd exempeldata
          </button>
        </div>
      </section>

      <aside className="upload-aside">
        <section className="panel panel--quiet">
          <h2 className="panel__title">Det här behöver filen innehålla</h2>
          <p className="muted">En rad per projekt. Kolumnnamnen behöver inte vara exakta – ni väljer själva i nästa steg om något inte känns igen.</p>
          <ul className="field-list">
            {FIELDS.filter((f) => f.key !== 'projectId' && f.group === 'main').map((f) => (
              <li key={f.key}>
                <span className={`tag ${f.required || f.key === 'project' ? 'tag--required' : ''}`}>
                  {f.required || f.key === 'project' ? 'Krävs' : 'Valfri'}
                </span>
                <div>
                  <strong>{f.label}</strong>
                  <span>{f.key === 'project' ? 'Projektnamn eller projektnummer' : f.description}</span>
                </div>
              </li>
            ))}
            <li>
              <span className="tag">Valfri</span>
              <div>
                <strong>Kostnadsslag</strong>
                <span>
                  Budget och utfall för material, arbete, underentreprenörer och övrigt. Visar var avvikelsen uppstod. Utan totalkostnad räknas
                  den fram ur kostnadsslagen.
                </span>
              </div>
            </li>
          </ul>
          <div className="template-buttons">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => void downloadText(TEMPLATE_FILE_NAME, TEMPLATE_CSV).catch(() => {})}>
              <Icon name="download" size={16} /> Enkel mall (CSV)
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => void downloadText(TEMPLATE_CATEGORIES_FILE_NAME, TEMPLATE_CATEGORIES_CSV).catch(() => {})}
            >
              <Icon name="download" size={16} /> Mall med kostnadsslag
            </button>
          </div>
        </section>

        <section className="panel panel--quiet">
          <h2 className="panel__title">
            <Icon name="lock" size={18} /> Filen lämnar inte er dator
          </h2>
          <p className="muted">
            Analysen görs i webbläsaren. Filen laddas inte upp till någon server och sparas inte – den försvinner när ni
            stänger fliken. <Link to="/integritet">Läs mer om datahantering</Link>
          </p>
        </section>

        <section className="panel panel--quiet">
          <h2 className="panel__title">Har ni en Excel-fil?</h2>
          <p className="muted">
            Öppna den i Excel och välj <em>Arkiv → Spara som → CSV UTF-8</em> eller <em>CSV (semikolonavgränsad)</em>.
            Både semikolon, komma och decimalkomma fungerar.
          </p>
        </section>
      </aside>
    </div>
  )
}
