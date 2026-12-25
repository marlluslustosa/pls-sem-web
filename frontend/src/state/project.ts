import { temporal } from 'zundo'
import { create } from 'zustand'
import { z } from 'zod'
import { append, auditSchema, coverSchema, emptyAudit, waiting, type Cover, type Entry } from '../audit/log.ts'
import { predictSchema } from '../contract/engine.ts'
import { retype } from '../data/import.ts'
import { createsCycle } from '../model/validate.ts'
import {
  dataOrigin, datasetSchema, defaultSettings, dimensionOwners, emptyModel, modelSchema, sameOrigin, settingsSchema, uid,
  type Construct, type Dataset, type Model, type Note, type Settings, type Side,
} from '../model/types.ts'
import type { DataRun } from '../stats/compute.ts'
import { screenSchema } from './ui.ts'

const stat = z.object({
  original: z.number(), mean: z.number(), sd: z.number(), t: z.number().nullable(), p: z.number().nullable(),
  pProportion: z.number(), low: z.number(), high: z.number(),
})
const row = z.object({
  from: z.string(), to: z.string(), via: z.array(z.string()).optional(), stat,
  /** Só nos caminhos: distribuição das subamostras em faixas iguais. */
  histogram: z.object({ from: z.number(), width: z.number(), counts: z.array(z.number()) }).optional(),
  /** Só no HTMT: limite superior do teste unicaudal. */
  upper: z.number().optional(),
})
export const bootstrapSummarySchema = z.object({
  engine: z.enum(['core', 'webr', 'local']),
  samples: z.number(), failed: z.number(), seed: z.number(), alpha: z.number(), tails: z.union([z.literal(1), z.literal(2)]),
  /** Ausente quando o intervalo é o percentil. */
  interval: z.enum(['bc', 'bca']).optional(),
  paths: z.array(row), totals: z.array(row), indirect: z.array(row), specific: z.array(row),
  weights: z.array(row), loadings: z.array(row), htmt: z.array(row), r2: z.array(row),
  /** Efeitos que dependem do moderador; ausente sem moderação e antes da versão 1.2. `levels` são −1, 0 e +1 DP. */
  conditional: z.object({
    slopes: z.array(z.object({ term: z.string(), from: z.string(), to: z.string(), moderator: z.string(), levels: z.array(stat), curve: z.array(z.object({ level: z.number(), value: z.number(), low: z.number(), high: z.number() })) })),
    /** `index` só existe quando um único trecho do trajeto depende do moderador. */
    indirect: z.array(z.object({ route: z.array(z.string()), moderator: z.string(), levels: z.array(stat), index: stat.nullable() })),
  }).optional(),
})
export type BootstrapSummary = z.infer<typeof bootstrapSummarySchema>
export type BootstrapRow = z.infer<typeof row>

/** Resultados demorados ficam no projeto, presos à chave do modelo que os gerou. */
const savedResultSchema = z.object({
  bootstrap: z.object({ key: z.string(), value: bootstrapSummarySchema }).optional(),
  predict: z.object({ key: z.string(), value: predictSchema }).optional(),
  /** Análises do catálogo. Uma desconhecida, de versão futura, é guardada sem ser lida. */
  analyses: z.record(z.string(), z.object({ key: z.string(), value: z.unknown() })).optional(),
})
export type SavedResult = z.infer<typeof savedResultSchema>

export const projectSchema = z.object({
  format: z.literal('plsweb'),
  version: z.literal(1),
  id: z.string(),
  name: z.string(),
  updatedAt: z.number(),
  dataset: datasetSchema.nullable(),
  models: z.array(modelSchema).min(1),
  activeModel: z.string(),
  settings: settingsSchema,
  /** Análises feitas só com os dados (desde a 2.0). Uma desconhecida, de versão futura, é guardada sem ser lida. */
  dataRuns: z.array(z.object({
    uid: z.string(), id: z.string(), key: z.string(), value: z.unknown(),
    options: z.looseObject({ roles: z.record(z.string(), z.array(z.string())), categorical: z.array(z.string()).optional() }),
  })).optional(),
  results: z.record(z.string(), savedResultSchema),
  /** Ausentes em arquivos de antes do registro de passos. */
  audit: auditSchema.default(emptyAudit),
  cover: coverSchema.optional(),
  /** Código deixado no Console R. */
  console: z.string().optional(),
  /** Só no arquivo exportado: a tela em que o projeto estava. */
  screen: screenSchema.optional(),
})
export type Project = z.infer<typeof projectSchema>

