import { solve } from './linalg.ts'
import type { Structure } from './model.ts'

export type Method = 'sum' | 'pca' | 'gsca'

/** Autovetor do maior autovalor de um bloco, com soma positiva. */
function component(S: Float64Array, p: number, I: Int32Array): Float64Array {
  const m = I.length
  let v = new Float64Array(m).fill(1)
  // A partida com iguais já fica perto da primeira componente; o ruído evita um vetor ortogonal a ela.
  for (let a = 0; a < m; a++) v[a] += a * 1e-3
  for (let step = 0; step < 5000; step++) {
    const x = new Float64Array(m)
    for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) x[a] += S[I[a] * p + I[b]] * v[b]
    const size = Math.hypot(...x)
    let gap = 0
    for (let a = 0; a < m; a++) gap = Math.max(gap, Math.abs((x[a] /= size) - v[a]))
    v = x
    if (gap < 1e-13) break
  }
  return v.reduce((s, x) => s + x, 0) < 0 ? v.map((x) => -x) : v
}

/** Deixa o escore de cada constructo com variância 1. */
function scale(S: Float64Array, { p, items }: Structure, w: Float64Array): boolean {
  for (const I of items) {
    let q = 0
    for (const a of I) for (const b of I) q += w[a] * S[a * p + b] * w[b]
    if (!(q > 0)) return false
    for (const a of I) w[a] /= Math.sqrt(q)
  }
  return true
}

/** GSCA (Hwang e Takane, 2004) por mínimos quadrados alternados, sobre a matriz de correlações. */
function gsca(S: Float64Array, s: Structure, w: Float64Array): { iterations: number; converged: boolean } | null {
  const { p, c, items, antecedents, modeB, maxIterations, tolerance, own } = s
  for (let it = 1; it <= maxIterations; it++) {
    const old = Float64Array.from(w)
    const SW = new Float64Array(p * c)
    for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) SW[i * c + own[j]] += S[i * p + j] * w[j]
    const C = new Float64Array(c * c)
    for (let i = 0; i < p; i++) for (let k = 0; k < c; k++) C[own[i] * c + k] += w[i] * SW[i * c + k]
    // A liga cada constructo ao que ele explica: seus indicadores, se reflexivo, e os destinos.
    const A = new Float64Array(c * (p + c))
    for (let i = 0; i < p; i++) if (!modeB[own[i]]) A[own[i] * (p + c) + i] = SW[i * c + own[i]]
    for (let k = 0; k < c; k++) {
      const x = antecedents[k]
      if (!x.length) continue
      const b = solve(Float64Array.from({ length: x.length ** 2 }, (_, q) => C[x[Math.floor(q / x.length)] * c + x[q % x.length]]), Float64Array.from(x, (a) => C[a * c + k]), x.length)
      if (!b) return null
      x.forEach((a, q) => (A[a * (p + c) + p + k] = b[q]))
    }
    for (let j = 0; j < c; j++) {
      const beta = Float64Array.from({ length: p + c }, (_, t) => (t === p + j ? 1 : 0) - A[j * (p + c) + t])
      const bb = beta.reduce((x, v) => x + v * v, 0)
      const row = new Float64Array(p)
      for (let g = 0; g < c; g++) if (g !== j) {
        let u = 0
        for (let t = 0; t < p + c; t++) u += beta[t] * A[g * (p + c) + t]
        for (const i of items[g]) row[i] += u * w[i]
      }
      for (let i = 0; i < p; i++) row[i] -= beta[i]
      for (let g = 0; g < c; g++) if (g !== j) for (const i of items[g]) row[i] -= beta[p + g] * old[i]
      const I = items[j]
      const b = Float64Array.from(I, (a) => { let v = 0; for (let i = 0; i < p; i++) v += row[i] * S[i * p + a]; return v })
      const x = solve(Float64Array.from({ length: I.length ** 2 }, (_, q) => bb * S[I[Math.floor(q / I.length)] * p + I[q % I.length]]), b, I.length)
      if (!x) return null
      I.forEach((a, q) => (w[a] = x[q]))
      if (!scale(S, s, w)) return null
    }
    if (w.every((v, i) => Math.abs(v - old[i]) < tolerance)) return { iterations: it, converged: true }
  }
  return { iterations: maxIterations, converged: false }
}

/** Pesos que não vêm do algoritmo PLS. Devolve nulo se não houver solução. */
export function otherWeights(method: Method, S: Float64Array, s: Structure, w: Float64Array): { iterations: number; converged: boolean } | null {
  w.fill(1)
  if (method === 'pca') for (const I of s.items) component(S, s.p, I).forEach((v, q) => (w[I[q]] = v))
  if (!scale(S, s, w)) return null
  return method === 'gsca' ? gsca(S, s, w) : { iterations: 0, converged: true }
}
