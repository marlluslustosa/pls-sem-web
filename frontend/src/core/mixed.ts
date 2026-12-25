import { eigenSymmetric } from './fit.ts'
import { studentTwoTailed, studentCritical } from './distributions.ts'

/**
 * Regressão com efeitos que variam entre grupos (um só nível de agrupamento), por
 * máxima verossimilhança restrita. A conta é a do lme4: a verossimilhança fica só
 * em função do fator relativo de covariância, `theta`.
 */
export interface Mixed {
  b: number[]; se: number[]
  /** Graus de liberdade de Satterthwaite, como no lmerTest. */
  df: number[]; p: number[]; low: number[]; high: number[]
  V: Float64Array
  sigma: number
  /** Covariância dos efeitos dos grupos, na ordem de Z. */
  G: number[][]
  /** Menos duas vezes o logaritmo da verossimilhança. */
  deviance: number
  /** O melhor ajuste tem alguma variação entre grupos igual a zero. */
  singular: boolean
  /** Desvio de cada grupo em cada coluna de Z. */
  effects: Float64Array[]
}
interface Sums { n: number; p: number; q: number; XX: Float64Array; Xy: Float64Array; yy: number; groups: { A: Float64Array; B: Float64Array; c: Float64Array }[] }

function sums(X: ArrayLike<number>[], y: ArrayLike<number>, Z: ArrayLike<number>[], at: Int32Array, count: number): Sums {
  const [n, p, q] = [y.length, X.length, Z.length]
  const XX = new Float64Array(p * p)
  const Xy = new Float64Array(p)
  let yy = 0
  const groups = Array.from({ length: count }, () => ({ A: new Float64Array(q * q), B: new Float64Array(q * p), c: new Float64Array(q) }))
  for (let r = 0; r < n; r++) {
    const g = groups[at[r]]
    yy += y[r] * y[r]
    for (let i = 0; i < p; i++) { Xy[i] += X[i][r] * y[r]; for (let j = 0; j < p; j++) XX[i * p + j] += X[i][r] * X[j][r] }
    for (let i = 0; i < q; i++) { g.c[i] += Z[i][r] * y[r]; for (let j = 0; j < q; j++) g.A[i * q + j] += Z[i][r] * Z[j][r]; for (let j = 0; j < p; j++) g.B[i * p + j] += Z[i][r] * X[j][r] }
  }
  return { n, p, q, XX, Xy, yy, groups }
}
/** Cholesky no lugar; devolve o log do determinante, ou nulo. */
function chol(A: Float64Array, n: number): number | null {
  let log = 0
  for (let j = 0; j < n; j++) {
    let d = A[j * n + j]
    for (let k = 0; k < j; k++) d -= A[j * n + k] ** 2
    if (!(d > 1e-13 * Math.abs(A[j * n + j]))) return null
    const l = Math.sqrt(d)
    A[j * n + j] = l
    log += 2 * Math.log(l)
    for (let i = j + 1; i < n; i++) { let v = A[i * n + j]; for (let k = 0; k < j; k++) v -= A[i * n + k] * A[j * n + k]; A[i * n + j] = v / l }
  }
  return log
}
/** L⁻¹·B, com B de `m` colunas. */
function forward(L: Float64Array, n: number, B: Float64Array, m: number) {
  for (let i = 0; i < n; i++) for (let c = 0; c < m; c++) { let v = B[i * m + c]; for (let k = 0; k < i; k++) v -= L[i * n + k] * B[k * m + c]; B[i * m + c] = v / L[i * n + i] }
  return B
}
const triangle = (theta: ArrayLike<number>, q: number) => { const T = new Float64Array(q * q); let k = 0; for (let j = 0; j < q; j++) for (let i = j; i < q; i++) T[i * q + j] = theta[k++]; return T }

