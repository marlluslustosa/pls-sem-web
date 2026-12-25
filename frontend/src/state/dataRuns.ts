import { keepResult, record } from '../audit/record.ts'
import { analyze } from '../engines/core.ts'
import { translator, useLangStore } from '../i18n.ts'
import { uid } from '../model/types.ts'
import type { EngineSpec } from '../contract/engine.ts'
import { dataKey, gather } from '../stats/columns.ts'
import type { DataAnalysisId } from '../stats/compute.ts'
import { dataDefinition } from '../stats/index.ts'
import type { DataOptions } from '../stats/types.ts'
import { run } from './analysis.ts'
import { useProject } from './project.ts'

/** O motor só recebe as colunas; não há modelo. */
const bare = (indicators: string[]): EngineSpec => ({ indicators, constructs: [], paths: [], interactions: [], scheme: 'path', missing: 'casewise', maxIterations: 300, stopCriterion: 7 })

/** Calcula e guarda no projeto. Com `replace`, atualiza uma análise já feita. Devolve o identificador dela. */
export async function runData(id: DataAnalysisId, options: DataOptions, replace?: string): Promise<string | null> {
  const { project } = useProject.getState()
  const dataset = project?.dataset
  if (!project || !dataset) return null
  const key = dataKey(dataset, id, options)
  const value = await run({ kind: id, options, ...(replace ? { replace } : {}) }, (_e, _i, signal, step) => {
    const { variables, data } = gather(dataset, options)
    return analyze(id, bare(variables.map((v) => v.name)), data, { ...options, variables }, step, signal)
  })
  // Enquanto calculava, o usuário pode ter aberto outro projeto.
  if (!value || useProject.getState().project?.id !== project.id) return null
  const now = useProject.getState()
  const at = replace && now.project!.dataRuns?.some((r) => r.uid === replace) ? replace : uid('d')
  now.saveDataRun({ uid: at, id, key, options, value })
  const title = dataDefinition(id, translator(useLangStore.getState().lang)).title(options)
  record({ kind: 'data-analysis', id, title, result: keepResult(`${at}${key}`, { id, options, value }) })
  return at
}
