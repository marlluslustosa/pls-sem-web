import { analysisIds, sectionOf } from '../analyses/compute.ts'
import { TRAIL, type Entry, type ModelState, type OpenState } from './log.ts'
import { replay } from './replay.ts'

/** Assunto de um passo. Cada um tem a sua introdução no documento. */
export type Topic =
  | 'open' | 'data' | 'codes' | 'column' | 'prepare' | 'cells' | 'explore' | 'model' | 'revision' | 'settings' | 'engine'
  | 'estimate' | 'section' | 'bootstrap' | 'predict' | 'analysis' | 'data-analysis' | 'stopped' | 'files' | 'code' | 'console' | 'verify'

export interface Step {
  topic: Topic
  /** Seção do relatório, quando o passo é a consulta a uma. */
  section?: Extract<Entry, { kind: 'section' }>
  entries: Entry[]
  /** Projeto logo depois do passo. */
  state: OpenState
  /** Passo anterior com o mesmo assunto, que já traz a introdução completa. */
  earlier?: number
  /** Consultas repetidas à mesma tabela, com os mesmos números. */
  revisits: number
}

const MODEL: ReadonlySet<Entry['kind']> = new Set([
  'model', 'model-name', 'construct', 'construct-name', 'mode', 'items', 'dimensions', 'path', 'moderation', 'refused', 'layout', 'look', 'note', 'project-name',
])

function topicOf(e: Entry, calculated: boolean): Topic {
  if (MODEL.has(e.kind)) return calculated ? 'revision' : 'model'
  switch (e.kind) {
    case 'cell': return 'cells'
    case 'setting': return 'settings'
    case 'file': return e.what === 'rscript' || e.what === 'rdata' ? 'code' : 'files'
    case 'copy': return e.what === 'code' ? 'code' : 'files'
    default: return e.kind as Topic
  }
}

/** O bootstrapping e o PLSpredict mudam só estas partes do relatório. */
const USES_BOOT = /^(boot|mediation|moderation|summary|config|paths|weights|sample)/
const USES_PRED = /^(predict|summary|config)/

/** Partes que mostram também o resultado de uma análise do catálogo. */
const uses = (section: string, a: (typeof analysisIds)[number]) => sectionOf[a] === section || section === 'summary' || (section === 'ipma' && a === 'nca')

/**
 * Junta as ações seguidas de mesmo assunto em um passo. A ordem é sempre a que
 * o usuário seguiu. Rever uma tabela com os mesmos números não abre outro passo,
 * mas a consulta continua no registro cronológico.
 */
export function toSteps(entries: Entry[]): Step[] {
  const out: Step[] = []
  const seen = new Map<string, Step>()
  const first = new Map<string, number>()
  let state: OpenState = { data: null, models: [], active: '' }
  let calculated = false
  let last: Step | null = null
  for (const e of entries) {
    state = replay(state, e)
    if (TRAIL.has(e.kind)) continue
    // Sozinho, mover elementos ou trocar de modelo em exibição não é um passo da análise.
    const topic = topicOf(e, calculated)
    if (e.kind === 'estimate' || e.kind === 'section' || e.kind === 'bootstrap' || e.kind === 'predict' || e.kind === 'analysis') calculated = true
    if (e.kind === 'section') {
      const key = [e.id, e.snap, USES_BOOT.test(e.id) ? e.boot : '', USES_PRED.test(e.id) ? e.pred : '', ...analysisIds.map((a) => (uses(e.id, a) ? e.extra?.[a] : ''))].join('|')
      const before = seen.get(key)
      if (before) {
        before.revisits++
        continue
      }
      last = { topic, section: e, entries: [e], state, revisits: 0 }
      seen.set(key, last)
      out.push(last)
      continue
    }
    if (last && last.topic === topic && topic !== 'open' && topic !== 'data-analysis') {
      last.entries.push(e)
      last.state = state
      continue
    }
    last = { topic, entries: [e], state, revisits: 0 }
    out.push(last)
  }
  const kept = out.filter((s) => (s.topic !== 'model' && s.topic !== 'revision') || s.entries.some((e) => e.kind !== 'layout' && e.kind !== 'look' && !(e.kind === 'model' && e.what === 'select')))
  kept.forEach((s, i) => {
    const own = s.entries[0]
    const key = s.section ? `section|${s.section.id}` : own.kind === 'data-analysis' ? `data|${own.id}` : s.topic
    if (first.has(key)) s.earlier = first.get(key)
    else first.set(key, i)
  })
  return kept
}

export const activeModel = (s: OpenState): ModelState | undefined => s.models.find((m) => m.name === s.active)