interface Pieces { log: number; logX: number; rss: number; b: Float64Array; L: Float64Array }
function pieces(s: Sums, theta: ArrayLike<number>): Pieces | null {
  const { p, q } = s
  const T = triangle(theta, q)
  const M = Float64Array.from(s.XX)
  const m = Float64Array.from(s.Xy)
  let [yy, log] = [s.yy, 0]
  for (const g of s.groups) {
    const AT = new Float64Array(q * q)
    for (let i = 0; i < q; i++) for (let k = 0; k < q; k++) if (g.A[i * q + k]) for (let j = 0; j < q; j++) AT[i * q + j] += g.A[i * q + k] * T[k * q + j]
    const I = new Float64Array(q * q)
    for (let i = 0; i < q; i++) { I[i * q + i] = 1; for (let k = 0; k < q; k++) if (T[k * q + i]) for (let j = 0; j < q; j++) I[i * q + j] += T[k * q + i] * AT[k * q + j] }
    const d = chol(I, q)
    if (d === null) return null
    log += d
    const w = p + 1
    const U = new Float64Array(q * w)
    for (let i = 0; i < q; i++) for (let k = 0; k < q; k++) if (T[k * q + i]) { for (let j = 0; j < p; j++) U[i * w + j] += T[k * q + i] * g.B[k * p + j]; U[i * w + p] += T[k * q + i] * g.c[k] }
    forward(I, q, U, w)
    for (let k = 0; k < q; k++) for (let i = 0; i < p; i++) { const u = U[k * w + i]; if (!u) continue; m[i] -= u * U[k * w + p]; for (let j = 0; j < p; j++) M[i * p + j] -= u * U[k * w + j] }
    for (let k = 0; k < q; k++) yy -= U[k * w + p] ** 2
  }
  const logX = chol(M, p)
  if (logX === null) return null
  const z = forward(M, p, m, 1)
  const rss = yy - z.reduce((a, v) => a + v * v, 0)
  const b = Float64Array.from(z)
  for (let i = p - 1; i >= 0; i--) { let v = b[i]; for (let k = i + 1; k < p; k++) v -= M[k * p + i] * b[k]; b[i] = v / M[i * p + i] }
  return { log, logX, rss, b, L: M }
}
const LOG2PI = Math.log(2 * Math.PI)
/** Desvio com o sigma no melhor valor; sem `reml`, a verossimilhança comum. */
function profiled(s: Sums, theta: ArrayLike<number>, reml: boolean): number {
  const f = pieces(s, theta)
  if (!f || !(f.rss > 0)) return Infinity
  const d = reml ? s.n - s.p : s.n
  return f.log + (reml ? f.logX : 0) + d * (1 + LOG2PI + Math.log(f.rss / d))
}
/** Nelder e Mead, com recomeços até o ganho sumir. */
function minimize(f: (x: number[]) => number, start: number[]): number[] {
  const n = start.length
  let best = start
  let value = f(start)
  for (let round = 0; round < 12; round++) {
    const step = round ? 0.1 / round : 0.5
    let S = [best, ...best.map((_, i) => best.map((v, j) => (i === j ? v + step : v)))].map((x) => ({ x, v: f(x) }))
    for (let t = 0; t < 400 * n; t++) {
      S.sort((a, b) => a.v - b.v)
      const [lo, hi] = [S[0], S[n]]
      if (hi.v - lo.v < 1e-13 * Math.abs(lo.v) && S.every((p) => p.x.every((v, i) => Math.abs(v - lo.x[i]) < 1e-8))) break
      const mid = best.map((_, i) => S.slice(0, n).reduce((a, p) => a + p.x[i], 0) / n)
      const go = (k: number) => { const x = mid.map((v, i) => v + k * (v - hi.x[i])); return { x, v: f(x) } }
      const r = go(1)
      if (r.v < lo.v) { const e = go(2); S[n] = e.v < r.v ? e : r } else if (r.v < S[n - 1].v) S[n] = r
      else { const c = go(r.v < hi.v ? 0.5 : -0.5); if (c.v < Math.min(r.v, hi.v)) S[n] = c; else S = S.map((p, i) => { if (!i) return p; const x = p.x.map((v, j) => lo.x[j] + (v - lo.x[j]) / 2); return { x, v: f(x) } }) }
    }
    S.sort((a, b) => a.v - b.v)
    const gain = value - S[0].v
    if (S[0].v <= value) { best = S[0].x; value = S[0].v }
    if (round && gain < 1e-10) break
  }
  return best
}

/**
 * `X` traz a constante; `Z`, as colunas cujos efeitos variam entre grupos, com a
 * constante primeiro; `at`, o grupo de cada linha, de 0 a `count` − 1.
 */
