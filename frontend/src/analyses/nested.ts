import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { chiSquareUpper } from '../core/distributions.ts'
import { mixed } from '../core/mixed.ts'
import { ModelError } from '../core/model.ts'
import { clustering, edge, enoughGroups, indexOf, ordinary, type Clustering } from '../stats/multilevel.ts'
import { innerModel } from './scores.ts'

export interface NestedOptions {
  /** Coluna que diz o grupo de cada pessoa. */
  column: string
  /** Grupo de cada linha, montado na hora de calcular. */
  member?: (number | null)[]
}
export interface NestedPath {
  from: string; to: string
  /** Coeficiente do PLS-SEM comum e erro-padrão que ignora os grupos. */
  plain: number; plainSe: number
  b: number; se: number; p: number; low: number; high: number
  /** O caminho muda de um grupo para outro: desvio-padrão e teste. */
  sd: number; varies: number
  /** O ajuste com efeito variável ficou no limite do que os dados sustentam. */
  fragile: boolean
}
export interface Nested {
  column: string; n: number; excluded: number
  /** O modelo pede PLS consistente, que não tem escores próprios. */
  consistent: boolean
  groups: number; sizes: [number, number, number]
  constructs: { id: string; icc: number; design: number; p: number }[]
  paths: NestedPath[]
  /** Caminhos ausentes no desenho: o que sobra de ligação em cada um e o teste do conjunto. */
  missing?: { claims: { from: string; to: string; b: number; p: number }[]; /** Pares que não puderam ser testados; com eles, não há teste do conjunto. */ skipped: number; stat: number | null; df: number; p: number | null }
}

/** Pares sem seta, do anterior para o posterior, com os antecedentes dos dois (Shipley, 2009). Vazio se houver volta. */
export function absent(ids: string[], paths: [string, string][]): { from: string; to: string; given: string[] }[] {
  const parents = new Map(ids.map((id) => [id, paths.filter(([, b]) => b === id).map(([a]) => a)]))
  const order: string[] = []
  while (order.length < ids.length) {
    const next = ids.filter((id) => !order.includes(id) && parents.get(id)!.every((a) => order.includes(a)))
    if (!next.length) return []
    order.push(...next)
  }
  const linked = new Set(paths.map(([a, b]) => `${a}\n${b}`))
  return order.flatMap((to, i) => (parents.get(to)!.length ? order.slice(0, i).filter((from) => !linked.has(`${from}\n${to}`)).map((from) => ({ from, to, given: [...new Set([...parents.get(to)!, ...parents.get(from)!])].filter((x) => x !== from) })) : []))
}

/**
 * PLS-SEM com pessoas dentro de grupos, em dois passos: os escores vêm do PLS com
 * todos os casos, e cada equação interna é refeita com a constante variando entre grupos.
 */
export const nested = {
  total: (_o: NestedOptions) => 1,
  chunk: () => new Float64Array(1),
  finish(spec: EngineSpec, data: EngineData, o: NestedOptions): Nested {
    const member = o.member
    if (!member) throw new ModelError('variables', 'falta a coluna do grupo')
    const rows = member.map((_, r) => r).filter((r) => member[r] !== null && (spec.missing === 'mean' || data.every((c) => c[r] !== null)))
    const { at, values } = indexOf(rows.map((r) => member[r]!))
    const count = values.length
    if (!enoughGroups(rows.length, count)) throw new ModelError('fewGroups', o.column)
    const { equations, score, n } = innerModel(spec, data.map((c) => rows.map((r) => c[r])))
    if (n !== rows.length) throw new ModelError('tooFewRows', '')
    const one = new Float64Array(n).fill(1)
    const clusters = new Map<string, Clustering>()
    for (const c of spec.constructs) { const k = clustering(score.get(c.id)!, at, count); if (k) clusters.set(c.id, k) }
    const paths = equations.flatMap((e) => {
      const X = [one, ...e.from.map((id) => score.get(id)!)]
      const y = score.get(e.to)!
      const [m, plain] = [mixed(X, y, [one], at, count), ordinary(X, y)]
      if (!m || !plain) throw new ModelError('singular', '')
      return e.from.map((from, i): NestedPath => {
        const s = mixed(X, y, [one, X[i + 1]], at, count)
        return { from, to: e.to, plain: plain.b[i + 1], plainSe: plain.se[i + 1], b: m.b[i + 1], se: m.se[i + 1], p: m.p[i + 1], low: m.low[i + 1], high: m.high[i + 1], sd: s ? Math.sqrt(s.G[1][1]) : NaN, varies: s ? edge(m.deviance - s.deviance, 2) : NaN, fragile: !s || s.singular }
      })
    })
    const [first] = clusters.values()
    const claims = absent(spec.constructs.map((c) => c.id), spec.paths).map(({ from, to, given }) => {
      const X = [one, ...given.map((id) => score.get(id)!), score.get(from)!]
      const m = mixed(X, score.get(to)!, [one], at, count)
      return m && { from, to, b: m.b[X.length - 1], p: m.p[X.length - 1] }
    })
    const missing = claims.filter((c) => c !== null)
    const skipped = claims.length - missing.length
    const stat = missing.reduce((s, c) => s - 2 * Math.log(Math.max(c.p, 1e-300)), 0)
    return {
      column: o.column, consistent: !!spec.consistent, n, excluded: member.length - n, groups: count, sizes: first.sizes, paths, ...(missing.length ? { missing: { claims: missing, skipped, df: 2 * missing.length, ...(skipped ? { stat: null, p: null } : { stat, p: chiSquareUpper(stat, 2 * missing.length) }) } } : {}),
      constructs: spec.constructs.filter((c) => clusters.has(c.id)).map((c) => { const k = clusters.get(c.id)!; return { id: c.id, icc: k.icc, design: k.design, p: k.p } }),
    }
  },
}
