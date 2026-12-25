import type { EngineData } from '../contract/engine.ts'
import { studentCritical, studentTwoTailed } from '../core/distributions.ts'
import { ModelError } from '../core/model.ts'
import { RRandom } from '../core/rng.ts'
import { inference, leastSquares } from './fit.ts'
import { complete, type Asked, type DataCompute, type DataOptions } from './types.ts'

export interface ProcessOptions extends DataOptions {
  order: 'parallel' | 'serial'
  /** O que o moderador muda. */
  where: 'direct' | 'first' | 'second'
  samples: number
  seed: number
}
interface Interval {
  se: number
  stat: number
  p: number
  low: number
  high: number
}
export interface Coefficient extends Interval {
  /** Nomes das colunas; dois quando é um produto e nenhum na constante. */
  of: string[]
  level?: string
  b: number
}
/** Efeito com faixa de 95% das subamostras. */
export interface Estimate {
  value: number
  low: number
  high: number
}
export interface Process {
  outcome: string
  predictor: string
  mediators: string[]
  moderator?: string
  controls: string[]
  order: ProcessOptions['order']
  where?: ProcessOptions['where']
  n: number
  excluded: number
  /** Categorias dos preditores de duas categorias, a segunda valendo 1. */
  levels: Record<string, string[]>
  equations: { target: string; r2: number; terms: Coefficient[] }[]
  /** Valores do moderador em que os efeitos são lidos. */
  probes: { value: number; name?: string; at?: -1 | 0 | 1 }[]
  /** Direto, um por valor do moderador quando ele o muda. */
  direct: ({ b: number } & Interval)[]
  total?: { b: number } & Interval
  /** Sem `index`, o moderador não toca a rota e há um efeito só. */
  routes: { via: string[]; effects: Estimate[]; standardized?: number; index?: Estimate }[]
  /** Soma das rotas, com mais de uma. */
  indirect?: Estimate[]
  /** Pontos em que o efeito muda de significativo para não significativo (Johnson-Neyman). */
  region?: { limits: number[]; significant: boolean[]; share: number; range: [number, number] }
  /** Linhas do gráfico de moderação, em desvios-padrão. */
  lines?: { x: string; y: string; lines: { probe: number; low: number; high: number; slope: number }[] }[]
  samples: number
  failed: number
  seed: number
}

interface Column {
  name: string
  x: Float64Array
}
interface Setup {
  n: number
  rows: number[]
  y: Column
  x: Column
  m: Column[]
  w?: Column
  c: (Column & { level?: string })[]
  levels: Record<string, string[]>
  order: ProcessOptions['order']
  where?: ProcessOptions['where']
  probes: Process['probes']
}
const mean = (v: ArrayLike<number>) => { let s = 0; for (let i = 0; i < v.length; i++) s += v[i]; return s / v.length }
const deviation = (v: Float64Array) => { const m = mean(v); return Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1)) }

function setup(data: EngineData, o: Asked<ProcessOptions>): Setup {
  const rows = complete(data)
  const levels: Setup['levels'] = {}
  const all = o.variables.map((v, i) => {
    const raw = Float64Array.from(rows, (r) => data[i][r]!)
    const seen = [...new Set(raw)].sort((a, b) => a - b)
    if (seen.length < 2) throw new ModelError('zeroVariance', v.name)
    return { v, raw, seen }
  })
  const plain = ({ v, raw, seen }: (typeof all)[number]): Column => {
    if (!v.levels) return { name: v.name, x: raw }
    if (seen.length > 2) throw new ModelError('variables', v.name)
    levels[v.name] = seen.map((k) => v.levels![k])
    return { name: v.name, x: raw.map((k) => (k === seen[1] ? 1 : 0)) }
  }
  const of = (role: string) => all.filter((a) => a.v.role === role)
  const [y, x] = [of('outcome')[0], of('predictor')[0]]
  if (!y || !x) throw new ModelError('variables', 'faltam variáveis')
  const m = of('mediators').map(plain)
  const w = of('moderator')[0] && plain(of('moderator')[0])
  const c = of('controls').flatMap((a) => (a.v.levels && a.seen.length > 2 ? a.seen.slice(1).map((k) => ({ name: a.v.name, level: a.v.levels![k], x: a.raw.map((r) => (r === k ? 1 : 0)) })) : [plain(a)]))
  const where = w ? (m.length ? o.where : 'direct') : undefined
  let probes: Setup['probes'] = []
  if (w) {
    const seen = [...new Set(w.x)].sort((a, b) => a - b)
    const [center, sd] = [mean(w.x), deviation(w.x)]
    probes = seen.length === 2 ? seen.map((value, i) => ({ value, name: levels[w.name]?.[i] ?? String(value) })) : ([-1, 0, 1] as const).map((at) => ({ value: center + at * sd, at }))
  }
  if (rows.length < m.length + c.length + 8) throw new ModelError('tooFewRows', 'poucos casos')
  return { n: rows.length, rows, y: plain(y), x: plain(x), m, w, c, levels, order: m.length > 1 ? o.order : 'parallel', where, probes }
}