export function mixed(X: ArrayLike<number>[], y: ArrayLike<number>, Z: ArrayLike<number>[], at: Int32Array, count: number, reml = true): Mixed | null {
  const [n, p, q] = [y.length, X.length, Z.length]
  // Colunas de Z na mesma escala, para a busca andar igual em todas as direções.
  const scale = Z.map((z) => Math.sqrt(Array.from(z).reduce((a, v) => a + v * v, 0) / n) || 1)
  const s = sums(X, y, Z.map((z, i) => Float64Array.from(z, (v) => v / scale[i])), at, count)
  const start: number[] = []
  for (let j = 0; j < q; j++) for (let i = j; i < q; i++) start.push(i === j ? 0.6 : 0)
  const theta = minimize((x) => profiled(s, x, reml), start)
  // O sinal de cada coluna do fator é livre: fica o positivo na diagonal.
  for (let j = 0, k = 0; j < q; j++) { const flip = theta[k] < 0 ? -1 : 1; for (let i = j; i < q; i++, k++) theta[k] *= flip }
  const f = pieces(s, theta)
  if (!f || !(f.rss > 0)) return null
  const sigma = Math.sqrt(f.rss / (reml ? n - p : n))
  const T = triangle(theta, q)
  const G = scale.map((a, i) => scale.map((b, j) => { let v = 0; for (let k = 0; k < q; k++) v += T[i * q + k] * T[j * q + k]; return (v * sigma * sigma) / (a * b) }))
  const covariance = (g: Pieces, sd: number) => {
    const I = new Float64Array(p * p)
    for (let i = 0; i < p; i++) I[i * p + i] = 1
    forward(g.L, p, I, p)
    const V = new Float64Array(p * p)
    for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) { let v = 0; for (let k = Math.max(i, j); k < p; k++) v += I[k * p + i] * I[k * p + j]; V[i * p + j] = v * sd * sd }
    return V
  }
  const V = covariance(f, sigma)

  // Satterthwaite: curvatura do desvio e inclinação de cada variância em (theta, sigma).
  // Um efeito sem variação entre grupos fica na borda e não entra na conta.
  const free: number[] = []
  for (let j = 0, k = 0; j < q; j++) { const alive = theta[k] > 1e-4; for (let i = j; i < q; i++, k++) if (alive) free.push(k) }
  const at0 = [...free.map((i) => theta[i]), sigma]
  const m = at0.length
  const full = (x: number[]) => { const t = Float64Array.from(theta); free.forEach((i, k) => (t[i] = x[k])); return t }
  const D = (x: number[]) => { const g = pieces(s, full(x)); const v = x[m - 1] ** 2; return g ? g.log + (reml ? g.logX : 0) + (reml ? n - p : n) * (LOG2PI + Math.log(v)) + g.rss / v : NaN }
  const diagonal = (x: number[]) => { const g = pieces(s, full(x))!; const C = covariance(g, x[m - 1]); return Array.from({ length: p }, (_, i) => C[i * (p + 1)]) }
  const shift = (k: number, h: number, l = -1, g = 0) => at0.map((v, i) => v + (i === k ? h : 0) + (i === l ? g : 0))
  const h = at0.map((v) => 1e-3 * Math.max(Math.abs(v), 0.1))
  const H = new Float64Array(m * m)
  // Diferenças centrais em dois passos, com o erro de segunda ordem cancelado.
  const twice = (e: (c: number) => number) => (4 * e(1) - e(2)) / 3
  for (let a = 0; a < m; a++) for (let b = 0; b <= a; b++) {
    H[a * m + b] = H[b * m + a] = a === b
      ? twice((c) => (D(shift(a, c * h[a])) - 2 * D(at0) + D(shift(a, -c * h[a]))) / (c * h[a]) ** 2)
      : twice((c) => (D(shift(a, c * h[a], b, c * h[b])) - D(shift(a, c * h[a], b, -c * h[b])) - D(shift(a, -c * h[a], b, c * h[b])) + D(shift(a, -c * h[a], b, -c * h[b]))) / (4 * c * c * h[a] * h[b]))
  }
  const slope = at0.map((_, a) => { const g = [1, 2].map((c) => { const [u, d] = [diagonal(shift(a, c * h[a])), diagonal(shift(a, -c * h[a]))]; return u.map((v, i) => (v - d[i]) / (2 * c * h[a])) }); return g[0].map((v, i) => (4 * v - g[1][i]) / 3) })
  const { values, V: E } = eigenSymmetric(H, m, true)
  const df = Array.from({ length: p }, (_, i) => {
    let v = 0
    for (let k = 0; k < m; k++) if (values[k] > 1e-8) { let d = 0; for (let a = 0; a < m; a++) d += slope[a][i] * E![a * m + k]; v += (2 * d * d) / values[k] }
    return v > 0 ? Math.min(1e6, (2 * V[i * (p + 1)] ** 2) / v) : n - p
  })
  const b = Array.from(f.b)
  const se = b.map((_, i) => Math.sqrt(V[i * (p + 1)]))
  const effects = s.groups.map((g) => {
    // b̂ = ΛΛ'Z'(V⁻¹)(y − Xβ), pela mesma fatoração.
    const r = Float64Array.from(g.c, (v, i) => { let t = v; for (let j = 0; j < p; j++) t -= g.B[i * p + j] * b[j]; return t })
    const I = new Float64Array(q * q)
    for (let i = 0; i < q; i++) for (let j = 0; j < q; j++) { let v = i === j ? 1 : 0; for (let k = 0; k < q; k++) for (let l = 0; l < q; l++) v += T[k * q + i] * g.A[k * q + l] * T[l * q + j]; I[i * q + j] = v }
    chol(I, q)
    const u = new Float64Array(q)
    for (let i = 0; i < q; i++) for (let k = 0; k < q; k++) u[i] += T[k * q + i] * r[k]
    forward(I, q, u, 1)
    for (let i = q - 1; i >= 0; i--) { let v = u[i]; for (let k = i + 1; k < q; k++) v -= I[k * q + i] * u[k]; u[i] = v / I[i * q + i] }
    return Float64Array.from({ length: q }, (_, i) => { let v = 0; for (let k = 0; k <= i; k++) v += T[i * q + k] * u[k]; return v / scale[i] })
  })
  const crit = df.map((d) => studentCritical(0.05, d))
  return {
    b, se, df, V, sigma, G, deviance: profiled(s, theta, reml), effects, singular: Array.from({ length: q }, (_, j) => T[j * q + j]).some((v) => v < 1e-4),
    p: b.map((v, i) => studentTwoTailed(v / se[i], df[i])), low: b.map((v, i) => v - crit[i] * se[i]), high: b.map((v, i) => v + crit[i] * se[i]),
  }
}
