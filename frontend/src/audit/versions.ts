import type { Entry } from './log.ts'
import type { Snapshot } from './record.ts'
import { diffModel } from './diff.ts'
import type { Project } from '../state/project.ts'

/** Um cálculo que o usuário chegou a ver no relatório, com o modelo e os números daquele momento. */
export interface Version {
  id: string
  at: number
  snap: Snapshot
}
/** Do mais recente ao mais antigo. */
export function versionsOf(p: Project): Version[] {
  const seen = new Map<string, number>()
  for (const e of p.audit.entries) if (e.kind === 'section' || e.kind === 'estimate') seen.set(e.snap, seen.get(e.snap) ?? e.at)
  return [...seen].flatMap(([id, at]) => { const snap = p.audit.snapshots[id] as Snapshot | undefined; return snap?.estimate ? [{ id, at, snap }] : [] }).sort((a, b) => b.at - a.at)
}

export interface Change { name: string; before: number | null; after: number | null }
export interface Comparison {
  /** O que foi mudado no desenho, como frases do registro. */
  actions: Entry[]
  paths: Change[]
  r2: Change[]
  loadings: Change[]
}
function numbers(s: Snapshot): Record<'paths' | 'r2' | 'loadings', Map<string, number | null>> {
  const { input, estimate: e } = s
  const L = (id: string) => input.label[id] ?? id
  const at = (id: string) => e.ids.indexOf(id)
  const { spec } = input
  return {
    paths: new Map(spec.paths.map(([a, b]) => [`${L(a)} → ${L(b)}`, e.paths[at(a)][at(b)]])),
    r2: new Map(e.ids.filter((id) => spec.paths.some(([, to]) => to === id)).map((id) => [L(id), e.r2[at(id)]])),
    loadings: new Map(spec.constructs.flatMap((c) => c.items.map((i) => [`${L(i)} (${L(c.id)})`, e.loadings[e.indicators.indexOf(i)] ?? null] as const))),
  }
}
export function compareVersions(a: Snapshot, b: Snapshot): Comparison {
  const [x, y] = [numbers(a), numbers(b)]
  const join = (k: 'paths' | 'r2' | 'loadings'): Change[] => [...new Set([...x[k].keys(), ...y[k].keys()])].map((name) => ({ name, before: x[k].get(name) ?? null, after: y[k].get(name) ?? null }))
  return {
    actions: diffModel(a.model, b.model).filter((k) => k.kind !== 'layout' && k.kind !== 'look' && k.kind !== 'note').map((k): Entry => ({ ...k, at: 0 })),
    paths: join('paths'), r2: join('r2'), loadings: join('loadings'),
  }
}
