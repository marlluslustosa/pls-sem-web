import type { Structure } from './model.ts'

/** Medidas de ajuste do modelo; nulas quando a matriz implícita não permite o cálculo. */
export interface FitMeasures {
  srmr: number | null
  dUls: number | null
  dG: number | null
  chi2: number | null
  nfi: number | null
}
export interface ModelFit {
  saturated: FitMeasures
  estimated: FitMeasures
  rmsTheta: number | null
  gof: number | null
}

/** Fator de Cholesky (triangular inferior); nulo se a matriz não for positiva definida. */
export function cholesky(A: Float64Array, n: number): Float64Array | null {
  const L = new Float64Array(n * n)
  for (let i = 0; i < n; i++)
    for (let j = 0; j <= i; j++) {
      let s = A[i * n + j]
      for (let k = 0; k < j; k++) s -= L[i * n + k] * L[j * n + k]
      if (i === j) {
        if (!(s > 1e-12)) return null
        L[i * n + i] = Math.sqrt(s)
      } else L[i * n + j] = s / L[j * n + j]
    }
  return L
}

/** Autovalores (e autovetores em colunas) de uma matriz simétrica, pelo método de Jacobi. */
export function eigenSymmetric(M: Float64Array, n: number, vectors = false): { values: Float64Array; V: Float64Array | null } {
  const A = Float64Array.from(M)
  const V = vectors ? new Float64Array(n * n) : null
  if (V) for (let i = 0; i < n; i++) V[i * n + i] = 1
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0
    let diag = 0
    for (let i = 0; i < n; i++) {
      diag += A[i * n + i] ** 2
      for (let j = 0; j < i; j++) off += A[i * n + j] ** 2
    }
    if (off <= 1e-26 * diag) break
    for (let p = 0; p < n; p++)
      for (let q = p + 1; q < n; q++) {
        const g = A[p * n + q]
        if (g === 0) continue
        const h = (A[q * n + q] - A[p * n + p]) / (2 * g)
        const t = (h >= 0 ? 1 : -1) / (Math.abs(h) + Math.sqrt(h * h + 1))
        const c = 1 / Math.sqrt(t * t + 1)
        const s = t * c
        for (let k = 0; k < n; k++) {
          const [x, y] = [A[k * n + p], A[k * n + q]]
          A[k * n + p] = c * x - s * y
          A[k * n + q] = s * x + c * y
        }
        for (let k = 0; k < n; k++) {
          const [x, y] = [A[p * n + k], A[q * n + k]]
          A[p * n + k] = c * x - s * y
          A[q * n + k] = s * x + c * y
        }
        if (V)
          for (let k = 0; k < n; k++) {
            const [x, y] = [V[k * n + p], V[k * n + q]]
            V[k * n + p] = c * x - s * y
            V[k * n + q] = s * x + c * y
          }
      }
  }
  return { values: Float64Array.from({ length: n }, (_, i) => A[i * n + i]), V }
}

/** Resolve L·x = b para cada coluna de B (n×n), com L triangular inferior. */
function forward(L: Float64Array, B: Float64Array, n: number): Float64Array {
  const X = Float64Array.from(B)
  for (let col = 0; col < n; col++)
    for (let i = 0; i < n; i++) {
      let s = X[i * n + col]
      for (let k = 0; k < i; k++) s -= L[i * n + k] * X[k * n + col]
      X[i * n + col] = s / L[i * n + i]
    }
  return X
}
const transpose = (A: Float64Array, n: number) => Float64Array.from({ length: n * n }, (_, k) => A[(k % n) * n + Math.floor(k / n)])

/**
 * Correlações entre constructos que os caminhos do modelo implicam. A variância do
 * erro de cada endógeno é 1 − R² da amostra, como no cSEM.
 */
export function impliedConstructs(s: Structure, R: Float64Array, paths: Float64Array): Float64Array {
  const { c, antecedents } = s
  const out = new Float64Array(c * c)
  const done: number[] = []
  for (let k = 0; k < c; k++) if (!antecedents[k].length) done.push(k)
  for (const a of done) for (const b of done) out[a * c + b] = a === b ? 1 : R[a * c + b]
  while (done.length < c) {
    const k = antecedents.findIndex((ant, i) => !done.includes(i) && ant.every((a) => done.includes(a)))
    if (k < 0) throw new Error('modelo com ciclo')
    for (const j of done) {
      let v = 0
      for (const a of antecedents[k]) v += paths[a * c + k] * out[a * c + j]
      out[k * c + j] = out[j * c + k] = v
    }
    let own = 1
    for (const a of antecedents[k]) own += paths[a * c + k] * (out[a * c + k] - R[a * c + k])
    out[k * c + k] = own
    done.push(k)
  }
  for (let k = 0; k < c; k++) out[k * c + k] = 1
  return out
}

