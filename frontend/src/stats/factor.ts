import { chiSquareUpper } from '../core/distributions.ts'
import { eigenSymmetric } from '../core/fit.ts'
import { inverse } from '../core/linalg.ts'
import { ModelError } from '../core/model.ts'
import { RRandom } from '../core/rng.ts'
import { fCritical } from './relate.ts'
import { complete, type Asked, type DataCompute, type DataOptions } from './types.ts'

/** Correlações entre colunas já sem ausentes. */
export function correlations(X: ArrayLike<number>[]): { R: Float64Array; sd: number[] } {
  const [p, n] = [X.length, X[0].length]
  const Z = X.map((x) => { let m = 0; for (let i = 0; i < n; i++) m += x[i] / n; let s = 0; for (let i = 0; i < n; i++) s += (x[i] - m) ** 2; return { s: Math.sqrt(s), z: Float64Array.from({ length: n }, (_, i) => (x[i] - m) / Math.sqrt(s)) } })
  const R = new Float64Array(p * p)
  for (let i = 0; i < p; i++) { R[i * p + i] = 1; for (let j = 0; j < i; j++) { let s = 0; for (let k = 0; k < n; k++) s += Z[i].z[k] * Z[j].z[k]; R[i * p + j] = R[j * p + i] = s } }
  return { R, sd: Z.map((z) => z.s / Math.sqrt(n - 1)) }
}
/** Autovalores em ordem decrescente, com os vetores em colunas. */
export function eigenSorted(M: Float64Array, p: number): { values: number[]; vectors: number[][] } {
  const { values, V } = eigenSymmetric(M, p, true)
  const order = Array.from(values.keys()).sort((a, b) => values[b] - values[a])
  return { values: order.map((i) => values[i]), vectors: order.map((i) => Array.from({ length: p }, (_, r) => V![r * p + i])) }
}
/** Repete `step` até parar de mudar, com saltos que aceleram a chegada (SQUAREM). */
function settle(x: Float64Array, step: (x: Float64Array) => Float64Array, tolerance = 1e-12, limit = 4000): Float64Array | null {
  for (let i = 0; i < limit; i++) {
    const a = step(x)
    const b = step(a)
    let [rr, vv, most] = [0, 0, 0]
    for (let k = 0; k < x.length; k++) { const r = a[k] - x[k]; const v = b[k] - a[k] - r; rr += r * r; vv += v * v; most = Math.max(most, Math.abs(b[k] - a[k])) }
    if (most < tolerance) return b
    const alpha = vv > 0 ? -Math.max(1, Math.min(32, Math.sqrt(rr / vv))) : -1
    const jump = x.map((v, k) => { const r = a[k] - v; return v - 2 * alpha * r + alpha * alpha * (b[k] - a[k] - r) })
    x = alpha === -1 || jump.some((v) => !(v > 0.0001 && v < 0.9999)) ? b : step(jump)
  }
  return null
}
/** Cargas de um fator por máxima verossimilhança, na escala padronizada. */
export function oneFactor(R: Float64Array, p: number): number[] | null {
  const first = eigenSorted(R, p)
  const sign = Math.sign(first.vectors[0].reduce((s, v) => s + v, 0)) || 1
  // Guarda as comunalidades; o sinal das cargas vem do passo.
  let l = first.vectors[0].map((v) => sign * v * Math.sqrt(first.values[0]) * 0.9)
  const step = (h: Float64Array) => {
    // Um passo de EM: cargas atuais com o tamanho pedido.
    const lam = l.map((v, i) => (Math.sign(v) || 1) * Math.sqrt(h[i]))
    const psi = Array.from(h, (v) => 1 - v)
    const g = 1 / (1 + lam.reduce((s, v, i) => s + (v * v) / psi[i], 0))
    const b = lam.map((v, i) => (g * v) / psi[i])
    const Rb = Array.from({ length: p }, (_, i) => b.reduce((s, v, j) => s + R[i * p + j] * v, 0))
    const e = g + b.reduce((s, v, i) => s + v * Rb[i], 0)
    l = Rb.map((v) => v / e)
    return Float64Array.from(l, (v) => Math.min(0.9999, Math.max(0.00001, v * v)))
  }
  return settle(Float64Array.from(l, (v) => Math.min(0.95, Math.max(0.01, v * v))), step, 1e-13, 20000) ? l : null
}
/** Resíduos mínimos (minres): cargas sem rotação de `k` fatores. */
export function minres(R: Float64Array, p: number, k: number): number[][] | null {
  let L: number[][] = []
  const step = (h: Float64Array) => {
    const M = Float64Array.from(R)
    for (let i = 0; i < p; i++) M[i * p + i] = h[i]
    const e = eigenSorted(M, p)
    L = Array.from({ length: p }, (_, i) => Array.from({ length: k }, (_v, f) => e.vectors[f][i] * Math.sqrt(Math.max(0, e.values[f]))))
    return Float64Array.from(L, (x) => Math.min(0.995, Math.max(0.005, x.reduce((s, v) => s + v * v, 0))))
  }
  const inv = inverse(R, p)
  if (!inv) return null
  return settle(Float64Array.from({ length: p }, (_, i) => Math.min(0.99, Math.max(0.01, 1 - 1 / inv[i * p + i]))), step, 1e-11, 3000) ? L : null
}
const times = (A: number[][], B: number[][]) => A.map((a) => B[0].map((_, j) => a.reduce((s, v, i) => s + v * B[i][j], 0)))
const flip = (A: number[][]) => A[0].map((_, j) => A.map((a) => a[j]))
const invert = (A: number[][]) => { const n = A.length; const x = inverse(Float64Array.from(A.flat()), n); return x ? A.map((_, i) => Array.from(x.subarray(i * n, i * n + n))) : null }
/** Varimax com a normalização de Kaiser, por rotações de pares. */
export function varimax(L: number[][]): number[][] {
  const [p, k] = [L.length, L[0].length]
  const h = L.map((x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0)) || 1)
  const A = L.map((x, i) => x.map((v) => v / h[i]))
  for (let sweep = 0; sweep < 500; sweep++) {
    let most = 0
    for (let a = 0; a < k; a++) for (let b = a + 1; b < k; b++) {
      let [U, V, C, D] = [0, 0, 0, 0]
      for (const x of A) { const u = x[a] ** 2 - x[b] ** 2; const v = 2 * x[a] * x[b]; U += u; V += v; C += u * u - v * v; D += 2 * u * v }
      const angle = Math.atan2(D - (2 * U * V) / p, C - (U * U - V * V) / p) / 4
      most = Math.max(most, Math.abs(angle))
      const [c, s] = [Math.cos(angle), Math.sin(angle)]
      for (const x of A) [x[a], x[b]] = [c * x[a] + s * x[b], -s * x[a] + c * x[b]]
    }
    if (most < 1e-10) break
  }
  return A.map((x, i) => x.map((v) => v * h[i]))
}
/** Oblimin direto (gama 0) por projeção do gradiente (Jennrich, 2002). */
export function oblimin(A: number[][]): { L: number[][]; Phi: number[][] } {
  const k = A[0].length
  const eye: number[][] = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_v, j) => (i === j ? 1 : 0)))
  const value = (L: number[][]) => { let f = 0; const G = L.map((x) => { const all = x.reduce((s, v) => s + v * v, 0); return x.map((v) => { f += v * v * (all - v * v) / 4; return v * (all - v * v) }) }); return { f, G } }
  const load = (T: number[][]) => times(A, flip(invert(T)!))
  let T = eye
  let L = load(T)
  let now = value(L)
  let al = 1
  const grad = () => flip(times(times(flip(L), now.G), invert(T)!)).map((x) => x.map((v) => -v))
  let G = grad()
  for (let it = 0; it < 5000; it++) {
    const down = T[0].map((_, j) => T.reduce((s, x, i) => s + x[j] * G[i][j], 0))
    const P = G.map((x, i) => x.map((v, j) => v - T[i][j] * down[j]))
    const s2 = P.flat().reduce((s, v) => s + v * v, 0)
    if (Math.sqrt(s2) < 1e-9) break
    al *= 2
    for (let i = 0; i < 30; i++) {
      const X = T.map((x, r) => x.map((v, j) => v - al * P[r][j]))
      const size = X[0].map((_, j) => Math.sqrt(X.reduce((s, x) => s + x[j] ** 2, 0)))
      const next = X.map((x) => x.map((v, j) => v / size[j]))
      const LL = load(next)
      const f = value(LL)
      if (f.f < now.f - 0.5 * s2 * al || i === 29) { T = next; L = LL; now = f; break }
      al /= 2
    }
    G = grad()
  }
  return { L, Phi: times(flip(T), T) }
}

