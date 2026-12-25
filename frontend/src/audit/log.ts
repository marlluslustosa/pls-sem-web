import { z } from 'zod'
import type { Describe } from '../data/import.ts'
import type { Prepared, Side } from '../model/types.ts'
import type { AnalysisId } from '../analyses/compute.ts'
import type { DataAnalysisId } from '../stats/compute.ts'
import type { EngineId } from '../engines/types.ts'

/**
 * Registro do que o usuário fez. Guarda dados, não frases: nomes, indicadores e
 * parâmetros do momento, porque depois o constructo pode ser renomeado ou
 * excluído. O texto só nasce na exportação.
 */
export interface ModelState {
  name: string
  constructs: { name: string; mode: 'A' | 'B'; items: string[]; /** Nomes dos constructos que medem este, se for de ordem superior. */ dimensions?: string[] }[]
  paths: [string, string][]
  /** Moderador, origem e destino do caminho moderado. */
  moderations: [string, string, string][]
}
export interface OpenState {
  data: { name: string; rows: number; columns: number; codes: number[] } | null
  models: ModelState[]
  active: string
}
export type JobName = 'estimate' | 'bootstrap' | 'predict' | AnalysisId | DataAnalysisId
export type FileKind = 'xlsx' | 'docx' | 'tex' | 'csv' | 'json' | 'html' | 'scores' | 'replication' | 'svg' | 'png' | 'project' | 'rscript' | 'rdata' | 'steps-pdf' | 'steps-odt'

/** De onde o projeto veio. `first`: já existia antes de haver registro. */
export type How = 'new' | 'example' | 'tutorial' | 'file' | 'copy' | 'list' | 'r' | 'first'

export type Action =
  | { kind: 'open'; how: How; name: string; state: OpenState }
  | { kind: 'resume' }
  | { kind: 'project-name'; before: string; after: string }
  | { kind: 'data'; name: string; rows: number; columns: number; numeric: number; codes: number[]; replaced: string | null; matrix?: true }
  | { kind: 'codes'; before: number[]; after: number[] }
  /** Coluna criada a partir de uma análise. */
  | { kind: 'column'; name: string; from: AnalysisId | 'types' }
  /** Preparo das colunas ou dos casos; `undone`: foi desfeito. */
  | { kind: 'prepare'; what: Prepared; rows: number; columns: number; undone?: true }
  | { kind: 'cell'; column: string; row: number; before: number | string | null; after: number | string | null }
  | { kind: 'explore'; revision: string; name: string; rows: number; codes: number[]; stats: Describe[] }
  | { kind: 'model'; what: 'add' | 'copy' | 'remove' | 'select'; name: string; from?: string; /** Modelo que ficou aberto depois de excluir. */ active?: string }
  | { kind: 'model-name'; before: string; after: string }
  | { kind: 'construct'; what: 'add' | 'remove'; name: string; mode: 'A' | 'B'; items: string[]; model: string }
  | { kind: 'construct-name'; before: string; after: string; model: string }
  | { kind: 'mode'; name: string; mode: 'A' | 'B'; model: string }
  | { kind: 'items'; name: string; added: string[]; removed: string[]; model: string }
  /** `null`: o constructo volta a ser medido por indicadores. */
  | { kind: 'dimensions'; name: string; dimensions: string[] | null; model: string }
  | { kind: 'path'; what: 'add' | 'remove'; from: string; to: string; model: string }
  | { kind: 'moderation'; what: 'add' | 'remove'; moderator: string; from: string; to: string; model: string }
  | { kind: 'refused'; reason: 'cycle' | 'duplicate' | 'self' | 'dimension'; from: string; to: string; model: string }
  | { kind: 'layout'; model: string }
  /** Como o constructo aparece: de que lado ficam os indicadores, ou se estão à mostra. */
  | { kind: 'look'; what: Side | 'hide' | 'show'; name: string; model: string }
  | { kind: 'note'; what: 'add' | 'edit' | 'remove'; text: string; model: string }
  | { kind: 'setting'; key: string; before?: string | number; after?: string | number }
  | { kind: 'engine'; engine: EngineId }
  | { kind: 'estimate'; snap: string; engine: EngineId; version: string }
  | { kind: 'bootstrap'; snap: string; result: string }
  | { kind: 'predict'; snap: string; result: string }
  | { kind: 'analysis'; id: AnalysisId; snap: string; result: string }
  /** Análise só com os dados; `result` guarda opções e números. */
  | { kind: 'data-analysis'; id: DataAnalysisId; title: string; result: string }
  | { kind: 'stopped'; job: JobName; reason: 'cancel' | 'error' | 'reload'; detail: string }
  | { kind: 'section'; id: string; title: string; snap: string; boot: string | null; pred: string | null; /** Resultados das análises do catálogo, por identificador. */ extra?: Record<string, string> }
  | { kind: 'file'; what: FileKind; name: string }
  | { kind: 'copy'; what: 'table' | 'code'; title: string }
  | { kind: 'console'; code: string; output: string; error: boolean; engine: 'webr' | 'local' }
  | { kind: 'verify'; target: 'webr' | 'local'; version: string; same: boolean; max: number; values: number }
  | { kind: 'click'; label: string; place: string }
  | { kind: 'key'; label: string; place: string }
  /** O que foi digitado e a ferramenta não aceitou. */
  | { kind: 'rejected'; label: string; value: string; reason: 'number' | 'name' | 'format'; place: string }
  | { kind: 'field'; label: string; value: string; place: string }