type Plan = { target: Column; columns: { of: Column[]; level?: string }[] }
/** Uma regressão por mediador e uma do resultado. */
function equations(s: Setup): Plan[] {
  const controls = s.c.map((c) => ({ of: [c], level: c.level }))
  const w = s.w!
  const mediators = s.m.map((target, i): Plan => {
    const moderated = s.where === 'first' && (s.order === 'parallel' || i === 0)
    return { target, columns: [{ of: [s.x] }, ...(s.order === 'serial' ? s.m.slice(0, i).map((k) => ({ of: [k] })) : []), ...(moderated ? [{ of: [w] }, { of: [s.x, w] }] : []), ...controls] }
  })
  const last = s.order === 'serial' ? s.m.slice(-1) : s.m
  return [...mediators, {
    target: s.y,
    columns: [
      { of: [s.x] }, ...s.m.map((k) => ({ of: [k] })),
      ...(s.where === 'direct' ? [{ of: [w] }, { of: [s.x, w] }] : s.where === 'second' ? [{ of: [w] }, ...last.map((k) => ({ of: [k, w] }))] : []),
      ...controls,
    ],
  }]
}
const design = (plan: Plan, pick: ArrayLike<number>): Float64Array[] =>
  [new Float64Array(pick.length).fill(1), ...plan.columns.map(({ of }) => Float64Array.from(pick, (r) => of.reduce((v, k) => v * k.x[r], 1)))]
const find = (p: Plan, ...of: Column[]) => 1 + p.columns.findIndex((c) => c.of.length === of.length && of.every((k, i) => c.of[i] === k))

/** Rotas do preditor ao resultado: uma por mediador, ou todas as sequências possíveis. */
function routesOf(s: Setup): number[][] {
  if (s.order === 'parallel') return s.m.map((_, i) => [i])
  return Array.from({ length: 2 ** s.m.length - 1 }, (_, k) => s.m.flatMap((_m, i) => ((k + 1) >> i & 1 ? [i] : []))).sort((a, b) => a.length - b.length || a[0] - b[0])
}
/** Efeitos indiretos de uma amostra: cada rota em cada valor do moderador e, quando há moderação, o índice. */
function indirects(s: Setup, plans: Plan[], b: Float64Array[]): number[] {
  const out: number[] = []
  const probes = s.where && s.where !== 'direct' ? s.probes.map((p) => p.value) : [0]
  const yPlan = plans.at(-1)!
  const yb = b.at(-1)!
  const routes = routesOf(s)
  const total = probes.map(() => 0)
  for (const route of routes) {
    const [first, last] = [route[0], route.at(-1)!]
    const a = b[first][find(plans[first], s.x)]
    const end = yb[find(yPlan, s.m[last])]
    let middle = 1
    for (let i = 1; i < route.length; i++) middle *= b[route[i]][find(plans[route[i]], s.m[route[i - 1]])]
    const [k1, k2] = [s.where === 'first' ? find(plans[first], s.x, s.w!) : 0, s.where === 'second' ? find(yPlan, s.m[last], s.w!) : 0]
    const [da, de] = [k1 ? b[first][k1] : 0, k2 ? yb[k2] : 0]
    probes.forEach((w, i) => { const v = (a + da * w) * middle * (end + de * w); total[i] += v; out.push(v) })
    // Só uma das pontas é moderada, por isso o efeito é uma reta em função do moderador.
    if (s.where && s.where !== 'direct') out.push(da * middle * end + a * middle * de)
  }
  return routes.length > 1 ? [...out, ...total] : out
}

