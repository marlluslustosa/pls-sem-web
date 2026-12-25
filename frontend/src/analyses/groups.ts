import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { quantile } from '../core/bootstrap.ts'
import { studentTwoTailed } from '../core/distributions.ts'
import { identity } from '../core/estimate.ts'
import { lowerOrder, ModelError, prepare, type Prepared } from '../core/model.ts'
import { RRandom } from '../core/rng.ts'
import { Estimator, scoreOf } from '../core/solver.ts'

export interface GroupsOptions {
  samples: number
  seed: number
  column: string
  /** Nomes dos dois grupos, como aparecem na tela. */
  a: string
  b: string
  /** Em colunas numéricas divididas ao meio: até este valor é o primeiro grupo. */
  cut?: number
  /** Grupo de cada linha dos dados: 1, 2 ou 0 (fora). Montado na hora de calcular. */
  member?: number[]
}
/** Diferença observada e a faixa que o acaso produziria ao trocar os casos de grupo. */
interface Contrast {
  value: number
  low: number
  high: number
  p: number
}
export interface Groups {
  samples: number
  failed: number
  seed: number
  column: string
  a: { name: string; n: number }
  b: { name: string; n: number }
  constructs: { id: string; single: boolean; c: number; bound: number; p: number; mean: Contrast; variance: Contrast }[]
  paths: { from: string; to: string; a: number; b: number; diff: number; permutation: number; mga: number; welch: number }[]
  r2: { id: string; a: number; b: number }[]
  /** Grupo das linhas dos dados, em sequências [grupo, quantas], para o script R. */
  runs: [number, number][]
}

/** Os casos dos dois grupos, um depois do outro, e quantos são de cada um. */
function split(spec: EngineSpec, data: EngineData, o: GroupsOptions): { data: EngineData; n: [number, number] } {
  const complete = (r: number) => spec.missing === 'mean' || data.every((c) => c[r] !== null)
  const rows = [1, 2].map((g) => o.member!.flatMap((m, r) => (m === g && complete(r) ? [r] : [])))
  if (rows.some((r) => r.length < 3)) throw new ModelError('group', 'grupo pequeno demais')
  return { data: data.map((c) => rows.flat().map((r) => c[r])), n: [rows[0].length, rows[1].length] }
}

/**
 * A invariância é da mensuração: ficam de fora os termos de moderação e, na ordem
 * superior, entram as dimensões, que são quem tem indicadores.
 */
const measurement = (spec: EngineSpec): EngineSpec => {
  if (spec.dimensions) return lowerOrder(spec)
  const terms = new Set(spec.interactions.map((i) => i.id))
  return { ...spec, interactions: [], paths: spec.paths.filter(([a]) => !terms.has(a)) }
}

class Comparison {
  readonly n: [number, number]
  readonly total: number
  readonly model: Prepared
  readonly pairs: [number, number][]
  readonly measured: Prepared
  private est: Estimator
  private inner: Estimator
  /** Indicadores padronizados com os dois grupos juntos, e os escores dessa estimação. */
  private Z: Float64Array
  private scores: Float64Array[]

  constructor(spec: EngineSpec, all: EngineData, o: GroupsOptions) {
    const { data, n } = split(spec, all, o)
    this.n = n
    this.total = n[0] + n[1]
    this.model = prepare(spec, data)
    this.pairs = spec.paths.map(([a, b]) => [this.model.ids.indexOf(a), this.model.ids.indexOf(b)])
    this.measured = prepare(measurement(spec), data)
    this.est = new Estimator(this.model)
    this.inner = new Estimator(this.measured)
    if (!this.inner.run(identity(this.total))) throw new ModelError('singular', 'modelo sem solução')
    this.Z = this.inner.data.Z.slice()
    this.scores = this.project(this.inner.full.weights)
  }

  private project(w: Float64Array): Float64Array[] {
    const { p, full } = this.measured
    return full.items.map((I) => Float64Array.from({ length: this.total }, (_, i) => scoreOf(this.Z, i * p, I, w)))
  }

