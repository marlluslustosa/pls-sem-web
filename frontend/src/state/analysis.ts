import { useMemo } from 'react'
import { create } from 'zustand'
import { keepResult, record, snapshot, type StoredResult } from '../audit/record.ts'
import type { Estimate, Prediction, Technique } from '../contract/engine.ts'
import { bootstrapOriginal } from '../core/bootstrap.ts'
import { buildSummary, type BootstrapOptions } from '../core/summary.ts'
import { coreEngine, LiveEstimator } from '../engines/core.ts'
import { localEngine, localInfo, openedByR, setLocalCores } from '../engines/local.ts'
import { EngineError, type Engine, type EngineId } from '../engines/types.ts'
import { webrEngine } from '../engines/webr.ts'
import { translator, useLangStore, type T } from '../i18n.ts'
import { toEngine, type EngineInput } from '../model/toEngine.ts'
import { validate } from '../model/validate.ts'
import { currentModel, useProject, type BootstrapSummary, type Project, type SavedResult } from './project.ts'
import { useUi } from './ui.ts'

export type JobKind = 'estimate' | 'bootstrap' | 'predict'
export interface Job {
  kind: JobKind
  engine: EngineId
  done: number
  total: number
  /** Segundos que faltam, pelo ritmo até aqui; nulo enquanto o ritmo não for confiável. */
  left: number | null
}

interface AnalysisState {
  engine: EngineId
  /** Pedido do modelo atual; nulo enquanto houver erro que impeça o cálculo. */
  input: EngineInput | null
  estimate: { key: string; value: Estimate } | null
  failure: { key: string; error: EngineError } | null
  job: Job | null
  setEngine(e: EngineId): void
}

export const useAnalysis = create<AnalysisState>((set) => ({
  engine: 'core',
  input: null,
  estimate: null,
  failure: null,
  job: null,
  setEngine: (engine) => {
    // Lembrado só nesta aba, para recarregar a página não trocar o motor em silêncio.
    sessionStorage.setItem('plsweb.motor', engine)
    record({ kind: 'engine', engine })
    set({ engine })
  },
}))

export const engines: Record<EngineId, Engine> = { core: coreEngine, webr: webrEngine, local: localEngine }

const live = new LiveEstimator()
let abort: AbortController | null = null

/** Volta ao motor que estava em uso antes de recarregar. */
async function restoreEngine(): Promise<void> {
  const saved = sessionStorage.getItem('plsweb.motor')
  if (saved === 'webr' && !openedByR) useAnalysis.setState({ engine: 'webr' })
  if (saved !== 'local' || !openedByR) return
  const r = await localInfo()
  if (!r) return
  setLocalCores(r.cores)
  useAnalysis.setState({ engine: 'local' })
}
let engineReady: Promise<void> = Promise.resolve()

/** Recalcula a cada mudança válida do desenho, dos dados ou das opções. */
export function startAnalysis(): () => void {
  engineReady = restoreEngine()
  let seen: unknown[] = []
  const refresh = () => {
    const { project } = useProject.getState()
    const model = currentModel()
    const now = [model, project?.dataset, project?.settings]
    if (now.every((v, i) => v === seen[i])) return
    seen = now
    if (!project?.dataset || !model || validate(model, project.dataset, (pt) => pt).some((i) => i.level === 'error')) {
      useAnalysis.setState({ input: null })
      return
    }
    const input = toEngine(model, project.dataset, project.settings)
    const { estimate, failure } = useAnalysis.getState()
    useAnalysis.setState({ input })
    if (estimate?.key === input.key || failure?.key === input.key) return
    live.run(input.spec, input.data, (r) => {
      if (useAnalysis.getState().input?.key !== input.key) return
      useAnalysis.setState(
        r instanceof EngineError
          ? { failure: { key: input.key, error: r } }
          : { estimate: { key: input.key, value: r }, failure: null },
      )
    })
  }
  refresh()
  return useProject.subscribe(refresh)
}

