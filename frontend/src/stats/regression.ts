import type { EngineData } from '../contract/engine.ts'
import { chiSquareUpper, fUpperTail } from '../core/distributions.ts'
import { vifs } from '../core/linalg.ts'
import { ModelError } from '../core/model.ts'
import { shapiroWilk } from '../core/normality.ts'
import { RRandom } from '../core/rng.ts'
import { bayesR2 } from './bayes.ts'
import { dominance } from './importance.ts'
import { dot, fit, inference, leastSquares, type Family } from './fit.ts'
import { complete, type Asked, type DataCompute, type DataOptions } from './types.ts'

export interface RegressionOptions extends DataOptions {
  /** `auto` decide pelo resultado: números, duas categorias ou várias. */
  type: 'auto' | 'ordinal' | 'multinomial' | 'count'
  /** 0 usa só as fórmulas. */
  samples: number
  seed: number
}
interface Interval {
  se: number
  stat: number
  p: number
  low: number
  high: number
}
export interface Term extends Interval {
  /** Ausente na constante. */
  variable?: string
  /** Categoria que a linha representa, e com qual ela é comparada. */
  level?: string
  reference?: string
  b: number
  beta?: number
  vif?: number | null
  /** Erro-padrão robusto (HC3), só na linear. */
  robust?: Interval
  boot?: { low: number; high: number }
}
export interface Regression {
  family: Family
  outcome: string
  levels?: string[]
  /** Quantos casos em cada categoria do resultado. */
  sizes?: number[]
  n: number
  excluded: number
  controls: string[]
  predictors: string[]
  /** Uma equação; na multinomial, uma por categoria. */
  equations: { level?: string; terms: Term[] }[]
  /** Cortes entre as categorias em ordem. */
  cuts?: Term[]
  fit: {
    r2?: number; adjusted?: number; sigma?: number
    stat: number; df1: number; df2?: number; p: number
    nagelkerke?: number; aic: number; bic: number; logLik: number; theta?: number
  }
  /** O que os preditores acrescentam aos controles. */
  added?: { before: number; after: number; stat: number; df1: number; df2?: number; p: number }
  /** Parte do R² de cada variável, na média de todas as ordens de entrada. */
  importance?: { variable: string; share: number }[]
  /** Fator de Bayes do conjunto, só com números. */
  bayes?: number
  checks: {
    /** Breusch-Pagan na versão de Koenker. */
    spread?: { stat: number; df: number; p: number }
    normal?: { w: number; p: number }
    durbinWatson?: number
    cook?: { max: number; row: number }
    /** Acertos com corte em 0,5. */
    hits?: { counts: number[][]; auc: number }
    /** Dispersão de Pearson das contagens. */
    dispersion?: { ratio: number; p: number }
  }
  bootstrap?: { samples: number; failed: number; seed: number }
}

interface Design {
  family: Family
  X: Float64Array[]
  y: Float64Array
  terms: Pick<Term, 'variable' | 'level' | 'reference'>[]
  /** Quantas colunas são da constante e dos controles. */
  base: number
  k: number
  rows: number[]
  levels?: string[]
}

export function familyOf(type: RegressionOptions['type'], levels: string[] | undefined, distinct: number): Family {
  if (type === 'count' && !levels) return 'poisson'
  if (distinct === 2) return 'logistic'
  if (type === 'ordinal') return 'ordinal'
  if (type === 'multinomial' || levels) return 'multinomial'
  return 'linear'
}
/** Acima disso, o resultado não é uma escala de poucas categorias. */
export const MAX_LEVELS = 12

