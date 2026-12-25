import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { solve } from '../core/linalg.ts'
import { RRandom } from '../core/rng.ts'
import { innerModel, profiles, runsOf, usedRows, type Descriptor, type Profile } from './scores.ts'

export interface FimixOptions {
  /** Partidas para cada número de segmentos. */
  samples: number
  seed: number
  /** Colunas que podem explicar os segmentos. Montadas na hora de calcular. */
  columns?: Descriptor[]
}
export const MAX_SEGMENTS = 5
export interface Fimix {
  samples: number
  failed: number
  seed: number
  n: number
  fits: { k: number; lnL: number; parameters: number; aic3: number; aic4: number; bic: number; caic: number; mdl5: number; entropy: number | null }[]
  /** Número de segmentos sugerido e se os critérios concordam nele. */
  chosen: number
  agree: boolean
  /** Solução com o número sugerido ou, se ele for 1, com dois segmentos. */
  segments: { share: number; n: number; r2: number[]; paths: number[] }[]
  paths: [string, string][]
  targets: string[]
  profiles: Profile[]
  runs: [number, number][]
  /** Segmento pequeno demais para tantas setas. */
  minimum: number
  plain?: boolean
}
const STOP = 1e-6
const ITERATIONS = 5000
/** Resíduo abaixo de 1% da variância do constructo: o segmento só decorou os seus casos. */
const MIN_VARIANCE = 0.01

function setup(spec: EngineSpec, data: EngineData) {
  const { n, equations, score } = innerModel(spec, data)
  const eqs = equations.map((e) => ({ ...e, y: score.get(e.to)!, X: e.from.map((id) => score.get(id)!), d: e.from.length + 1 }))
  // Coeficientes (com intercepto) e variância de cada equação.
  const per = eqs.reduce((s, e) => s + e.d + 1, 0)
  return { n, eqs, per, most: Math.max(...eqs.map((e) => e.from.length)), width: 1 + MAX_SEGMENTS * (per + 1) }
}
type Setup = ReturnType<typeof setup>