/** Resultados do modelo atual. Um resultado de outro modelo nunca aparece aqui. */
export interface Results {
  input: EngineInput | null
  estimate: Estimate | null
  bootstrap: BootstrapSummary | null
  prediction: Prediction | null
  staleBootstrap: boolean
  stalePrediction: boolean
  failure: EngineError | null
}

function gather(
  { input, estimate, failure }: Pick<AnalysisState, 'input' | 'estimate' | 'failure'>, saved: SavedResult | undefined,
): Results {
  const key = input?.key
  const boot = saved?.bootstrap
  const pred = saved?.predict
  return {
    input,
    estimate: key && estimate?.key === key ? estimate.value : null,
    bootstrap: key && boot?.key === key ? boot.value : null,
    prediction: key && pred?.key === key ? pred.value : null,
    staleBootstrap: !!boot && boot.key !== key,
    stalePrediction: !!pred && pred.key !== key,
    failure: key && failure?.key === key ? failure.error : null,
  }
}
const savedOf = (p: Project | null) => (p ? p.results[p.activeModel] : undefined)

export function useResults(): Results {
  const { input, estimate, failure } = useAnalysis()
  const saved = useProject((s) => savedOf(s.project))
  return useMemo(() => gather({ input, estimate, failure }, saved), [input, estimate, failure, saved])
}
/** O mesmo que `useResults`, fora de componentes. */
export const currentResults = (): Results => gather(useAnalysis.getState(), savedOf(useProject.getState().project))

export function explain(e: unknown, t: T): string {
  const code = e instanceof EngineError ? e.code : ''
  if (code === 'singular')
    return t(
      'O modelo não tem solução: há indicadores ou constructos redundantes. Procure VIF muito alto, indicadores repetidos ou uma amostra pequena demais.',
      'The model has no solution: some indicators or constructs are redundant. Look for very high VIF, repeated indicators or a sample that is too small.',
    )
  if (code === 'zeroVariance') return t('Um indicador tem sempre o mesmo valor.', 'One indicator is constant.')
  if (code === 'tooFewRows')
    return t('Há poucos casos válidos para este cálculo.', 'There are too few valid cases for this calculation.')
  if (code === 'offline')
    return t('O R local não respondeu. Verifique se a janela do R continua aberta.', 'Local R did not respond. Check that the R window is still open.')
  const detail = e instanceof Error ? e.message : String(e)
  if (code === 'webr')
    return t(`O R no navegador não iniciou (${detail}). O núcleo rápido continua disponível.`, `R in the browser did not start (${detail}). The fast core is still available.`)
  return t(`Não foi possível calcular: ${detail}`, `The calculation failed: ${detail}`)
}

/** Cálculo em andamento, para recomeçar se a página for recarregada no meio. */
const JOB = 'plsweb.calculo'
type Pending = { project: string; model: string } & (
  | { kind: 'estimate' }
  | { kind: 'bootstrap'; options: BootstrapOptions }
  | { kind: 'predict'; options: PredictOptions }
)
type Task = Pending extends infer P ? (P extends Pending ? Omit<P, 'project' | 'model'> : never) : never
function keepJob(task: Task) {
  const { project } = useProject.getState()
  try {
    if (project) sessionStorage.setItem(JOB, JSON.stringify({ ...task, project: project.id, model: project.activeModel }))
  } catch {
    // Sem armazenamento, um cálculo cortado precisa ser pedido de novo.
  }
}

/** Refaz, com as mesmas opções, o cálculo que a recarga interrompeu. */
export async function resumeJob(): Promise<void> {
  const raw = sessionStorage.getItem(JOB)
  sessionStorage.removeItem(JOB)
  if (!raw) return
  const j = JSON.parse(raw) as Pending
  const { project } = useProject.getState()
  if (project?.id !== j.project || project.activeModel !== j.model) return
  await engineReady
  record({ kind: 'stopped', job: j.kind, reason: 'reload', detail: '' })
  const t = translator(useLangStore.getState().lang)
  const { toast } = useUi.getState()
  toast(t('A página foi recarregada durante um cálculo. Ele recomeçou com as mesmas opções.', 'The page was reloaded during a calculation. It started again with the same options.'))
  const ok = await (j.kind === 'bootstrap' ? runBootstrap(j.options) : j.kind === 'predict' ? runPredict(j.options) : runEstimate())
  if (ok) toast(t('Cálculo concluído. Veja no Relatório.', 'Calculation finished. See it in the Report.'), 'ok')
}

