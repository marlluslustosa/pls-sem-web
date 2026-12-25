import { chiSquareUpper, normalCdf } from '../core/distributions.ts'
import { choleskyInverse } from '../core/covariance.ts'
import { emMoments, patternsOf } from '../core/em.ts'
import { ModelError } from '../core/model.ts'
import { shapiroWilk } from '../core/normality.ts'
import { complete, type DataCompute, type DataOptions } from './types.ts'

export type InspectOptions = DataOptions
export interface Inspect {
  n: number
  /** Casos sem nenhuma resposta em branco. */
  whole: number
  columns: { name: string; valid: number; missing: number; mean: number; sd: number; skewness: number; kurtosis: number; w?: number; p?: number }[]
  /** Combinações de colunas em branco mais comuns. */
  patterns: { missing: string[]; cases: number }[]
  /** Teste de Little: valor-p baixo, as respostas em branco seguem algum padrão. */
  little?: { stat: number; df: number; p: number; patterns: number }
  mardia?: { skewness: number; skewStat: number; skewDf: number; skewP: number; kurtosis: number; kurtStat: number; kurtP: number }
  /** Combinação de respostas muito distante das outras (Mahalanobis, valor-p abaixo de 0,001). */
  far?: { row: number; distance: number; p: number }[]
  /** Linhas com a mesma resposta em todas as colunas. */
  flat: number[]
}

export const inspect = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_spec, data, o): Inspect {
    const p = data.length
    if (!p) throw new ModelError('variables', 'faltam variáveis')
    const n = data[0].length
    const columns = data.map((c, i) => {
      const v = c.filter((x): x is number => x !== null).sort((a, b) => a - b)
      if (v.length < 3) throw new ModelError('tooFewRows', o.variables[i].name)
      const mean = v.reduce((a, b) => a + b, 0) / v.length
      const m = (k: number) => v.reduce((a, x) => a + (x - mean) ** k, 0) / v.length
      const m2 = m(2)
      if (!m2) throw new ModelError('zeroVariance', o.variables[i].name)
      const s = v.length <= 5000 ? shapiroWilk(v) : null
      return { name: o.variables[i].name, valid: v.length, missing: n - v.length, mean, sd: Math.sqrt((m2 * v.length) / (v.length - 1)), skewness: m(3) / m2 ** 1.5, kurtosis: m(4) / m2 ** 2 - 3, ...(s ? { w: s.w, p: s.p } : {}) }
    })
    const groups = patternsOf(data)
    const names = o.variables.map((v) => v.name)
    const rows = complete(data)
    const out: Inspect = {
      n, whole: rows.length, columns,
      patterns: groups.filter((g) => g.seen.length < p).slice(0, 10).map((g) => ({ missing: names.filter((_, i) => !g.seen.includes(i)), cases: g.rows.length })),
      flat: p >= 4 ? rows.filter((r) => data.every((c) => c[r] === data[0][r])).map((r) => r + 1) : [],
    }
    if (p > 1 && rows.length < n) {
      const m = emMoments(data)
      if (m) {
        let [stat, count] = [0, 0]
        const used = groups.filter((g) => g.seen.length)
        for (const { seen, rows: own } of used) {
          const q = seen.length
          const inv = choleskyInverse(Float64Array.from({ length: q * q }, (_, i) => m.S[seen[Math.floor(i / q)] * p + seen[i % q]]), q)
          if (!inv) { stat = NaN; break }
          const d = seen.map((c) => own.reduce((s, r) => s + data[c][r]!, 0) / own.length - m.mean[c])
          stat += own.length * d.reduce((s, a, i) => s + a * d.reduce((t, b, j) => t + inv.inverse[i * q + j] * b, 0), 0)
          count += q
        }
        const df = count - p
        if (Number.isFinite(stat) && df > 0) out.little = { stat, df, p: chiSquareUpper(stat, df), patterns: used.length }
      }
    }
    const k = rows.length
    if (p > 1 && k > p + 1) {
      const mean = data.map((c) => rows.reduce((s, r) => s + c[r]!, 0) / k)
      const X = rows.map((r) => data.map((c, i) => c[r]! - mean[i]))
      const S = new Float64Array(p * p)
      for (const x of X) for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) S[i * p + j] += (x[i] * x[j]) / k
      const inv = choleskyInverse(S, p)?.inverse
      if (inv) {
        const Y = X.map((x) => x.map((_, j) => x.reduce((s, v, i) => s + v * inv[i * p + j], 0)))
        const own = X.map((x, r) => x.reduce((s, v, i) => s + v * Y[r][i], 0))
        let b1 = 0
        for (let a = 0; a < k; a++) for (let b = 0; b <= a; b++) { let g = 0; for (let i = 0; i < p; i++) g += Y[a][i] * X[b][i]; b1 += (a === b ? 1 : 2) * g ** 3 }
        const skewness = b1 / k ** 2
        const kurtosis = own.reduce((s, d) => s + d * d, 0) / k
        const [skewStat, skewDf] = [(k * skewness) / 6, (p * (p + 1) * (p + 2)) / 6]
        const kurtStat = (kurtosis - p * (p + 2)) * Math.sqrt(k / (8 * p * (p + 2)))
        out.mardia = { skewness, skewStat, skewDf, skewP: chiSquareUpper(skewStat, skewDf), kurtosis, kurtStat, kurtP: 2 * (1 - normalCdf(Math.abs(kurtStat))) }
        // Distância com a covariância de divisor n − 1.
        out.far = own.map((d, i) => { const distance = (d * (k - 1)) / k; return { row: rows[i] + 1, distance, p: chiSquareUpper(distance, p) } }).filter((x) => x.p < 0.001).sort((a, b) => b.distance - a.distance)
      }
    }
    return out
  },
} satisfies DataCompute<InspectOptions, Inspect>
