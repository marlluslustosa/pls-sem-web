import { choleskyInverse } from './covariance.ts'

/** Casos que têm as mesmas colunas preenchidas. */
export interface Pattern {
  seen: number[]
  rows: number[]
}
export function patternsOf(data: readonly (readonly (number | null)[])[]): Pattern[] {
  const all = new Map<string, Pattern>()
  for (let r = 0; r < (data[0]?.length ?? 0); r++) {
    const seen = data.flatMap((c, i) => (c[r] === null ? [] : [i]))
    const key = seen.join()
    if (!all.has(key)) all.set(key, { seen, rows: [] })
    all.get(key)!.rows.push(r)
  }
  return [...all.values()].sort((a, b) => b.rows.length - a.rows.length)
}
export interface Moments {
  mean: Float64Array
  /** Covariância de máxima verossimilhança (divisor n), por linhas. */
  S: Float64Array
  converged: boolean
}
/** Coeficientes das colunas ausentes sobre as preenchidas, e a covariância que sobra. */
function regress(S: Float64Array, p: number, seen: number[], gone: number[]) {
  const q = seen.length
  const inv = choleskyInverse(Float64Array.from({ length: q * q }, (_, i) => S[seen[Math.floor(i / q)] * p + seen[i % q]]), q)
  if (!inv) return null
  const B = gone.map((g) => seen.map((_, j) => seen.reduce((s, k, i) => s + S[g * p + k] * inv.inverse[i * q + j], 0)))
  const C = gone.map((g, a) => gone.map((h) => S[g * p + h] - seen.reduce((s, k, j) => s + B[a][j] * S[k * p + h], 0)))
  return { B, C, inverse: inv.inverse }
}
/** Médias e covariâncias com dados incompletos, pelo algoritmo EM da distribuição normal. */
export function emMoments(data: readonly (readonly (number | null)[])[], tolerance = 1e-9, maxIterations = 5000): Moments | null {
  const p = data.length
  const patterns = patternsOf(data).filter((x) => x.seen.length)
  const n = patterns.reduce((s, x) => s + x.rows.length, 0)
  let mean = Float64Array.from(data, (c) => { const v = c.filter((x): x is number => x !== null); return v.reduce((a, b) => a + b, 0) / v.length })
  const spread = data.map((c, i) => { const v = c.filter((x): x is number => x !== null); return v.reduce((a, b) => a + (b - mean[i]) ** 2, 0) / v.length })
  let S = Float64Array.from({ length: p * p }, (_, i) => (i % (p + 1) === 0 ? spread[i % p] : 0))
  for (let it = 0; it < maxIterations; it++) {
    const [sum, cross] = [new Float64Array(p), new Float64Array(p * p)]
    for (const { seen, rows } of patterns) {
      const gone = data.flatMap((_, i) => (seen.includes(i) ? [] : [i]))
      const g = gone.length ? regress(S, p, seen, gone) : null
      if (gone.length && !g) return null
      const x = new Float64Array(p)
      for (const r of rows) {
        for (const i of seen) x[i] = data[i][r]! - mean[i]
        gone.forEach((i, a) => { x[i] = seen.reduce((s, k, j) => s + g!.B[a][j] * x[k], 0) })
        for (let i = 0; i < p; i++) { sum[i] += x[i]; for (let j = 0; j <= i; j++) cross[i * p + j] += x[i] * x[j] }
      }
      gone.forEach((i, a) => gone.forEach((j, b) => { if (j <= i) cross[i * p + j] += rows.length * g!.C[a][b] }))
    }
    const next = mean.map((m, i) => m + sum[i] / n)
    const V = new Float64Array(p * p)
    let change = 0
    for (let i = 0; i < p; i++) for (let j = 0; j <= i; j++) {
      const v = cross[i * p + j] / n - (sum[i] / n) * (sum[j] / n)
      change = Math.max(change, Math.abs(v - S[i * p + j]) / Math.sqrt(spread[i] * spread[j]))
      V[i * p + j] = V[j * p + i] = v
    }
    for (let i = 0; i < p; i++) change = Math.max(change, Math.abs(next[i] - mean[i]) / Math.sqrt(spread[i]))
    mean = next
    S = V
    if (change < tolerance) return { mean, S, converged: true }
  }
  return { mean, S, converged: false }
}
/** Cada valor que falta, previsto pelas respostas que a pessoa deu. */
export function predictMissing(data: readonly (readonly (number | null)[])[], m: Moments): (number | null)[][] | null {
  const p = data.length
  const out = data.map((c) => [...c])
  for (const { seen, rows } of patternsOf(data)) {
    const gone = data.flatMap((_, i) => (seen.includes(i) ? [] : [i]))
    if (!gone.length || !seen.length) continue
    const g = regress(m.S, p, seen, gone)
    if (!g) return null
    for (const r of rows) gone.forEach((i, a) => { out[i][r] = m.mean[i] + seen.reduce((s, k, j) => s + g.B[a][j] * (data[k][r]! - m.mean[k]), 0) })
  }
  return out
}
