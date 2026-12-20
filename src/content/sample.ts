/** Exempelanalysen som visas på startsidan – räknas fram ur exempelfilen. */
import { analyze } from '../lib/analysis'
import { buildProjects, createDraft } from '../lib/importer'
import { buildObservations } from '../lib/insights'
import { SAMPLE_CSV, SAMPLE_FILE_NAME } from '../lib/sampleData'

const imported = buildProjects(createDraft(SAMPLE_FILE_NAME, SAMPLE_CSV))

export const sampleAnalysis = analyze(imported.projects)
export const sampleObservations = buildObservations(sampleAnalysis)
