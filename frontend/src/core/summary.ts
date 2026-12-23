import type { EngineSpec } from '../contract/engine.ts'
import type { BootstrapRow, BootstrapSummary } from '../state/project.ts'
import { summarize, type Parameter } from './bootstrap.ts'

export interface BootstrapOptions {
  samples: number
  seed: number
  alpha: number
  tails: 1 | 2
}

/** Todos os trajetos com pelo menos um mediador, como listas de constructos. */
export function mediatedRoutes(spec: EngineSpec, limit = 2000): string[][] {
  const out: string[][] = []
  const walk = (route: string[]) => {
    for (const [a, b] of spec.paths) {
      if (a !== route[route.length - 1] || out.length >= limit) continue
      const next = [...route, b]
      if (next.length > 2) out.push(next)
      walk(next)
    }
  }
  for (const id of [...spec.constructs, ...spec.interactions].map((c) => c.id)) walk([id])
  return out
}

/** Reúne as subamostras (uma por linha) nas tabelas do relatório. */
export function buildSummary(
  engine: BootstrapSummary['engine'],
  spec: EngineSpec,
  layout: Parameter[],
  original: ArrayLike<number>,
  rows: Float64Array,
  o: BootstrapOptions,
): BootstrapSummary {
  const k = layout.length
  const total = rows.length / k
  const good: number[] = []
  for (let i = 0; i < total; i++) {
    let ok = true
    for (let j = 0; j < k && ok; j++) ok = Number.isFinite(rows[i * k + j])
    if (ok) good.push(i)
  }
  if (good.length < 2) throw new Error('nenhuma subamostra teve solução')
  const column = (j: number) => Float64Array.from(good, (i) => rows[i * k + j])
  const at = new Map(layout.map((p, j) => [`${p.kind}|${p.from}|${p.to}`, j]))
  const of = (kind: Parameter['kind']): BootstrapRow[] =>
    layout.flatMap((p, j) =>
      p.kind === kind ? [{ from: p.from, to: p.to, stat: summarize(column(j), original[j], o.alpha, o.tails) }] : [],
    )
  const routes = mediatedRoutes(spec)
  const pathAt = (a: string, b: string) => at.get(`path|${a}|${b}`)!
  const specific = routes.map((r): BootstrapRow => {
    const cols = r.slice(1).map((b, i) => pathAt(r[i], b))
    const values = Float64Array.from(good, (i) => cols.reduce((m, j) => m * rows[i * k + j], 1))
    const value = cols.reduce((m, j) => m * original[j], 1)
    return { from: r[0], to: r[r.length - 1], via: r.slice(1, -1), stat: summarize(values, value, o.alpha, o.tails) }
  })
  const pairs = new Map(routes.map((r) => [`${r[0]}|${r[r.length - 1]}`, [r[0], r[r.length - 1]]]))
  const indirect = [...pairs.values()].map(([a, b]): BootstrapRow => {
    const t = at.get(`total|${a}|${b}`)!
    const d = at.get(`path|${a}|${b}`)
    const values = Float64Array.from(good, (i) => rows[i * k + t] - (d === undefined ? 0 : rows[i * k + d]))
    return { from: a, to: b, stat: summarize(values, original[t] - (d === undefined ? 0 : original[d]), o.alpha, o.tails) }
  })
  return {
    engine, samples: good.length, failed: total - good.length, seed: o.seed, alpha: o.alpha, tails: o.tails,
    paths: of('path'), totals: of('total'), indirect, specific,
    weights: of('weight'), loadings: of('loading'), htmt: of('htmt'), r2: of('r2'),
  }
}