export interface FactorOptions extends DataOptions {
  /** 0 deixa a análise paralela decidir. */
  factors: number
  rotation: 'oblimin' | 'varimax'
  samples: number
  seed: number
}
export interface Factor {
  items: string[]; n: number; excluded: number
  kmo: number; msa: number[]
  bartlett: { stat: number; df: number; p: number }
  eigen: number[]
  /** Percentil 95 dos autovalores do acaso. */
  random: number[]
  suggested: number
  factors: number
  rotation: FactorOptions['rotation']
  loadings: number[][]
  communality: number[]
  /** Parte da variação total explicada por cada fator. */
  explained: number[]
  phi?: number[][]
  rmsr: number
}
function take(data: Parameters<DataCompute<DataOptions, unknown>['finish']>[1], o: Asked<DataOptions>) {
  const rows = complete(data)
  if (rows.length < o.variables.length + 2) throw new ModelError('tooFewRows', '')
  const X = data.map((c) => Float64Array.from(rows, (r) => c[r]!))
  X.forEach((x, i) => { if (x.every((v) => v === x[0])) throw new ModelError('zeroVariance', o.variables[i].name) })
  return { X, n: rows.length, excluded: data[0].length - rows.length }
}
export const factor = {
  total: (o) => o.samples,
  chunk(_spec, data, o, from, to) {
    const { X } = take(data, o)
    const p = X.length
    const out = new Float64Array((to - from + 1) * p)
    for (let s = from - 1; s < to; s++) {
      const random = new RRandom(o.seed + 7919 * s)
      // Embaralha cada coluna: a distribuição fica, a relação entre elas some.
      const Z = X.map((x) => { const at = random.permutation(x.length); return Float64Array.from(at, (i) => x[i]) })
      out.set(Array.from(eigenSymmetric(correlations(Z).R, p).values).sort((a, b) => b - a), (s - from + 1) * p)
    }
    return out
  },
  finish(_spec, data, o: Asked<FactorOptions>, rows): Factor {
    const p = o.variables.length
    if (p < 3) throw new ModelError('variables', 'faltam variáveis')
    const { X, n, excluded } = take(data, o)
    const { R } = correlations(X)
    const inv = inverse(R, p)
    const eigen = Array.from(eigenSymmetric(R, p).values).sort((a, b) => b - a)
    if (!inv || eigen[p - 1] < 1e-10) throw new ModelError('singular', '')
    const partial = (i: number, j: number) => -inv[i * p + j] / Math.sqrt(inv[i * p + i] * inv[j * p + j])
    const sum = (i: number, f: (j: number) => number) => { let s = 0; for (let j = 0; j < p; j++) if (j !== i) s += f(j) ** 2; return s }
    const [r2, q2] = [Array.from({ length: p }, (_, i) => sum(i, (j) => R[i * p + j])), Array.from({ length: p }, (_, i) => sum(i, (j) => partial(i, j)))]
    const [tr, tq] = [r2.reduce((a, b) => a + b, 0), q2.reduce((a, b) => a + b, 0)]
    const stat = -(n - 1 - (2 * p + 5) / 6) * eigen.reduce((s, v) => s + Math.log(v), 0)
    const random = eigen.map((_, j) => { const v = Array.from({ length: o.samples }, (_q, s) => rows[s * p + j]).sort((a, b) => a - b); const h = (v.length - 1) * 0.95; const f = Math.floor(h); return v[f] + (h - f) * ((v[f + 1] ?? v[f]) - v[f]) })
    let suggested = 0
    while (suggested < p && eigen[suggested] > random[suggested]) suggested++
    const most = Math.max(1, Math.floor((2 * p + 1 - Math.sqrt(8 * p + 1)) / 2))
    const k = Math.min(most, o.factors || Math.max(1, suggested))
    const raw = minres(R, p, k)
    if (!raw) throw new ModelError('singular', '')
    let [L, Phi]: [number[][], number[][] | undefined] = [raw, undefined]
    if (k > 1) { if (o.rotation === 'varimax') L = varimax(raw); else ({ L, Phi } = oblimin(raw)) }
    const M = Phi ? times(L, Phi) : L
    // Ordena pelo que cada fator explica e deixa cada um com a maioria das cargas positivas.
    const load = L[0].map((_, j) => L.reduce((s, x, i) => s + x[j] * M[i][j], 0))
    const order = load.map((_, j) => j).sort((a, b) => load[b] - load[a])
    const sign = order.map((j) => (L.reduce((s, x) => s + x[j], 0) < 0 ? -1 : 1))
    const loadings = L.map((x) => order.map((j, c) => sign[c] * x[j]))
    const phi = Phi && order.map((a, i) => order.map((b, j) => sign[i] * sign[j] * Phi![a][b]))
    let rest = 0
    const fitted = times(M, flip(L))
    for (let i = 0; i < p; i++) for (let j = 0; j < i; j++) rest += (R[i * p + j] - fitted[i][j]) ** 2
    const df = (p * (p - 1)) / 2
    return {
      items: o.variables.map((v) => v.name), n, excluded, kmo: tr / (tr + tq), msa: r2.map((v, i) => v / (v + q2[i])), bartlett: { stat, df, p: chiSquareUpper(stat, df) },
      eigen, random, suggested, factors: k, rotation: o.rotation, loadings, communality: fitted.map((x, i) => x[i]), explained: order.map((j) => load[j] / p), ...(phi ? { phi } : {}), rmsr: Math.sqrt(rest / df),
    }
  },
} satisfies DataCompute<FactorOptions, Factor>

