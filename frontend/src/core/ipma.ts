import type { Prepared } from './model.ts'
import type { Estimator } from './solver.ts'

type Num = number | null
export interface Ipma {
  /** Média de cada indicador na escala de 0 a 100, na ordem de `indicators`. */
  items: Num[]
  /** Pesos sem padronização, que somam 1 em cada constructo. */
  itemWeights: Num[]
  /** Desempenho de cada constructo, de 0 a 100. */
  performance: Num[]
  /** Desvio-padrão do escore de 0 a 100. */
  sd: Num[]
  /** Efeitos totais sem padronização: quantos pontos o destino ganha por ponto da origem. */
  importance: Num[][]
}

/**
 * Importância e desempenho (Ringle e Sarstedt, 2016). `lower` traz o resultado das
 * dimensões, que são os indicadores de um constructo de ordem superior.
 */
export function ipma(m: Prepared, est: Estimator, total: Float64Array, lower?: { m: Prepared; value: Ipma }): Ipma {
  const { p, n, X, w } = m
  const c = m.full.c
  const mean = new Float64Array(p)
  const sd = new Float64Array(p)
  const source = new Map((m.lower?.scores ?? []).map((s) => [s.column, s.construct]))
  for (let j = 0; j < p; j++) {
    const from = source.get(j)
    if (from !== undefined && lower) {
      mean[j] = lower.value.performance[from] ?? NaN
      sd[j] = lower.value.sd[from] ?? NaN
      continue
    }
    let [lo, hi, sum, count] = [Infinity, -Infinity, 0, 0]
    for (let i = 0; i < n; i++) {
      const v = X[i * p + j]
      if (Number.isNaN(v)) continue
      lo = Math.min(lo, v)
      hi = Math.max(hi, v)
      sum += w ? w[i] * v : v
      count += w ? w[i] : 1
    }
    const avg = sum / count
    let ss = 0
    for (let i = 0; i < n; i++) {
      const v = X[i * p + j]
      // Ausentes entram pela média, como na estimação.
      if (!Number.isNaN(v)) ss += (w ? w[i] : 1) * (v - avg) ** 2
    }
    mean[j] = (100 * (avg - lo)) / (hi - lo)
    sd[j] = (100 * Math.sqrt(ss / (n - 1))) / (hi - lo)
  }
  const clean = (v: number): Num => (Number.isFinite(v) ? v : null)
  const itemWeights = new Float64Array(p)
  const performance = new Float64Array(c)
  const spread = new Float64Array(c)
  for (let k = 0; k < c; k++) {
    const I = m.full.items[k]
    let s = 0
    for (const j of I) s += est.full.weights[j] / sd[j]
    for (const j of I) {
      itemWeights[j] = est.full.weights[j] / sd[j] / s
      performance[k] += itemWeights[j] * mean[j]
    }
    // O escore padronizado tem desvio 1; o de 0 a 100 é ele dividido pela soma dos pesos.
    spread[k] = 1 / Math.abs(s)
  }
  return {
    items: Array.from(mean, clean), itemWeights: Array.from(itemWeights, clean), performance: Array.from(performance, clean), sd: Array.from(spread, clean),
    importance: Array.from({ length: c }, (_, a) => Array.from({ length: c }, (_, b) => (total[a * c + b] !== 0 ? clean((total[a * c + b] * spread[b]) / spread[a]) : null))),
  }
}