export const process = {
  total: (o) => (o.roles.mediators?.length ? o.samples : 1),
  chunk(_spec, data, o, from, to) {
    const s = setup(data, o)
    if (!s.m.length) return new Float64Array(to - from + 1)
    const plans = equations(s)
    const size = indirects(s, plans, plans.map((p) => new Float64Array(p.columns.length + 1))).length
    const out = new Float64Array((to - from + 1) * size).fill(NaN)
    for (let k = from; k <= to; k++) {
      const rng = new RRandom(o.seed + k)
      const pick = Array.from({ length: s.n }, () => rng.index(s.n))
      const b = plans.map((p) => leastSquares(design(p, pick), Float64Array.from(pick, (r) => p.target.x[r]))?.b)
      if (b.every((v) => v)) out.set(indirects(s, plans, b as Float64Array[]), (k - from) * size)
    }
    return out
  },
  finish(_spec, data, o, rows): Process {
    const s = setup(data, o)
    if (!s.m.length && !s.w) throw new ModelError('variables', 'faltam variáveis')
    const plans = equations(s)
    const everyone = Array.from({ length: s.n }, (_, r) => r)
    const fits = plans.map((p) => leastSquares(design(p, everyone), p.target.x))
    if (fits.some((f) => !f)) throw new ModelError('singular', 'sem solução')
    const eq = plans.map((p, i) => {
      const f = fits[i]!
      const q = f.b.length
      const m = mean(p.target.x)
      return {
        target: p.target.name, r2: 1 - f.rss / p.target.x.reduce((a, v) => a + (v - m) ** 2, 0),
        terms: [{ of: [] as string[] }, ...p.columns.map((c) => ({ of: c.of.map((k) => k.name), level: c.level }))].map((c, k): Coefficient => ({ ...c, b: f.b[k], ...inference(f.b[k], Math.sqrt(f.V[k * (q + 1)]), s.n - q) })),
      }
    })
    /** Efeito de uma coluna em um valor do moderador. */
    const slope = (i: number, x: Column, w?: number) => {
      const [p, f] = [plans[i], fits[i]!]
      const q = f.b.length
      const a = find(p, x)
      const k = s.w ? find(p, x, s.w) : 0
      const at = k && w !== undefined ? w : 0
      const b = f.b[a] + (k ? f.b[k] * at : 0)
      const v = f.V[a * (q + 1)] + (k ? 2 * at * f.V[a * q + k] + at * at * f.V[k * (q + 1)] : 0)
      return { b, ...inference(b, Math.sqrt(v), s.n - q) }
    }
    const last = plans.length - 1
    const direct = s.where === 'direct' ? s.probes.map((p) => slope(last, s.x, p.value)) : [slope(last, s.x)]
    let total: Process['total']
    if (s.m.length && !s.w) {
      const p: Plan = { target: s.y, columns: [{ of: [s.x] }, ...s.c.map((c) => ({ of: [c], level: c.level }))] }
      const f = leastSquares(design(p, everyone), s.y.x)!
      total = { b: f.b[1], ...inference(f.b[1], Math.sqrt(f.V[f.b.length + 1]), s.n - f.b.length) }
    }

    const values = s.m.length ? indirects(s, plans, fits.map((f) => f!.b)) : []
    const size = values.length
    const interval = (i: number): Estimate => {
      const v = Array.from({ length: o.samples }, (_, k) => rows[k * size + i]).filter(Number.isFinite).sort((a, b) => a - b)
      const at = (p: number) => { const h = (v.length - 1) * p; const k = Math.floor(h); return v[k] + (h - k) * ((v[k + 1] ?? v[k]) - v[k]) }
      return { value: values[i], low: at(0.025), high: at(0.975) }
    }
    const moderated = !!s.where && s.where !== 'direct'
    const width = moderated ? s.probes.length : 1
    const scale = s.levels[s.x.name] ? 1 / deviation(s.y.x) : deviation(s.x.x) / deviation(s.y.x)
    let at = 0
    const routes = routesOf(s).map((r) => {
      const effects = Array.from({ length: width }, () => interval(at++))
      const via = r.map((i) => s.m[i].name)
      if (!moderated) return { via, effects, standardized: effects[0].value * scale }
      const index = interval(at++)
      const touched = s.order === 'parallel' || (s.where === 'first' ? r[0] === 0 : r.at(-1) === s.m.length - 1)
      return touched ? { via, effects, index } : { via, effects: effects.slice(0, 1) }
    })
    const indirect = routes.length > 1 ? Array.from({ length: width }, () => interval(at++)) : undefined

    let region: Process['region']
    if (s.where === 'direct' && s.w && s.probes.length === 3) {
      const f = fits[last]!
      const q = f.b.length
      const [a, k] = [find(plans[last], s.x), find(plans[last], s.x, s.w)]
      const t2 = studentCritical(0.05, s.n - q) ** 2
      const [A, B, C] = [f.b[k] ** 2 - t2 * f.V[k * (q + 1)], 2 * (f.b[a] * f.b[k] - t2 * f.V[a * q + k]), f.b[a] ** 2 - t2 * f.V[a * (q + 1)]]
      const D = B * B - 4 * A * C
      const [low, high] = [s.w.x.reduce((x, v) => Math.min(x, v), Infinity), s.w.x.reduce((x, v) => Math.max(x, v), -Infinity)]
      const limits = D > 0 ? [(-B - Math.sqrt(D)) / (2 * A), (-B + Math.sqrt(D)) / (2 * A)].sort((x, y) => x - y).filter((v) => v > low && v < high) : []
      const sure = (w: number) => { const e = slope(last, s.x, w); return studentTwoTailed(e.stat, s.n - q) < 0.05 }
      const edges = [low, ...limits, high]
      region = { limits, range: [low, high], significant: edges.slice(1).map((v, i) => sure((v + edges[i]) / 2)), share: s.w.x.reduce((c, w) => c + (sure(w) ? 1 : 0), 0) / s.n }
    }

    let lines: Process['lines']
    if (s.where && s.w) {
      const focal = s.where === 'direct' ? [{ i: last, x: s.x }] : s.where === 'first' ? (s.order === 'serial' ? [0] : s.m.map((_, i) => i)).map((i) => ({ i, x: s.x })) : (s.order === 'serial' ? s.m.slice(-1) : s.m).map((x) => ({ i: last, x }))
      lines = focal.map(({ i, x }) => {
        const [p, f] = [plans[i], fits[i]!]
        const [center, unit] = [mean(p.target.x), deviation(p.target.x)]
        const [mx, sx] = [mean(x.x), deviation(x.x)]
        const guess = (xv: number, wv: number) => {
          const value = (k: Column) => (k === x ? xv : k === s.w ? wv : mean(k.x))
          return (f.b[0] + p.columns.reduce((a, c, j) => a + f.b[j + 1] * c.of.reduce((v, k) => v * value(k), 1), 0) - center) / unit
        }
        return { x: x.name, y: p.target.name, lines: s.probes.map((q, probe) => { const [low, high] = [guess(mx - sx, q.value), guess(mx + sx, q.value)]; return { probe, low, high, slope: slope(i, x, q.value).b } }) }
      })
    }
    return {
      outcome: s.y.name, predictor: s.x.name, mediators: s.m.map((k) => k.name), moderator: s.w?.name, controls: [...new Set(s.c.map((k) => k.name))], order: s.order, where: s.where,
      n: s.n, excluded: data[0].length - s.n, levels: s.levels, equations: eq, probes: s.probes, direct, total, routes, indirect, region, lines,
      samples: s.m.length ? o.samples : 0, seed: o.seed, failed: size ? Array.from({ length: o.samples }, (_, k) => rows[k * size]).filter((v) => !Number.isFinite(v)).length : 0,
    }
  },
} satisfies DataCompute<ProcessOptions, Process>