// ------------------------------------------------------------------ confiabilidade de uma escala
export interface Reliability {
  items: string[]; n: number; excluded: number
  alpha: number; low: number; high: number; standardized: number
  /** Ausente com menos de três itens ou sem solução. */
  omega?: number
  each: { name: string; mean: number; sd: number; /** Correlação com a soma dos outros. */ rest: number; dropped?: number; loading?: number }[]
}
export const reliability = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_spec, data, o: Asked<DataOptions>): Reliability {
    const p = o.variables.length
    if (p < 2) throw new ModelError('variables', 'faltam variáveis')
    const { X, n, excluded } = take(data, o)
    const { R, sd } = correlations(X)
    const cov = (i: number, j: number) => R[i * p + j] * sd[i] * sd[j]
    const alphaOf = (own: number[]) => { let [d, all] = [0, 0]; for (const i of own) for (const j of own) { all += cov(i, j); if (i === j) d += cov(i, i) } return (own.length / (own.length - 1)) * (1 - d / all) }
    const every = X.map((_, i) => i)
    const alpha = alphaOf(every)
    let sum = 0
    for (let i = 0; i < p; i++) for (let j = 0; j < i; j++) sum += R[i * p + j]
    const mean = sum / ((p * (p - 1)) / 2)
    // Feldt, Woodruff e Salih (1987).
    const [d1, d2] = [n - 1, (n - 1) * (p - 1)]
    const l = p > 2 ? oneFactor(R, p) : null
    const [top, rest] = l ? [l.reduce((s, v, i) => s + v * sd[i], 0) ** 2, l.reduce((s, v, i) => s + (1 - v * v) * sd[i] ** 2, 0)] : [0, 1]
    return {
      items: o.variables.map((v) => v.name), n, excluded, alpha, low: 1 - (1 - alpha) * fCritical(0.025, d1, d2), high: 1 - (1 - alpha) / fCritical(0.025, d2, d1),
      standardized: (p * mean) / (1 + (p - 1) * mean), ...(l ? { omega: top / (top + rest) } : {}),
      each: every.map((i) => {
        const others = every.filter((j) => j !== i)
        let [c, v] = [0, 0]
        for (const a of others) { c += cov(i, a); for (const b of others) v += cov(a, b) }
        return { name: o.variables[i].name, mean: X[i].reduce((s, q) => s + q, 0) / n, sd: sd[i], rest: c / (sd[i] * Math.sqrt(v)), ...(p > 2 ? { dropped: alphaOf(others) } : {}), ...(l ? { loading: l[i] } : {}) }
      }),
    }
  },
} satisfies DataCompute<DataOptions, Reliability>