export function newProject(name: string, modelName: string): Project {
  const model = emptyModel(modelName)
  return {
    format: 'plsweb', version: 1, id: uid('p'), name, updatedAt: Date.now(),
    dataset: null, models: [model], activeModel: model.id, settings: defaultSettings, results: {}, audit: emptyAudit(),
  }
}

/** O que a mudança para ordem superior retirou do desenho, com os nomes da tela. */
export interface Lost {
  items: string[]
  paths: string[]
}
export type ConnectError = 'self' | 'duplicate' | 'cycle' | 'dimension'

interface Actions {
  open(p: Project): void
  close(): void
  renameProject(name: string): void
  setDataset(d: Dataset): void
  setSettings(s: Partial<Settings>): void
  saveResult(modelId: string, r: Partial<SavedResult>): void
  /** Guarda uma análise só com os dados, ou atualiza a de mesmo identificador. */
  saveDataRun(r: DataRun): void
  removeDataRun(uid: string): void
  setCell(column: string, row: number, value: number | string | null): void
  setCover(c: Cover): void
  setConsole(code: string): void
  log(entries: Entry[]): void
  keepSnapshot(id: string, value: unknown): void

  addModel(m: Model): void
  selectModel(id: string): void
  renameModel(id: string, name: string): void
  duplicateModel(id: string, name: string): void
  deleteModel(id: string): void
  replaceModel(m: Model): void

  addConstruct(c: Partial<Construct> & { name: string; x: number; y: number }): string
  addConstructs(cs: Construct[]): void
  updateConstruct(id: string, patch: Partial<Pick<Construct, 'name' | 'mode' | 'collapsed'>> & { side?: Side }): void
  place(constructs: Map<string, { x: number; y: number }>, notes?: Map<string, { x: number; y: number }>): void
  addItems(id: string, items: string[]): void
  removeItem(id: string, item: string): void
  /** Quem mede um constructo de ordem superior; `null` volta a medi-lo por indicadores. */
  setDimensions(id: string, dimensions: string[] | null): Lost
  connect(source: string, target: string): ConnectError | null
  moderate(path: string, moderator: string): ConnectError | null
  remove(ids: string[]): void
  addNote(n: Omit<Note, 'id'>): string
  setNote(id: string, text: string): void
}

export type ProjectState = { project: Project | null } & Actions

/** Retira indicadores de onde estiverem: cada um pertence a um só constructo. */
const without = (m: Model, items: string[], except?: string): Construct[] =>
  m.constructs.map((c) =>
    c.id !== except && c.items.some((i) => items.includes(i)) ? { ...c, items: c.items.filter((i) => !items.includes(i)) } : c,
  )