/** Passo M: tamanhos, regressões ponderadas e variâncias. Falso se algo não tiver solução. */
function maximize({ n, eqs, per }: Setup, k: number, P: Float64Array, share: Float64Array, theta: Float64Array): boolean {
  for (let g = 0; g < k; g++) {
    let total = 0
    for (let i = 0; i < n; i++) total += P[i * k + g]
    if (total < 1) return false
    share[g] = total / n
    let at = g * per
    for (const { y, X, d } of eqs) {
      const A = new Float64Array(d * d)
      const b = new Float64Array(d)
      const line = new Float64Array(d)
      line[0] = 1
      for (let i = 0; i < n; i++) {
        const w = P[i * k + g]
        for (let j = 1; j < d; j++) line[j] = X[j - 1][i]
        for (let p = 0; p < d; p++) {
          b[p] += w * line[p] * y[i]
          for (let q = p; q < d; q++) A[p * d + q] += w * line[p] * line[q]
        }
      }
      for (let p = 0; p < d; p++) for (let q = 0; q < p; q++) A[p * d + q] = A[q * d + p]
      const beta = solve(A, b, d)
      if (!beta) return false
      let rss = 0
      for (let i = 0; i < n; i++) {
        let e = y[i] - beta[0]
        for (let j = 1; j < d; j++) e -= beta[j] * X[j - 1][i]
        rss += P[i * k + g] * e * e
      }
      theta.set(beta, at)
      theta[at + d] = Math.max(rss / total, Number.EPSILON * 100)
      at += d + 1
    }
  }
  return true
}
/** Passo E: chance de cada caso pertencer a cada segmento. Devolve a verossimilhança. */
function expect({ n, eqs, per }: Setup, k: number, share: Float64Array, theta: Float64Array, P: Float64Array): number {
  let lnL = 0
  const log = new Float64Array(k)
  for (let i = 0; i < n; i++) {
    let top = -Infinity
    for (let g = 0; g < k; g++) {
      let v = Math.log(share[g])
      let at = g * per
      for (const { y, X, d } of eqs) {
        let e = y[i] - theta[at]
        for (let j = 1; j < d; j++) e -= theta[at + j] * X[j - 1][i]
        const s2 = theta[at + d]
        v -= 0.5 * (Math.log(2 * Math.PI * s2) + (e * e) / s2)
        at += d + 1
      }
      log[g] = v
      if (v > top) top = v
    }
    let sum = 0
    for (let g = 0; g < k; g++) sum += Math.exp(log[g] - top)
    const all = top + Math.log(sum)
    lnL += all
    let kept = 0
    for (let g = 0; g < k; g++) kept += P[i * k + g] = Math.max(Math.exp(log[g] - all), Number.EPSILON)
    for (let g = 0; g < k; g++) P[i * k + g] /= kept
  }
  return lnL
}
/** Uma partida do algoritmo EM, a partir de um sorteio. Nulo se não convergir; `odd` marca a solução degenerada. */
export function em(s: Setup, k: number, seed: number): { lnL: number; share: Float64Array; theta: Float64Array; odd: boolean } | null {
  const rng = new RRandom(seed)
  const P = new Float64Array(s.n * k)
  for (let g = 0; g < k; g++) for (let i = 0; i < s.n; i++) P[i * k + g] = rng.exponential()
  for (let i = 0; i < s.n; i++) {
    let sum = 0
    for (let g = 0; g < k; g++) sum += P[i * k + g]
    for (let g = 0; g < k; g++) P[i * k + g] /= sum
  }
  const share = new Float64Array(k)
  const theta = new Float64Array(k * s.per)
  let last = -Infinity
  for (let it = 0; it < ITERATIONS; it++) {
    if (!maximize(s, k, P, share, theta)) return null
    const lnL = expect(s, k, share, theta, P)
    if (Math.abs(lnL - last) < STOP) return { lnL, share, theta, odd: degenerate(s, k, share, theta) }
    last = lnL
  }
  return null
}
/** Um segmento que passa exatamente por poucos pontos tem variância quase nula e verossimilhança sem limite. */
function degenerate({ n, eqs, per, most }: Setup, k: number, share: Float64Array, theta: Float64Array): boolean {
  for (let g = 0; g < k; g++) {
    if (share[g] * n < most + 2) return true
    let at = g * per
    for (const { d } of eqs) {
      if (theta[at + d] < MIN_VARIANCE) return true
      at += d + 1
    }
  }
  return false
}

/** Os que Sarstedt et al. (2011) recomendam ler juntos: se AIC3 e CAIC concordam, vale o número deles. */
export function choose(fits: Fimix['fits']): { chosen: number; agree: boolean } {
  const best = (key: 'aic3' | 'caic' | 'bic') => fits.reduce((a, b) => (b[key] < a[key] ? b : a)).k
  const [a, c] = [best('aic3'), best('caic')]
  return a === c ? { chosen: a, agree: true } : { chosen: best('bic'), agree: false }
}

/**
 * Mistura finita em PLS (Hahn et al., 2002): procura grupos de casos em que os
 * caminhos são diferentes, sem saber de antemão quem pertence a cada um.
 */