/**
 * Matriz de correlações dos indicadores que o modelo implica. Em bloco reflexivo,
 * os indicadores se correlacionam só pelo constructo; em bloco formativo, valem as
 * correlações observadas, porque o modelo nada afirma sobre elas.
 */
export function impliedIndicators(s: Structure, S: Float64Array, loadings: ArrayLike<number>, constructs: Float64Array): Float64Array {
  const { p, c, own, modeB } = s
  const out = new Float64Array(p * p)
  for (let i = 0; i < p; i++)
    for (let j = 0; j < p; j++) {
      const [a, b] = [own[i], own[j]]
      out[i * p + j] = i === j ? 1 : a === b && modeB[a] ? S[i * p + j] : loadings[i] * loadings[j] * constructs[a * c + b]
    }
  return out
}

/** Distâncias entre a matriz observada e a implícita. */
export function distances(S: Float64Array, Sigma: Float64Array, p: number, n: number): FitMeasures {
  let sum = 0
  for (let i = 0; i < p; i++) for (let j = 0; j < i; j++) sum += (S[i * p + j] - Sigma[i * p + j]) ** 2
  const finite = (v: number) => (Number.isFinite(v) ? v : null)
  // A diagonal entra na contagem, como em Henseler et al. (2014) e no cSEM.
  const out: FitMeasures = { srmr: finite(Math.sqrt(sum / ((p * (p + 1)) / 2))), dUls: finite(sum), dG: null, chi2: null, nfi: null }
  const Ls = cholesky(S, p)
  if (!Ls) return out
  const logDet = (L: Float64Array) => {
    let v = 0
    for (let i = 0; i < p; i++) v += 2 * Math.log(L[i * p + i])
    return v
  }
  const half = forward(Ls, Sigma, p)
  const { values } = eigenSymmetric(forward(Ls, transpose(half, p), p), p)
  if (values.every((v) => v > 0)) out.dG = 0.5 * values.reduce((m, v) => m + Math.log(v) ** 2, 0)
  const Lm = cholesky(Sigma, p)
  if (!Lm) return out
  // tr(S Σ⁻¹) é a soma dos quadrados de Lm⁻¹ Ls.
  const trace = forward(Lm, Ls, p).reduce((m, v) => m + v * v, 0)
  const f = logDet(Lm) + trace - logDet(Ls) - p
  const f0 = -logDet(Ls)
  out.chi2 = finite((n - 1) * f)
  out.nfi = finite((f0 - f) / f0)
  return out
}

interface FitInput {
  s: Structure
  S: Float64Array
  n: number
  weights: Float64Array
  loadings: Float64Array
  /** Correlações entre constructos, já corrigidas no PLS consistente. */
  R: Float64Array
  paths: Float64Array
  r2: number[]
}

export function modelFit({ s, S, n, weights, loadings, R, paths, r2 }: FitInput): ModelFit {
  const { p, c, own, items, modeB } = s
  const measures = (C: Float64Array) => distances(S, impliedIndicators(s, S, loadings, C), p, n)
  // RMS_theta: correlação que sobra entre os erros dos indicadores.
  const SW = new Float64Array(p * c)
  for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) SW[i * c + own[j]] += S[i * p + j] * weights[j]
  let sum = 0
  let count = 0
  for (let i = 0; i < p; i++)
    for (let j = 0; j < i; j++) {
      const [a, b] = [own[i], own[j]]
      if (a === b && modeB[a]) continue
      const v = S[i * p + j] - SW[i * c + b] * loadings[j] - SW[j * c + a] * loadings[i] + loadings[i] * loadings[j] * R[a * c + b]
      sum += v * v
      count++
    }
  const multi = Array.from({ length: p }, (_, i) => i).filter((i) => items[own[i]].length > 1)
  const mean = (v: number[]) => v.reduce((x, y) => x + y, 0) / v.length
  return {
    saturated: measures(R),
    estimated: measures(impliedConstructs(s, R, paths)),
    rmsTheta: count ? Math.sqrt(sum / count) : null,
    gof: multi.length && r2.length ? Math.sqrt(mean(multi.map((i) => loadings[i] ** 2)) * mean(r2)) : null,
  }
}