/** Os caminhos de uma dimensão passam para o constructo de ordem superior, que a representa no modelo. */
function withDimensions(m: Model, id: string, dimensions: string[] | null): { model: Model; lost: Lost } {
  const lost: Lost = { items: [], paths: [] }
  const name = (x: string) => m.constructs.find((c) => c.id === x)?.name ?? ''
  const constructs = m.constructs.map((c): Construct => {
    if (c.id !== id) return c
    const { dimensions: _, ...rest } = c
    if (!dimensions) return rest
    // Os indicadores só saem quando entra a primeira dimensão; mudar de ideia antes não custa nada.
    if (dimensions.length) lost.items = c.items
    return { ...rest, items: dimensions.length ? [] : c.items, dimensions }
  })
  const taken = new Set(dimensions)
  const up = (x: string) => (taken.has(x) ? id : x)
  const next: Model = { ...m, constructs, paths: [], moderations: [] }
  const moved = new Map<string, string>()
  for (const p of m.paths) {
    const [source, target] = [up(p.source), up(p.target)]
    if (source === p.source && target === p.target) {
      next.paths.push(p)
      moved.set(p.id, p.id)
    }
  }
  for (const p of m.paths) {
    if (moved.has(p.id)) continue
    const [source, target] = [up(p.source), up(p.target)]
    const same = next.paths.find((q) => q.source === source && q.target === target)
    if (same) moved.set(p.id, same.id)
    else if (!createsCycle(next, source, target)) {
      // Identificador novo: para o registro, um caminho saiu e outro entrou.
      const id = uid('r')
      next.paths.push({ id, source, target })
      moved.set(p.id, id)
    } else lost.paths.push(`${name(p.source)} → ${name(p.target)}`)
  }
  for (const w of m.moderations) {
    const p = next.paths.find((q) => q.id === moved.get(w.path))
    const moderator = up(w.moderator)
    if (!p || moderator === p.source || moderator === p.target) continue
    if (!next.moderations.some((x) => x.path === p.id && x.moderator === moderator)) next.moderations.push(p.id === w.path && moderator === w.moderator ? w : { id: uid('w'), path: p.id, moderator })
  }
  return { model: next, lost }
}