export const fimix = {
  total: (o: FimixOptions) => o.samples * (MAX_SEGMENTS - 1),
  chunk(spec: EngineSpec, data: EngineData, o: FimixOptions, from: number, to: number): Float64Array {
    const s = setup(spec, data)
    const out = new Float64Array((to - from + 1) * s.width).fill(NaN)
    for (let i = from; i <= to; i++) {
      const k = 2 + ((i - 1) % (MAX_SEGMENTS - 1))
      const r = em(s, k, o.seed + Math.ceil(i / (MAX_SEGMENTS - 1)))
      if (r && !r.odd) {
        const at = (i - from) * s.width
        out[at] = r.lnL
        out.set(r.share, at + 1)
        out.set(r.theta, at + 1 + MAX_SEGMENTS)
      }
    }
    return out
  },
  finish(spec: EngineSpec, data: EngineData, o: FimixOptions, rows: Float64Array): Fimix {
    const s = setup(spec, data)
    const total = rows.length / s.width
    const solutions = new Map<number, { lnL: number; share: Float64Array; theta: Float64Array; P: Float64Array }>()
    const one = { lnL: 0, share: new Float64Array(1), theta: new Float64Array(s.per), P: new Float64Array(s.n).fill(1) }
    if (!maximize(s, 1, one.P, one.share, one.theta)) throw new Error('modelo sem solução')
    one.lnL = expect(s, 1, one.share, one.theta, one.P)
    solutions.set(1, one)
    let failed = 0
    for (let i = 0; i < total; i++) {
      const k = 2 + (i % (MAX_SEGMENTS - 1))
      const row = rows.subarray(i * s.width, (i + 1) * s.width)
      if (Number.isNaN(row[0])) { failed++; continue }
      if (row[0] > (solutions.get(k)?.lnL ?? -Infinity)) solutions.set(k, { lnL: row[0], share: row.slice(1, 1 + k), theta: row.slice(1 + MAX_SEGMENTS, 1 + MAX_SEGMENTS + k * s.per), P: new Float64Array(s.n * k) })
    }
    const fits = [...solutions].sort(([a], [b]) => a - b).map(([k, r]) => {
      if (k > 1) expect(s, k, r.share, r.theta, r.P)
      const q = k * s.per + k - 1
      const c = (penalty: number) => -2 * r.lnL + penalty * q
      const log = Math.log(s.n)
      return {
        k, lnL: r.lnL, parameters: q, aic3: c(3), aic4: c(4), bic: c(log), caic: c(log + 1), mdl5: c(5 * log),
        entropy: k === 1 ? null : 1 + r.P.reduce((a, p) => a + p * Math.log(Math.max(p, Number.EPSILON)), 0) / (s.n * Math.log(k)),
      }
    })
    const { chosen, agree } = choose(fits)
    const k = solutions.has(chosen) && chosen > 1 ? chosen : solutions.has(2) ? 2 : 1
    const sol = solutions.get(k)!
    const raw = Array.from({ length: s.n }, (_, i) => {
      let g = 0
      for (let j = 1; j < k; j++) if (sol.P[i * k + j] > sol.P[i * k + g]) g = j
      return g
    })
    // O maior segmento é sempre o primeiro.
    const order = Array.from({ length: k }, (_, g) => g).sort((a, b) => sol.share[b] - sol.share[a])
    const segment = raw.map((g) => order.indexOf(g))
    const used = usedRows(spec, data)
    return {
      samples: o.samples, failed, seed: o.seed, n: s.n, fits, chosen, agree,
      segments: order.map((g, pos) => {
        const paths: number[] = []
        const r2: number[] = []
        let at = g * s.per
        const w = Float64Array.from({ length: s.n }, (_, i) => sol.P[i * k + g])
        const size = w.reduce((a, b) => a + b, 0)
        for (const { y, d } of s.eqs) {
          for (let j = 1; j < d; j++) paths.push(sol.theta[at + j])
          const mean = y.reduce((a, v, i) => a + w[i] * v, 0) / size
          r2.push(1 - sol.theta[at + d] / (y.reduce((a, v, i) => a + w[i] * (v - mean) ** 2, 0) / size))
          at += d + 1
        }
        return { share: sol.share[g], n: segment.filter((x) => x === pos).length, r2, paths }
      }),
      paths: s.eqs.flatMap((e) => e.from.map((a): [string, string] => [a, e.to])), targets: s.eqs.map((e) => e.to),
      profiles: k > 1 ? profiles(o.columns ?? [], used, segment, k) : [], runs: runsOf(used, segment, data[0].length), minimum: 10 * s.most,
      ...(spec.consistent ? { plain: true } : {}),
    }
  },
}
export const fimixSetup = setup