function design(data: EngineData, o: Asked<RegressionOptions>): Design {
  const at = o.variables.findIndex((v) => v.role === 'outcome')
  const order = [...o.variables.keys()].filter((i) => i !== at).sort((a, b) => (o.variables[a].role === 'controls' ? 0 : 1) - (o.variables[b].role === 'controls' ? 0 : 1))
  if (at < 0 || !order.length) throw new ModelError('variables', 'faltam variáveis')
  const rows = complete(data)
  const raw = Float64Array.from(rows, (r) => data[at][r]!)
  const distinct = [...new Set(raw)].sort((a, b) => a - b)
  if (distinct.length < 2) throw new ModelError('zeroVariance', o.variables[at].name)
  const family = familyOf(o.type, o.variables[at].levels, distinct.length)
  let levels: string[] | undefined
  let y = raw
  if (family === 'logistic' || family === 'ordinal' || family === 'multinomial') {
    if (distinct.length > MAX_LEVELS) throw new ModelError('levels', o.variables[at].name)
    levels = distinct.map((v) => o.variables[at].levels?.[v] ?? String(v))
    y = raw.map((v) => distinct.indexOf(v))
  } else if (family === 'poisson' && raw.some((v) => v < 0 || !Number.isInteger(v))) throw new ModelError('counts', o.variables[at].name)
  const X = [new Float64Array(rows.length).fill(1)]
  const terms: Design['terms'] = [{}]
  let base = 1
  for (const i of order) {
    const v = o.variables[i]
    const x = Float64Array.from(rows, (r) => data[i][r]!)
    const seen = [...new Set(x)].sort((a, b) => a - b)
    if (seen.length < 2) throw new ModelError('zeroVariance', v.name)
    if (v.levels) for (const c of seen.slice(1)) {
      X.push(x.map((k) => (k === c ? 1 : 0)))
      terms.push({ variable: v.name, level: v.levels[c], reference: v.levels[seen[0]] })
    } else {
      X.push(x)
      terms.push({ variable: v.name })
    }
    if (v.role === 'controls') base = X.length
  }
  if (rows.length <= X.length + 1) throw new ModelError('tooFewRows', 'poucos casos')
  return { family, X, y, terms, base, k: levels?.length ?? 2, rows, levels }
}

/** Excesso de zeros e de variação é comum: a Poisson cede lugar à binomial negativa quando a dispersão é alta. */
function settle(d: Design): { family: Family; dispersion?: { ratio: number; p: number } } {
  if (d.family !== 'poisson') return { family: d.family }
  const f = fit('poisson', d.X, d.y)
  if (!f) throw new ModelError('singular', 'sem solução')
  const df = d.y.length - d.X.length
  const chi2 = d.y.reduce((s, v, r) => {
    const m = Math.exp(d.X.reduce((a, x, i) => a + x[r] * f.b[i], 0))
    return s + (v - m) ** 2 / m
  }, 0)
  const dispersion = { ratio: chi2 / df, p: chiSquareUpper(chi2, df) }
  return { family: dispersion.ratio > 1 && dispersion.p < 0.05 && fit('negbin', d.X, d.y) ? 'negbin' : 'poisson', dispersion }
}

