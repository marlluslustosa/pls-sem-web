import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { estimate } from '../core/estimate.ts'

export interface Change { kind: 'add' | 'drop'; from: string; to: string; /** Quanto o BIC do destino muda; negativo é melhora. */ gain: number }
export interface Search {
  tried: number
  changes: Change[]
  /** Setas que podem ser invertidas sem mudar o que o desenho prevê. */
  reversible: [string, string][]
}
type Path = [string, string]

/**
 * Setas invertíveis (Lee e Hershberger, 1990): em X → Y, os outros antecedentes de Y são os mesmos de X.
 * Uma origem que divide o lugar com outras não serve: ao virar destino, perderia a correlação livre com elas.
 */
export function reversible(ids: string[], paths: Path[]): Path[] {
  const parents = (id: string) => paths.filter(([, b]) => b === id).map(([a]) => a)
  const origins = ids.filter((id) => !parents(id).length)
  return paths.filter(([a, b]) => {
    if (origins.includes(a) && origins.length > 1) return false
    const [own, other] = [parents(a), parents(b).filter((x) => x !== a)]
    return own.length === other.length && other.every((x) => own.includes(x))
  })
}
const reaches = (paths: Path[], from: string, to: string, seen = new Set<string>()): boolean =>
  from === to || paths.some(([a, b]) => a === from && !seen.has(b) && (seen.add(b), reaches(paths, b, to, seen)))

/** Uma seta a mais ou a menos por vez, sem criar volta e sem deixar constructo solto. */
export function neighbours(spec: EngineSpec): { kind: Change['kind']; path: Path; spec: EngineSpec }[] {
  const ids = spec.constructs.map((c) => c.id)
  // Com moderação ou ordem superior, uma seta pode depender de outra: ficam só as que dá para mexer sozinhas.
  const bound = (a: string, b: string) => spec.interactions.some((i) => i.id === a || ((i.iv === a || i.moderator === a) && spec.paths.some(([x, y]) => x === i.id && y === b)))
  const within = new Set((spec.dimensions ?? []).map((d) => d.id))
  const drops = spec.paths.filter(([a, b]) => !bound(a, b) && spec.paths.filter(([, y]) => y === b).length > 1 && spec.paths.some((p) => p.includes(a) && !(p[0] === a && p[1] === b)))
  const targets = ids.filter((id) => spec.paths.some(([, b]) => b === id))
  const adds = targets.flatMap((b) => ids.filter((a) => a !== b && !within.has(a) && !spec.paths.some(([x, y]) => x === a && y === b) && !reaches(spec.paths, b, a)).map((a): Path => [a, b]))
  return [
    ...drops.map((path) => ({ kind: 'drop' as const, path, spec: { ...spec, paths: spec.paths.filter((p) => p !== path) } })),
    ...adds.map((path) => ({ kind: 'add' as const, path, spec: { ...spec, paths: [...spec.paths, path] } })),
  ]
}

export function search(spec: EngineSpec, data: EngineData): Search {
  const n = data[0].length
  const bic = (s: EngineSpec, id: string): number | null => {
    try {
      const e = estimate(s, data)
      const r2 = e.r2[e.ids.indexOf(id)]
      return r2 === null ? null : n * Math.log(((1 - r2) * (n - 1)) / n) + (s.paths.filter(([, b]) => b === id).length + 1) * Math.log(n)
    } catch { return null }
  }
  const base = new Map(spec.constructs.map((c) => [c.id, spec.paths.some(([, b]) => b === c.id) ? bic(spec, c.id) : null]))
  const list = neighbours(spec)
  const changes = list.flatMap(({ kind, path: [from, to], spec: s }): Change[] => {
    const [now, before] = [bic(s, to), base.get(to)]
    return now === null || before === null || before === undefined ? [] : [{ kind, from, to, gain: now - before }]
  })
  return { tried: changes.length, changes: changes.filter((c) => c.gain <= -2).sort((a, b) => a.gain - b.gain), reversible: spec.interactions.length || spec.dimensions ? [] : reversible(spec.constructs.map((c) => c.id), spec.paths) }
}
