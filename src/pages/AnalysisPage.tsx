import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Dashboard } from '../components/analysis/Dashboard'
import { PreviewStep } from '../components/analysis/PreviewStep'
import { Stepper } from '../components/analysis/Stepper'
import { UploadStep } from '../components/analysis/UploadStep'
import { analyze } from '../lib/analysis'
import type { ColumnMapping } from '../lib/columns'
import {
  buildProjects,
  createDraft,
  FileValidationError,
  readFileBytes,
  type ImportDraft,
} from '../lib/importer'
import { SAMPLE_CSV, SAMPLE_FILE_NAME } from '../lib/sampleData'

interface Source {
  name: string
  data: Uint8Array | string
  isSample: boolean
}

type Stage = 'upload' | 'preview' | 'result'

type DraftOverrides = Partial<Pick<ImportDraft, 'delimiter' | 'decimal' | 'headerRowIndex'>>

export default function AnalysisPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [source, setSource] = useState<Source | null>(null)
  const [overrides, setOverrides] = useState<DraftOverrides>({})
  const [mapping, setMapping] = useState<ColumnMapping | null>(null)
  const [stage, setStage] = useState<Stage>('upload')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const draft = useMemo(() => (source ? createDraft(source.name, source.data, overrides) : null), [source, overrides])
  const activeMapping = mapping ?? draft?.mapping ?? null
  const result = useMemo(
    () => (draft && activeMapping ? buildProjects(draft, activeMapping) : null),
    [draft, activeMapping],
  )
  const analysis = useMemo(() => (result && result.projects.length > 0 ? analyze(result.projects) : null), [result])

  const loadSample = (goTo: Stage) => {
    setError(null)
    setOverrides({})
    setMapping(null)
    setSource({ name: SAMPLE_FILE_NAME, data: SAMPLE_CSV, isSample: true })
    setStage(goTo)
  }

  // Demo direkt via länk: /analys?demo=1. Hanteras under rendering (inte i en
  // effekt) så att exempeldatan visas direkt, även om sidan redan är öppen.
  const demoRequested = searchParams.get('demo') === '1'
  const [demoHandled, setDemoHandled] = useState(false)
  if (demoRequested && !demoHandled) {
    setDemoHandled(true)
    loadSample('result')
  } else if (!demoRequested && demoHandled) {
    setDemoHandled(false)
  }
  useEffect(() => {
    if (demoRequested) setSearchParams({}, { replace: true })
  }, [demoRequested, setSearchParams])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [stage])

  const handleFile = async (file: File) => {
    setError(null)
    setLoading(true)
    try {
      const bytes = await readFileBytes(file)
      setOverrides({})
      setMapping(null)
      setSource({ name: file.name, data: bytes, isSample: false })
      setStage('preview')
    } catch (e) {
      setError(e instanceof FileValidationError ? e.message : 'Filen kunde inte läsas. Försök igen eller kontakta oss om felet kvarstår.')
    } finally {
      setLoading(false)
    }
  }

  const changeOverrides = (next: DraftOverrides) => {
    // Ny avgränsare eller rubrikrad ändrar kolumnerna – låt autoMap göra om mappningen.
    if (next.delimiter !== undefined || next.headerRowIndex !== undefined) setMapping(null)
    setOverrides((o) => ({ ...o, ...next }))
  }

  const reset = () => {
    setSource(null)
    setOverrides({})
    setMapping(null)
    setError(null)
    setStage('upload')
  }

  const current: Stage = stage === 'result' && !analysis ? (draft ? 'preview' : 'upload') : stage

  return (
    <div className="app-page">
      <div className="container">
        <div className="app-page__head">
          <div>
            <p className="eyebrow">Analys</p>
            <h1 className="app-page__title">
              {current === 'upload' && 'Ladda upp er projektdata'}
              {current === 'preview' && 'Granska importen'}
              {current === 'result' && 'Resultat'}
            </h1>
          </div>
          <Stepper current={current} />
        </div>

        {current === 'upload' && (
          <UploadStep onFile={handleFile} onSample={() => loadSample('preview')} error={error} loading={loading} />
        )}

        {current === 'preview' && draft && activeMapping && result && (
          <PreviewStep
            draft={draft}
            mapping={activeMapping}
            result={result}
            isSample={source?.isSample ?? false}
            onMappingChange={setMapping}
            onOverridesChange={changeOverrides}
            onBack={reset}
            onAnalyze={() => setStage('result')}
          />
        )}

        {current === 'result' && analysis && result && draft && (
          <Dashboard
            analysis={analysis}
            result={result}
            fileName={draft.fileName}
            isSample={source?.isSample ?? false}
            onReset={reset}
            onShowImport={() => setStage('preview')}
          />
        )}
      </div>
    </div>
  )
}
