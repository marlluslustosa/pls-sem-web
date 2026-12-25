import type { EngineSpec } from '../contract/engine.ts'
import type { BootstrapRow, BootstrapSummary } from '../state/project.ts'
import { quantile, summarize, type Interval, type Parameter } from './bootstrap.ts'

export interface BootstrapOptions {
  samples: number
  seed: number
  alpha: number
  tails: 1 | 2
  /** Percentil, se ausente. */
  interval?: Interval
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

/** Em `weight` e `loading`, um lado é o indicador (ou a dimensão) e o outro, o constructo. */
export function itemAndOwner(spec: EngineSpec, r: { from: string; to: string }): { item: string; owner: string } {
  const dimension = (id: string) => !!spec.dimensions?.some((d) => d.id === id)
  const first = r.from.startsWith('x') || (!r.to.startsWith('x') && dimension(r.from))
  return first ? { item: r.from, owner: r.to } : { item: r.to, owner: r.from }
}

/** Contagem das subamostras em faixas iguais, para o gráfico. */
export function histogram(values: Float64Array, bins = 30): { from: number; width: number; counts: number[] } | undefined {
  let [low, high] = [Infinity, -Infinity]
  for (const v of values) {
    if (v < low) low = v
    if (v > high) high = v
  }
  if (!(high - low > 1e-10)) return undefined
  const width = (high - low) / bins
  const counts = Array<number>(bins).fill(0)
  for (const v of values) counts[Math.min(bins - 1, Math.floor((v - low) / width))]++
  return { from: low, width, counts }
}

/** Reúne as subamostras (uma por linha) nas tabelas do relatório. */
export function buildSummary(
  engine: BootstrapSummary['engine'],
  spec: EngineSpec,
  layout: Parameter[],
  original: ArrayLike<number>,
  rows: Float64Array,
  o: BootstrapOptions,
  jack?: Float64Array,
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
  const interval = o.interval ?? 'percentile'
  /** Aplica a mesma conta às subamostras, ao jackknife e à amostra original. */
  const describe = (value: (row: ArrayLike<number>, at: number) => number) => {
    const values = Float64Array.from(good, (i) => value(rows, i * k))
    const left = jack && Float64Array.from({ length: jack.length / k }, (_, i) => value(jack, i * k))
    return { values, stat: summarize(values, value(original, 0), o.alpha, o.tails, interval, left) }
  }
  const at = new Map(layout.map((p, j) => [`${p.kind}|${p.from}|${p.to}`, j]))
  const of = (kind: Parameter['kind']): BootstrapRow[] =>
    layout.flatMap((p, j) => {
      if (p.kind !== kind) return []
      const { values, stat } = describe((row, i) => row[i + j])
      const out: BootstrapRow = { from: p.from, to: p.to, stat }
      if (kind === 'path') out.histogram = histogram(values)
      // O teste do HTMT é sempre unicaudal, seja qual for a escolha para os caminhos.
      if (kind === 'htmt') out.upper = quantile(values.sort(), 1 - o.alpha)
      return [out]
    })
  const routes = mediatedRoutes(spec)
  const pathAt = (a: string, b: string) => at.get(`path|${a}|${b}`)!
  const specific = routes.map((r): BootstrapRow => {
    const cols = r.slice(1).map((b, i) => pathAt(r[i], b))
    return { from: r[0], to: r[r.length - 1], via: r.slice(1, -1), stat: describe((row, i) => cols.reduce((m, j) => m * row[i + j], 1)).stat }
  })
  const pairs = new Map(routes.map((r) => [`${r[0]}|${r[r.length - 1]}`, [r[0], r[r.length - 1]]]))
  const indirect = [...pairs.values()].map(([a, b]): BootstrapRow => {
    const t = at.get(`total|${a}|${b}`)!
    const d = at.get(`path|${a}|${b}`)
    return { from: a, to: b, stat: describe((row, i) => row[i + t] - (d === undefined ? 0 : row[i + d])).stat }
  })
  // Efeito de cada trecho em função do moderador: coeficiente + interação × nível.
  const termOf = (a: string, b: string, w?: string) => spec.interactions.find((x) => x.iv === a && (!w || x.moderator === w) && at.has(`path|${x.id}|${b}`))
  const legs = (route: string[], w: string) => route.slice(1).map((b, q) => {
    const term = termOf(route[q], b, w)
    return { main: pathAt(route[q], b), extra: term ? pathAt(term.id, b) : -1 }
  })
  const along = (parts: ReturnType<typeof legs>, level: number) => (row: ArrayLike<number>, i: number) =>
    parts.reduce((m, l) => m * (row[i + l.main] + (l.extra < 0 ? 0 : level * row[i + l.extra])), 1)
  const levels = (parts: ReturnType<typeof legs>) => [-1, 0, 1].map((v) => describe(along(parts, v)).stat)
  const slopes = spec.interactions.flatMap((x) => spec.paths.filter(([a]) => a === x.id).map(([, to]) => {
    const parts = legs([x.iv, to], x.moderator)
    const curve = Array.from({ length: 81 }, (_, q) => (q - 40) / 10).map((level) => {
      const { stat } = describe(along(parts, level))
      return { level, value: stat.original, low: stat.low, high: stat.high }
    })
    return { term: x.id, from: x.iv, to, moderator: x.moderator, levels: levels(parts), curve }
  }))
  const conditioned = routes.filter((r) => !spec.interactions.some((x) => x.id === r[0])).flatMap((route) =>
    [...new Set(spec.interactions.map((x) => x.moderator))].flatMap((moderator) => {
      const parts = legs(route, moderator)
      const n = parts.filter((l) => l.extra >= 0).length
      // O moderador não pode ser parte do próprio trajeto.
      if (!n || route.includes(moderator)) return []
      const index = n === 1 ? describe((row, i) => parts.reduce((m, l) => m * row[i + (l.extra < 0 ? l.main : l.extra)], 1)).stat : null
      return [{ route, moderator, levels: levels(parts), index }]
    }))
  return {
    engine, samples: good.length, failed: total - good.length, seed: o.seed, alpha: o.alpha, tails: o.tails,
    ...(interval === 'percentile' ? {} : { interval }),
    paths: of('path'), totals: of('total'), indirect, specific,
    weights: of('weight'), loadings: of('loading'), htmt: of('htmt'), r2: of('r2'),
    ...(slopes.length ? { conditional: { slopes, indirect: conditioned } } : {}),
  }
}