export type Entry = Action & {
  at: number
  /** Efeito de Desfazer ou Refazer, e não de uma edição nova. */
  via?: 'undo' | 'redo'
  /** Quantas repetições seguidas esta linha reúne. */
  n?: number
}

/** Leitura tolerante: um arquivo de versão futura pode trazer ações novas. */
const entrySchema = z.looseObject({ at: z.number(), kind: z.string() }) as unknown as z.ZodType<Entry>
export const auditSchema = z.object({
  entries: z.array(entrySchema),
  /** Modelo, opções e números de cada estimação consultada, por identificador curto. */
  snapshots: z.record(z.string(), z.unknown()),
})
export type Audit = z.infer<typeof auditSchema>
export const emptyAudit = (): Audit => ({ entries: [], snapshots: {} })

/** Dados da capa do documento de passos. Quem assina é o usuário da ferramenta. */
export const coverSchema = z.object({
  title: z.string(), author: z.string(), institution: z.string(), program: z.string(), city: z.string(), year: z.string(),
})
export type Cover = z.infer<typeof coverSchema>

/** Só na trilha literal; não viram passo. */
export const TRAIL: ReadonlySet<Entry['kind']> = new Set(['click', 'key', 'field', 'rejected', 'resume'])

/**
 * Cliques e campos à espera. Gravar durante o próprio evento redesenha a tela
 * antes de o React tratar o clique, e um botão de opção perde a troca. Por isso
 * eles entram logo antes do efeito que causaram ou, se não houve, em seguida.
 */
export const waiting: Entry[] = []

/** Junta repetições seguidas: arrastar o mesmo desenho, digitar em um campo de opções. */
function merge(last: Entry, next: Entry): Entry | null {
  if (last.via !== next.via) return null
  const n = (last.n ?? 1) + 1
  if (last.kind === 'layout' && next.kind === 'layout' && last.model === next.model) return { ...next, n }
  // Só o que se digita: trocar o esquema e voltar são duas escolhas.
  if (last.kind === 'setting' && next.kind === 'setting' && last.key === next.key && last.key === 'maxIterations') return { ...next, before: last.before }
  if (last.kind === 'section' && next.kind === 'section' && last.id === next.id && last.snap === next.snap && last.boot === next.boot && last.pred === next.pred && JSON.stringify(last.extra) === JSON.stringify(next.extra)) return last
  if ((last.kind === 'click' || last.kind === 'key') && next.kind === last.kind && last.label === next.label && last.place === next.place) return { ...next, n }
  if (last.kind === 'resume' && next.kind === 'resume') return { ...next, n }
  return null
}

export function append(entries: Entry[], added: Entry[]): Entry[] {
  const out = [...entries]
  for (const e of added) {
    // Um clique entre duas repetições não as separa: digitar 300 em Opções é um ajuste só.
    let i = out.length - 1
    if (!TRAIL.has(e.kind)) while (i >= 0 && TRAIL.has(out[i].kind) && out.length - i < 6) i--
    const joined = i >= 0 ? merge(out[i], e) : null
    if (!joined) out.push(e)
    else if (joined !== out[i]) {
      out.splice(i, 1)
      out.push(joined)
    }
  }
  return out
}