export const regression = {
  total: (o) => o.samples,
  chunk(_spec, data, o, from, to) {
    const d = design(data, o)
    const { family } = settle(d)
    const size = fit(family, d.X, d.y, d.k)?.b.length
    if (!size) throw new ModelError('singular', 'sem solução')
    const out = new Float64Array((to - from + 1) * size).fill(NaN)
    const n = d.y.length
    for (let s = from; s <= to; s++) {
      const rng = new RRandom(o.seed + s)
      const pick = Array.from({ length: n }, () => rng.index(n))
      const y = Float64Array.from(pick, (r) => d.y[r])
      if (d.levels && new Set(y).size < d.k) continue
      const b = fit(family, d.X.map((x) => Float64Array.from(pick, (r) => x[r])), y, d.k)?.b
      if (b) out.set(b, (s - from) * size)
    }
    return out
  },
  finish(_spec, data, o, rows): Regression {
    const d = design(data, o)
    const { family, dispersion } = settle(d)
    const [q, n] = [d.X.length, d.y.length]
    const full = fit(family, d.X, d.y, d.k)
    if (!full) throw new ModelError(family === 'logistic' || family === 'multinomial' || family === 'ordinal' ? 'separation' : 'singular', 'sem solução')
    const size = full.b.length
    const linear = family === 'linear' ? leastSquares(d.X, d.y)! : null
    const df = linear ? n - q : Infinity
    const boot = (i: number) => {
      const v = Array.from({ length: o.samples }, (_, s) => rows[s * size + i]).filter(Number.isFinite).sort((a, b) => a - b)
      const at = (p: number) => { const h = (v.length - 1) * p; const k = Math.floor(h); return v[k] + (h - k) * ((v[k + 1] ?? v[k]) - v[k]) }
      return o.samples && v.length > 1 ? { boot: { low: at(0.025), high: at(0.975) } } : {}
    }
    const term = (i: number, name: Design['terms'][number]): Term => ({ ...name, b: full.b[i], ...inference(full.b[i], Math.sqrt(full.V[i * (size + 1)]), df), ...boot(i) })

    const mean = (x: Float64Array) => x.reduce((s, v) => s + v, 0) / n
    const spread = (x: Float64Array) => Math.sqrt(x.reduce((s, v) => s + (v - mean(x)) ** 2, 0))
    const Z = d.X.slice(1).map((x) => { const [m, s] = [mean(x), spread(x)]; return x.map((v) => (v - m) / s) })
    const R = new Float64Array((q - 1) ** 2)
    Z.forEach((a, i) => Z.forEach((b, j) => (R[i * (q - 1) + j] = dot(a, b))))
    const vif = q > 2 ? vifs(R, q - 1) : []

    const slopes = d.terms.slice(1)
    const equations: Regression['equations'] =
      family === 'multinomial'
        ? d.levels!.slice(1).map((level, c) => ({ level, terms: d.terms.map((x, i) => term(c * q + i, x)) }))
        : [{ terms: family === 'ordinal' ? slopes.map((x, i) => term(i, x)) : d.terms.map((x, i) => term(i, x)) }]
    for (const e of equations) for (const x of e.terms) {
      const at = slopes.findIndex((k) => k.variable === x.variable && k.level === x.level)
      if (at >= 0 && vif.length) x.vif = vif[at]
    }

    const checks: Regression['checks'] = { ...(dispersion ? { dispersion } : {}) }
    if (linear) {
      const hat = Float64Array.from({ length: n }, (_, r) => {
        let h = 0
        for (let i = 0; i < q; i++) for (let j = 0; j < q; j++) h += d.X[i][r] * linear.XX[i * q + j] * d.X[j][r]
        return h
      })
      const { e } = linear
      // HC3: cada resíduo é ampliado pela influência do próprio caso.
      const meat = new Float64Array(q * q)
      for (let i = 0; i < q; i++) for (let j = 0; j < q; j++) for (let r = 0; r < n; r++) meat[i * q + j] += (d.X[i][r] * d.X[j][r] * e[r] ** 2) / (1 - hat[r]) ** 2
      equations[0].terms.forEach((x, i) => {
        let v = 0
        for (let a = 0; a < q; a++) for (let b = 0; b < q; b++) v += linear.XX[i * q + a] * meat[a * q + b] * linear.XX[b * q + i]
        x.robust = inference(x.b, Math.sqrt(v), df)
        if (i) x.beta = (x.b * spread(d.X[i])) / spread(d.y)
      })
      const squares = e.map((v) => v * v)
      const aux = leastSquares(d.X, squares)
      if (aux) {
        const stat = n * (1 - aux.rss / spread(squares) ** 2)
        checks.spread = { stat, df: q - 1, p: chiSquareUpper(stat, q - 1) }
      }
      const s2 = linear.rss / (n - q)
      const cook = e.map((v, r) => (v * v * hat[r]) / (q * s2 * (1 - hat[r]) ** 2))
      const worst = cook.reduce((a, v, r) => (v > cook[a] ? r : a), 0)
      checks.cook = { max: cook[worst], row: d.rows[worst] + 1 }
      checks.normal = shapiroWilk(e) ?? undefined
      checks.durbinWatson = e.reduce((s, v, r) => s + (r ? (v - e[r - 1]) ** 2 : 0), 0) / linear.rss
    }
    if (family === 'logistic') {
      const eta = d.y.map((_, r) => d.X.reduce((s, x, i) => s + x[r] * full.b[i], 0))
      const counts = [[0, 0], [0, 0]]
      d.y.forEach((v, r) => counts[v][eta[r] > 0 ? 1 : 0]++)
      // Área sob a curva ROC pelos postos, com empates valendo meio.
      const order = [...eta.keys()].sort((a, b) => eta[a] - eta[b])
      let sum = 0
      for (let i = 0; i < n; ) {
        let j = i
        while (j + 1 < n && eta[order[j + 1]] === eta[order[i]]) j++
        for (let k = i; k <= j; k++) if (d.y[order[k]]) sum += (i + j) / 2 + 1
        i = j + 1
      }
      const ones = counts[1][0] + counts[1][1]
      checks.hits = { counts, auc: (sum - (ones * (ones + 1)) / 2) / (ones * (n - ones)) }
    }

    /** Verossimilhança, ou soma dos quadrados, só com as primeiras colunas. */
    const nested = (columns: number): number | null => {
      if (family === 'linear') return leastSquares(d.X.slice(0, columns), d.y)?.rss ?? null
      if (columns > 1) return fit(family, d.X.slice(0, columns), d.y, d.k)?.logLik ?? null
      if (family === 'poisson' || family === 'negbin') return fit(family, d.X.slice(0, 1), d.y)?.logLik ?? null
      const sizes = Array.from({ length: d.k }, (_, c) => d.y.reduce((s, v) => s + (v === c ? 1 : 0), 0))
      return sizes.reduce((s, v) => s + v * Math.log(v / n), 0)
    }
    const parameters = size + (family === 'linear' || family === 'negbin' ? 1 : 0)
    const aic = 2 * parameters - 2 * full.logLik
    const bic = Math.log(n) * parameters - 2 * full.logLik
    const nagelkerke = (l0: number, l1: number) => (1 - Math.exp((2 / n) * (l0 - l1))) / (1 - Math.exp((2 / n) * l0))
    const none = nested(1)
    if (none === null) throw new ModelError('singular', 'sem solução')
    const equationsCount = family === 'multinomial' ? d.k - 1 : 1
    let result: Regression['fit']
    if (linear) {
      const stat = (none - linear.rss) / (q - 1) / (linear.rss / (n - q))
      const r2 = 1 - linear.rss / none
      result = { r2, adjusted: 1 - ((1 - r2) * (n - 1)) / (n - q), sigma: Math.sqrt(linear.rss / (n - q)), stat, df1: q - 1, df2: n - q, p: fUpperTail(stat, q - 1, n - q), aic, bic, logLik: full.logLik }
    } else {
      const stat = 2 * (full.logLik - none)
      result = { stat, df1: (q - 1) * equationsCount, p: chiSquareUpper(stat, (q - 1) * equationsCount), nagelkerke: nagelkerke(none, full.logLik), aic, bic, logLik: full.logLik, theta: full.theta }
    }
    let added: Regression['added']
    if (d.base > 1 && d.base < q) {
      const first = nested(d.base)
      if (first !== null) {
        const extra = (q - d.base) * equationsCount
        if (linear) {
          const stat = (first - linear.rss) / extra / (linear.rss / (n - q))
          added = { before: 1 - first / none, after: result.r2!, stat, df1: extra, df2: n - q, p: fUpperTail(stat, extra, n - q) }
        } else {
          const stat = 2 * (full.logLik - first)
          added = { before: nagelkerke(none, first), after: result.nagelkerke!, stat, df1: extra, p: chiSquareUpper(stat, extra) }
        }
      }
    }
    const own = [...new Set(slopes.map((x) => x.variable!))]
    const shares = linear && own.length > 1 && own.length <= 10 ? dominance(d.X.slice(1), d.y, own.map((v) => slopes.flatMap((x, i) => (x.variable === v ? [i] : [])))) : null
    const names = (role: string) => o.variables.filter((v) => v.role === role).map((v) => v.name)
    return {
      family, outcome: names('outcome')[0], levels: d.levels, ...(d.levels ? { sizes: d.levels.map((_, c) => d.y.reduce((s, v) => s + (v === c ? 1 : 0), 0)) } : {}),
      n, excluded: data[0].length - n, controls: names('controls'), predictors: names('predictors'), equations,
      ...(family === 'ordinal' ? { cuts: d.levels!.slice(1).map((level, c) => term(q - 1 + c, { level, reference: d.levels![c] })) } : {}),
      fit: result, added, checks,
      ...(shares ? { importance: own.map((variable, i) => ({ variable, share: shares[i] })) } : {}),
      ...(linear && slopes.every((x) => !x.level) && result.r2! < 1 ? { bayes: bayesR2(result.r2!, n, q - 1) } : {}),
      ...(o.samples ? { bootstrap: { samples: o.samples, seed: o.seed, failed: Array.from({ length: o.samples }, (_, s) => rows[s * size]).filter((v) => !Number.isFinite(v)).length } } : {}),
    }
  },
} satisfies DataCompute<RegressionOptions, Regression>