  /** Coeficientes e R² estimados só com estas linhas; nulo se não houver solução. */
  fit(idx: Int32Array): { paths: number[]; r2: number[] } | null {
    if (!this.est.run(idx)) return null
    const [P, std] = [this.est.paths(), this.est.full.paths()]
    if (!P || !std) return null
    const { c, antecedents } = this.model.full
    return { paths: this.pairs.map(([a, b]) => P[a * c + b]), r2: antecedents.map((x, k) => (x.length ? this.est.full.r2(k, std) : NaN)) }
  }

  /** Correlação entre os compostos feitos com os pesos de cada grupo; diferença de médias e de log-variâncias. */
  invariance(groups: Int32Array[]): number[] | null {
    const composites: Float64Array[][] = []
    for (const g of groups) {
      if (!this.inner.run(g)) return null
      composites.push(this.project(this.inner.full.weights))
    }
    const same = this.scores.map((_, k) => correlation(composites[0][k], composites[1][k]))
    const parts = this.scores.map((s) => groups.map((g) => moments(s, g)))
    return [...same, ...parts.map(([a, b]) => a.mean - b.mean), ...parts.map(([a, b]) => Math.log(a.variance) - Math.log(b.variance))]
  }

  groups(order: Int32Array): Int32Array[] {
    return [order.slice(0, this.n[0]), order.slice(this.n[0])]
  }
}

function correlation(x: Float64Array, y: Float64Array): number {
  const [a, b] = [moments(x), moments(y)]
  let s = 0
  for (let i = 0; i < x.length; i++) s += (x[i] - a.mean) * (y[i] - b.mean)
  return s / (x.length - 1) / Math.sqrt(a.variance * b.variance)
}
function moments(v: Float64Array, idx?: Int32Array): { mean: number; variance: number } {
  const n = idx?.length ?? v.length
  const at = (i: number) => v[idx ? idx[i] : i]
  let mean = 0
  for (let i = 0; i < n; i++) mean += at(i) / n
  let s = 0
  for (let i = 0; i < n; i++) s += (at(i) - mean) ** 2
  return { mean, variance: s / (n - 1) }
}

/** Probabilidade de o primeiro grupo não ter o maior coeficiente (Henseler, Ringle e Sinkovics, 2009). */
function mgaTail(a: number[], b: number[]): number {
  const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length
  const gap = 2 * (mean(a) - mean(b))
  const sorted = Float64Array.from(b).sort()
  let count = 0
  for (const x of a) {
    // Quantos valores de b ficam até x − gap.
    let [lo, hi] = [0, sorted.length]
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (gap - x + sorted[mid] <= 0) lo = mid + 1
      else hi = mid
    }
    count += lo
  }
  return count / (a.length * b.length)
}

/**
 * Comparação de dois grupos: invariância da mensuração em três passos (MICOM) e
 * diferença entre os caminhos, por permutação, por bootstrapping e pelo teste de
 * Welch. Cada linha traz uma permutação e uma subamostra de cada grupo.
 */