export const useProject = create<ProjectState>()(
  temporal(
    (set, get) => {
      const edit = (f: (p: Project) => Project) =>
        set((s) => (s.project ? { project: { ...f(s.project), updatedAt: Date.now() } } : s))
      const editModel = (f: (m: Model) => Model) =>
        edit((p) => ({ ...p, models: p.models.map((m) => (m.id === p.activeModel ? f(m) : m)) }))
      const current = () => {
        const p = get().project
        return p?.models.find((m) => m.id === p.activeModel)
      }
      /** Uma ligação recusada também é um passo do usuário. */
      const refuse = (reason: 'cycle' | 'duplicate' | 'dimension', from: string, to: string): ConnectError => {
        const m = current()!
        const name = (id: string) => m.constructs.find((c) => c.id === id)?.name ?? ''
        get().log([{ kind: 'refused', at: Date.now(), reason, from: name(from), to: name(to), model: m.name }])
        return reason
      }
      return {
        project: null,
        open: (project) => {
          set({ project })
          useProject.temporal.getState().clear()
        },
        close: () => {
          set({ project: null })
          useProject.temporal.getState().clear()
        },
        renameProject: (name) => edit((p) => ({ ...p, name })),
        setDataset: (dataset) => edit((p) => ({ ...p, dataset })),
        setSettings: (s) => edit((p) => ({ ...p, settings: { ...p.settings, ...s } })),
        saveResult: (id, r) => edit((p) => ({ ...p, results: { ...p.results, [id]: { ...p.results[id], ...r, ...(r.analyses ? { analyses: { ...p.results[id]?.analyses, ...r.analyses } } : {}) } } })),

        saveDataRun: (r) => edit((p) => {
          const runs = p.dataRuns ?? []
          return { ...p, dataRuns: runs.some((x) => x.uid === r.uid) ? runs.map((x) => (x.uid === r.uid ? r : x)) : [...runs, r] }
        }),
        removeDataRun: (id) => edit((p) => ({ ...p, dataRuns: p.dataRuns?.filter((x) => x.uid !== id) })),
        setCell: (column, row, value) =>
          edit((p) => {
            const d = p.dataset
            if (!d) return p
            const columns = d.columns.map((c) => (c.name === column ? retype({ ...c, values: c.values.map((v, i) => (i === row ? value : v)) } as typeof c) : c))
            return { ...p, dataset: { ...d, revision: `${dataOrigin(d)}~${uid('')}`, columns } }
          }),
        setCover: (cover) => edit((p) => ({ ...p, cover })),
        setConsole: (console) => edit((p) => ({ ...p, console })),
        log: (entries) => edit((p) => ({ ...p, audit: { ...p.audit, entries: append(p.audit.entries, [...waiting.splice(0), ...entries]) } })),
        keepSnapshot: (id, value) => edit((p) => ({ ...p, audit: { ...p.audit, snapshots: { ...p.audit.snapshots, [id]: value } } })),

        addModel: (m) => edit((p) => ({ ...p, models: [...p.models, m], activeModel: m.id })),
        selectModel: (activeModel) => edit((p) => ({ ...p, activeModel })),
        renameModel: (id, name) =>
          edit((p) => ({ ...p, models: p.models.map((m) => (m.id === id ? { ...m, name } : m)) })),
        duplicateModel: (id, name) =>
          edit((p) => {
            const m = p.models.find((x) => x.id === id)
            if (!m) return p
            const copy = { ...m, id: uid('m'), name }
            return { ...p, models: [...p.models, copy], activeModel: copy.id }
          }),
        deleteModel: (id) =>
          edit((p) => {
            if (p.models.length < 2) return p
            const models = p.models.filter((m) => m.id !== id)
            return { ...p, models, activeModel: p.activeModel === id ? models[0].id : p.activeModel }
          }),
        replaceModel: (m) => edit((p) => ({ ...p, models: p.models.map((x) => (x.id === m.id ? m : x)) })),

        addConstruct: (c) => {
          const id = uid('c')
          editModel((m) => ({
            ...m,
            constructs: [
              ...without(m, c.items ?? []),
              { mode: 'A', items: [], side: 'left', ...c, id },
            ],
          }))
          return id
        },
        addConstructs: (cs) =>
          editModel((m) => ({ ...m, constructs: [...without(m, cs.flatMap((c) => c.items)), ...cs] })),
        updateConstruct: (id, patch) =>
          editModel((m) => ({ ...m, constructs: m.constructs.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
        place: (cs, notes) =>
          editModel((m) => ({
            ...m,
            constructs: m.constructs.map((c) => (cs.has(c.id) ? { ...c, ...cs.get(c.id)! } : c)),
            notes: notes ? m.notes.map((n) => (notes.has(n.id) ? { ...n, ...notes.get(n.id)! } : n)) : m.notes,
          })),
        addItems: (id, items) =>
          editModel((m) => ({
            ...m,
            // Quem é medido por outros constructos não recebe indicadores.
            constructs: m.constructs.find((c) => c.id === id)?.dimensions?.length ? m.constructs : without(m, items, id).map((c) =>
              c.id === id ? { ...c, items: [...c.items, ...items.filter((i) => !c.items.includes(i))] } : c,
            ),
          })),
        removeItem: (id, item) =>
          editModel((m) => ({
            ...m,
            constructs: m.constructs.map((c) => (c.id === id ? { ...c, items: c.items.filter((i) => i !== item) } : c)),
          })),
        setDimensions: (id, dimensions) => {
          const m = current()
          if (!m) return { items: [], paths: [] }
          const { model, lost } = withDimensions(m, id, dimensions)
          editModel(() => model)
          return lost
        },
        connect: (source, target) => {
          const m = current()
          if (!m || source === target) return 'self'
          const owner = dimensionOwners(m)
          if (owner.has(source) || owner.has(target)) return refuse('dimension', source, target)
          if (m.paths.some((p) => p.source === source && p.target === target)) return refuse('duplicate', source, target)
          if (createsCycle(m, source, target)) return refuse('cycle', source, target)
          editModel((x) => ({ ...x, paths: [...x.paths, { id: uid('r'), source, target }] }))
          return null
        },
        moderate: (path, moderator) => {
          const m = current()
          const p = m?.paths.find((q) => q.id === path)
          if (!m || !p || moderator === p.source || moderator === p.target) return 'self'
          if (dimensionOwners(m).has(moderator)) return refuse('dimension', moderator, p.target)
          if (m.moderations.some((x) => x.path === path && x.moderator === moderator)) return refuse('duplicate', moderator, p.target)
          const direct = m.paths.some((q) => q.source === moderator && q.target === p.target)
          if (!direct && createsCycle(m, moderator, p.target)) return refuse('cycle', moderator, p.target)
          // O efeito direto do moderador é parte da análise; é criado junto.
          editModel((x) => ({
            ...x,
            paths: direct ? x.paths : [...x.paths, { id: uid('r'), source: moderator, target: p.target }],
            moderations: [...x.moderations, { id: uid('w'), path, moderator }],
          }))
          return null
        },
        remove: (ids) => {
          const gone = new Set(ids)
          editModel((m) => {
            const paths = m.paths.filter((p) => !gone.has(p.id) && !gone.has(p.source) && !gone.has(p.target))
            const left = new Set(paths.map((p) => p.id))
            return {
              ...m,
              constructs: m.constructs.filter((c) => !gone.has(c.id)).map((c) => (c.dimensions?.some((d) => gone.has(d)) ? { ...c, dimensions: c.dimensions.filter((d) => !gone.has(d)) } : c)),
              notes: m.notes.filter((n) => !gone.has(n.id)),
              paths,
              moderations: m.moderations.filter((x) => !gone.has(x.id) && !gone.has(x.moderator) && left.has(x.path)),
            }
          })
        },
        addNote: (n) => {
          const id = uid('n')
          editModel((m) => ({ ...m, notes: [...m.notes, { ...n, id }] }))
          return id
        },
        setNote: (id, text) => editModel((m) => ({ ...m, notes: m.notes.map((n) => (n.id === id ? { ...n, text } : n)) })),
      }
    },
    {
      limit: 300,
      // O desenho e as correções de células entram no histórico; resultados, troca
      // de modelo e importação de outro arquivo, não.
      partialize: (s): Step => ({ models: s.project?.models, dataset: s.project?.dataset }),
      equality: (a, b) => a.models === b.models && (a.dataset === b.dataset || !sameOrigin(a.dataset, b.dataset)),
      handleSet: undefined,
    },
  ),
)

/** Guardado no histórico a cada mudança. */
export interface Step {
  models?: Model[]
  dataset?: Dataset | null
}
/** Diz a quem observa o projeto que a mudança veio de Desfazer ou Refazer. */
export const travelling: { via?: 'undo' | 'redo' } = {}

/**
 * O histórico guarda só `Step`; aplicar um passo exige recolocá-los no projeto
 * e garantir que o modelo ativo ainda exista.
 */
function travel(direction: 'undo' | 'redo') {
  const t = useProject.temporal.getState()
  const list = direction === 'undo' ? t.pastStates : t.futureStates
  const project = useProject.getState().project
  const step = list[list.length - 1] as Step | undefined
  if (!project || !step?.models) return
  const others = list.slice(0, -1)
  const now: Step = { models: project.models, dataset: project.dataset }
  t.pause()
  const activeModel = step.models.some((m) => m.id === project.activeModel) ? project.activeModel : step.models[0].id
  // Dados de outra importação ficam como estão.
  const dataset = sameOrigin(step.dataset, project.dataset) ? step.dataset! : project.dataset
  travelling.via = direction
  useProject.setState({ project: { ...project, models: step.models, dataset, activeModel, updatedAt: Date.now() } })
  travelling.via = undefined
  useProject.temporal.setState(
    direction === 'undo'
      ? { pastStates: others, futureStates: [...t.futureStates, now] }
      : { futureStates: others, pastStates: [...t.pastStates, now] },
  )
  t.resume()
}
export const undo = () => travel('undo')
export const redo = () => travel('redo')

export function useModel(): Model | null {
  return useProject((s) => s.project?.models.find((m) => m.id === s.project!.activeModel) ?? null)
}
export function currentModel(): Model | null {
  const p = useProject.getState().project
  return p?.models.find((m) => m.id === p.activeModel) ?? null
}
