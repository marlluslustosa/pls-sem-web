import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { quantile } from '../core/bootstrap.ts'
import { estimateOriginal, identity } from '../core/estimate.ts'
import { eigenSymmetric, impliedConstructs, impliedIndicators, modelFit } from '../core/fit.ts'
import { prepare, type Prepared } from '../core/model.ts'
import { RRandom } from '../core/rng.ts'
import { Estimator, type Solver } from '../core/solver.ts'

export interface ExactFitOptions {
  samples: number
  seed: number
}
interface Limit {
  value: number | null
  hi95: number
  hi99: number
}
type Limits = Record<'srmr' | 'dUls' | 'dG', Limit>
export interface ExactFit {
  samples: number
  failed: number
  seed: number
  saturated: Limits
  estimated: Limits
}
const MEASURES = ['srmr', 'dUls', 'dG'] as const

/** Os termos de moderação não têm indicadores próprios e ficam de fora. */
const linear = (spec: EngineSpec): EngineSpec => {
  const terms = new Set(spec.interactions.map((i) => i.id))
  return { ...spec, interactions: [], paths: spec.paths.filter(([a]) => !terms.has(a)) }
}

function measure(s: Solver, S: Float64Array, n: number): number[] | null {
  const paths = s.paths()
  if (!paths) return null
  const loadings = Float64Array.from({ length: s.s.p }, (_, i) => s.loading(i))
  const f = modelFit({ s: s.s, S, n, weights: s.weights, loadings, R: s.C, paths, r2: [] })
  return [...MEASURES.map((k) => f.saturated[k] ?? NaN), ...MEASURES.map((k) => f.estimated[k] ?? NaN)]
}

/** A^power de uma matriz simétrica positiva definida. */
export function power(A: Float64Array, n: number, e: number): Float64Array {
  const { values, V } = eigenSymmetric(A, n, true)
  const out = new Float64Array(n * n)
  for (let k = 0; k < n; k++) {
    const l = Math.max(values[k], 1e-12) ** e
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) out[i * n + j] += V![i * n + k] * l * V![j * n + k]
  }
  return out
}
export function times(A: Float64Array, B: Float64Array, rows: number, n: number): Float64Array {
  const out = new Float64Array(rows * n)
  for (let i = 0; i < rows; i++)
    for (let k = 0; k < n; k++) {
      const a = A[i * n + k]
      for (let j = 0; j < n; j++) out[i * n + j] += a * B[k * n + j]
    }
  return out
}

/** Dados transformados para que o modelo seja exatamente verdadeiro neles. */
function underTheModel(m: Prepared, estimated: boolean): Float64Array {
  const est = estimateOriginal(m)
  const s = est.full
  const loadings = Float64Array.from({ length: m.p }, (_, i) => s.loading(i))
  const C = estimated ? impliedConstructs(s.s, s.C, s.paths()!) : s.C
  const Sigma = impliedIndicators(s.s, est.data.S, loadings, C)
  return times(est.data.Z, times(power(est.data.S, m.p, -0.5), power(Sigma, m.p, 0.5), m.p, m.p), m.n, m.p)
}

/**
 * Teste de ajuste exato por bootstrapping (Beran e Srivastava, 1985; Dijkstra e
 * Henseler, 2015). Mostra que desajuste o acaso produziria se o modelo fosse certo.
 */
export const exactFit = {
  total: (o: ExactFitOptions) => o.samples,
  chunk(spec: EngineSpec, data: EngineData, o: ExactFitOptions, from: number, to: number): Float64Array {
    const m = prepare(linear(spec), data)
    const X = [underTheModel(m, false), underTheModel(m, true)]
    const est = new Estimator(m)
    const idx = new Int32Array(m.n)
    const rng = new RRandom(0)
    const out = new Float64Array((to - from + 1) * 6).fill(NaN)
    for (let i = from; i <= to; i++) {
      rng.seed(o.seed + i)
      rng.withReplacement(m.n, idx)
      X.forEach((x, k) => {
        const v = est.run(idx, x, null) ? measure(est.full, est.data.S, m.n) : null
        if (v) out.set(v.slice(k * 3, k * 3 + 3), (i - from) * 6 + k * 3)
      })
    }
    return out
  },
  finish(spec: EngineSpec, data: EngineData, o: ExactFitOptions, rows: Float64Array): ExactFit {
    const m = prepare(linear(spec), data)
    const est = estimateOriginal(m)
    const observed = measure(est.full, est.data.S, m.n)!
    const total = rows.length / 6
    const good = Array.from(identity(total)).filter((i) => rows.subarray(i * 6, i * 6 + 6).every(Number.isFinite))
    if (good.length < 20) throw new Error('subamostras com solução insuficientes para o teste')
    const limits = (k: number) =>
      Object.fromEntries(MEASURES.map((name, j) => {
        const v = Float64Array.from(good, (i) => rows[i * 6 + k * 3 + j]).sort()
        const value = observed[k * 3 + j]
        return [name, { value: Number.isFinite(value) ? value : null, hi95: quantile(v, 0.95), hi99: quantile(v, 0.99) }]
      })) as Limits
    return { samples: good.length, failed: total - good.length, seed: o.seed, saturated: limits(0), estimated: limits(1) }
  },
}