async function run<R>(task: Task, f: (e: Engine, input: EngineInput, signal: AbortSignal, step: (d: number, t: number) => void) => Promise<R>): Promise<R | null> {
  const { input, engine, job } = useAnalysis.getState()
  if (!input || job) return null
  abort = new AbortController()
  const startedAt = Date.now()
  const { kind } = task
  keepJob(task)
  useAnalysis.setState({ job: { kind, engine, done: 0, total: 1, left: null } })
  const t = translator(useLangStore.getState().lang)
  try {
    return await f(engines[engine], input, abort.signal, (done, total) => {
      const part = done / total
      const left = part > 0.03 ? ((Date.now() - startedAt) * (1 - part)) / part / 1000 : null
      useAnalysis.setState({ job: { kind, engine, done, total, left } })
    })
  } catch (e) {
    const cancelled = e instanceof DOMException && e.name === 'AbortError'
    const detail = cancelled ? '' : explain(e, t)
    record({ kind: 'stopped', job: kind, reason: cancelled ? 'cancel' : 'error', detail })
    if (cancelled) useUi.getState().toast(t('Cálculo cancelado.', 'Calculation cancelled.'))
    else useUi.getState().toast(detail, 'error')
    return null
  } finally {
    abort = null
    sessionStorage.removeItem(JOB)
    useAnalysis.setState({ job: null })
  }
}

export const cancelJob = () => abort?.abort()

function recordEstimate() {
  const r = currentResults()
  const at = snapshot(r)
  if (at) record({ kind: 'estimate', snap: at.snap, engine: r.estimate!.engine, version: r.estimate!.engineVersion })
}

/** Algoritmo PLS com o motor escolhido. O núcleo já manteve o resultado em dia. */
export async function runEstimate(): Promise<boolean> {
  const { engine, estimate, input } = useAnalysis.getState()
  if (!input) return false
  if (engine === 'core' && estimate?.key === input.key) {
    recordEstimate()
    return true
  }
  const value = await run({ kind: 'estimate' }, (e, i, signal) => e.estimate(i.spec, i.data, signal))
  if (!value) return false
  useAnalysis.setState({ estimate: { key: input.key, value }, failure: null })
  recordEstimate()
  return true
}

/**
 * Marca de onde o cálculo partiu. Enquanto ele roda, dá para editar o desenho ou
 * abrir outro projeto; o resultado vale para o modelo daquele momento.
 */
function origin() {
  const project = useProject.getState().project
  const model = currentModel()
  const { input } = useAnalysis.getState()
  const at = snapshot(currentResults())
  return {
    /** Guarda e registra o resultado; falso se o projeto já é outro. */
    finish(kind: 'bootstrap' | 'predict', value: StoredResult | null): boolean {
      if (!value || !input || !model || useProject.getState().project?.id !== project?.id) return false
      useProject.getState().saveResult(model.id, { [kind]: { key: input.key, value } })
      if (at) record({ kind, snap: at.snap, result: keepResult(input.key, value) })
      return true
    },
  }
}

export async function runBootstrap(o: BootstrapOptions): Promise<boolean> {
  const from = origin()
  const value = await run({ kind: 'bootstrap', options: o }, async (e, i, signal, step) => {
    const rows = await e.bootstrap(i.spec, i.data, o, step, signal)
    const { layout, original } = bootstrapOriginal(i.spec, i.data)
    return buildSummary(e.id, i.spec, layout, original, rows, o)
  })
  return from.finish('bootstrap', value)
}

export interface PredictOptions {
  folds: number
  reps: number
  seed: number
  technique: Technique
}
export async function runPredict(o: PredictOptions): Promise<boolean> {
  const from = origin()
  const value = await run({ kind: 'predict', options: o }, (e, i, signal, step) => e.predict(i.spec, i.data, o, step, signal))
  return from.finish('predict', value)
}