export const groups = {
  total: (o: GroupsOptions) => o.samples,
  chunk(spec: EngineSpec, data: EngineData, o: GroupsOptions, from: number, to: number): Float64Array {
    const g = new Comparison(spec, data, o)
    const [k, q] = [g.measured.measured, g.pairs.length]
    const width = 3 * k + 3 * q
    const out = new Float64Array((to - from + 1) * width).fill(NaN)
    const rng = new RRandom(0)
    for (let i = from; i <= to; i++) {
      const at = (i - from) * width
      rng.seed(o.seed + i)
      const mixed = g.groups(rng.permutation(g.total))
      const inv = g.invariance(mixed)
      const [pa, pb] = mixed.map((x) => g.fit(x))
      if (inv && pa && pb) {
        out.set(inv, at)
        out.set(pa.paths.map((v, j) => v - pb.paths[j]), at + 3 * k)
      }
      // Cada grupo é reamostrado por si, com a mesma semente, como em estimate_pls_mga().
      g.n.forEach((n, side) => {
        rng.seed(o.seed + i)
        const idx = rng.withReplacement(n, new Int32Array(n)).map((x) => x + side * g.n[0])
        const f = g.fit(idx)
        if (f) out.set(f.paths, at + 3 * k + (1 + side) * q)
      })
    }
    return out
  },
  finish(spec: EngineSpec, data: EngineData, o: GroupsOptions, rows: Float64Array): Groups {
    const g = new Comparison(spec, data, o)
    const [k, q] = [g.measured.measured, g.pairs.length]
    const width = 3 * k + 3 * q
    const own = g.groups(identity(g.total))
    const [fa, fb, inv] = [g.fit(own[0]), g.fit(own[1]), g.invariance(own)]
    if (!fa || !fb || !inv) throw new ModelError('group', 'grupo sem solução')
    const total = rows.length / width
    const column = (j: number) => Array.from({ length: total }, (_, i) => rows[i * width + j])
    const good = (from: number, n: number) => Array.from({ length: total }, (_, i) => i).filter((i) => rows.subarray(i * width + from, i * width + from + n).every(Number.isFinite))
    const permuted = good(0, 3 * k + q)
    const boots = [1, 2].map((s) => good(3 * k + s * q, q))
    if (Math.min(permuted.length, ...boots.map((b) => b.length)) < 20) throw new ModelError('group', 'poucas subamostras com solução')
    const pick = (j: number, keep: number[]) => { const c = column(j); return keep.map((i) => c[i]) }
    const contrast = (value: number, j: number): Contrast => {
      const v = Float64Array.from(pick(j, permuted)).sort()
      return { value, low: quantile(v, 0.025), high: quantile(v, 0.975), p: v.filter((x) => Math.abs(x) > Math.abs(value)).length / v.length }
    }
    const { ids, full } = g.measured
    return {
      samples: Math.min(permuted.length, ...boots.map((b) => b.length)), failed: total - Math.min(permuted.length, ...boots.map((b) => b.length)), seed: o.seed,
      column: o.column, a: { name: o.a, n: g.n[0] }, b: { name: o.b, n: g.n[1] },
      constructs: ids.slice(0, k).map((id, i) => {
        const c = Float64Array.from(pick(i, permuted)).sort()
        return { id, single: full.items[i].length === 1, c: inv[i], bound: quantile(c, 0.05), p: c.filter((x) => x <= inv[i]).length / c.length, mean: contrast(inv[k + i], k + i), variance: contrast(inv[2 * k + i], 2 * k + i) }
      }),
      paths: g.pairs.map(([from, to], i) => {
        const diff = fa.paths[i] - fb.paths[i]
        const [a, b] = boots.map((keep, s) => pick(3 * k + (1 + s) * q + i, keep))
        const tail = mgaTail(a, b)
        const [va, vb] = [a, b].map((v, s) => moments(Float64Array.from(v)).variance * ((g.n[s] - 1) / g.n[s]))
        const df = Math.round((va + vb) ** 2 / [a, b].reduce((s, v, j) => s + ((g.n[j] - 1) / g.n[j] ** 2) * moments(Float64Array.from(v)).variance ** 2, 0) - 2)
        return {
          from: g.model.ids[from], to: g.model.ids[to], a: fa.paths[i], b: fb.paths[i], diff,
          permutation: contrast(diff, 3 * k + i).p, mga: 2 * Math.min(tail, 1 - tail), welch: studentTwoTailed(diff / Math.sqrt(va + vb), df),
        }
      }),
      runs: o.member!.reduce<[number, number][]>((r, m) => { const last = r.at(-1); if (last?.[0] === m) last[1]++; else r.push([m, 1]); return r }, []),
      r2: g.model.ids.flatMap((id, i) => (Number.isFinite(fa.r2[i]) ? [{ id, a: fa.r2[i], b: fb.r2[i] }] : [])),
    }
  },
}
