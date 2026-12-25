import { chiSquareUpper } from '../core/distributions.ts'
import { mixed, type Mixed } from '../core/mixed.ts'
import { ModelError } from '../core/model.ts'
import { complete, type Asked, type DataCompute, type DataOptions } from './types.ts'

export interface MultilevelOptions extends DataOptions {
  /** Separa cada explicação numérica na média do grupo e na diferença até ela. */
  split: 'no' | 'yes'
}
export interface Clustering {
  groups: number; sizes: [least: number, mean: number, most: number]
  /** Parte da variação do resultado que está entre os grupos. */
  icc: number
  /** Quantas vezes a variância das médias é maior que a de uma amostra sem grupos. */
  design: number
  /** O grupo pesa? Razão de verossimilhança, com o zero na borda. */
  p: number
}
export interface MultilevelTerm {
  variable?: string; level?: string; reference?: string
  /** Efeito dentro do grupo ou da média do grupo, quando separados. */
  part?: 'within' | 'between'
  b: number; se: number; df: number; p: number; low: number; high: number
}
export interface Multilevel {
  outcome: string; group: string; n: number; excluded: number
  cluster: Clustering
  terms: MultilevelTerm[]
  /** Erro-padrão que sairia sem considerar os grupos, na ordem de `terms`. */
  plain: number[]
  sigma: number; between: number
  /** Efeitos que mudam de um grupo para outro. */
  varying: { variable: string; sd: number; correlation: number; p: number }[]
  r2: { fixed: number; all: number }
  singular: boolean
  /** Quanto cada grupo fica acima ou abaixo do esperado, do maior para o menor. */
  shifts: { name: string; n: number; v: number }[]
  split: boolean
}

/** Qui-quadrado de um efeito a mais na borda: metade do peso em cada número de graus de liberdade. */
export const edge = (stat: number, df: number) => { const s = Math.max(0, stat); return (df > 1 ? chiSquareUpper(s, df - 1) / 2 : 0) + chiSquareUpper(s, df) / 2 }
/** Desvio da regressão comum, pela mesma verossimilhança restrita. */
export function ordinary(X: ArrayLike<number>[], y: ArrayLike<number>): { deviance: number; b: number[]; se: number[] } | null {
  const [n, p] = [y.length, X.length]
  const A = X.map((a) => X.map((b) => { let s = 0; for (let r = 0; r < n; r++) s += a[r] * b[r]; return s }))
  const c = X.map((a) => { let s = 0; for (let r = 0; r < n; r++) s += a[r] * y[r]; return s })
  const I = A.map((_, i) => A.map((_v, j) => (i === j ? 1 : 0)))
  let log = 0
  for (let i = 0; i < p; i++) {
    const d = A[i][i]
    if (!(d > 1e-10)) return null
    log += Math.log(d)
    for (let j = 0; j < p; j++) { A[i][j] /= d; I[i][j] /= d }
    c[i] /= d
    for (let k = 0; k < p; k++) if (k !== i) { const f = A[k][i]; for (let j = 0; j < p; j++) { A[k][j] -= f * A[i][j]; I[k][j] -= f * I[i][j] } c[k] -= f * c[i] }
  }
  let rss = 0
  for (let r = 0; r < n; r++) rss += (y[r] - X.reduce((s, x, i) => s + x[r] * c[i], 0)) ** 2
  return { b: c, deviance: log + (n - p) * (1 + Math.log((2 * Math.PI * rss) / (n - p))), se: I.map((v, i) => Math.sqrt((v[i] * rss) / (n - p))) }
}
/** Quanto do resultado está entre os grupos. */
export function clustering(y: ArrayLike<number>, at: Int32Array, count: number): Clustering | null {
  const one = new Float64Array(y.length).fill(1)
  const [m, plain] = [mixed([one], y, [one], at, count), ordinary([one], y)]
  if (!m || !plain) return null
  const sizes = new Array<number>(count).fill(0)
  for (const g of at) sizes[g]++
  const icc = m.G[0][0] / (m.G[0][0] + m.sigma ** 2)
  const mean = y.length / count
  return { groups: count, sizes: [Math.min(...sizes), mean, Math.max(...sizes)], icc, design: 1 + (mean - 1) * icc, p: edge(plain.deviance - m.deviance, 1) }
}
/** Partes da variação que os efeitos fixos e o modelo inteiro explicam (Nakagawa e Schielzeth, 2013). */
export function explained(m: Mixed, X: ArrayLike<number>[], Z: ArrayLike<number>[]): { fixed: number; all: number } {
  const n = X[0].length
  const f = Float64Array.from({ length: n }, (_, r) => X.reduce((s, x, i) => s + x[r] * m.b[i], 0))
  const mean = f.reduce((a, b) => a + b, 0) / n
  const vf = f.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)
  let vr = 0
  for (let r = 0; r < n; r++) for (let i = 0; i < Z.length; i++) for (let j = 0; j < Z.length; j++) vr += (Z[i][r] * m.G[i][j] * Z[j][r]) / n
  const all = vf + vr + m.sigma ** 2
  return { fixed: vf / all, all: (vf + vr) / all }
}
/** Grupo de cada linha, de 0 em diante. */
export function indexOf(v: ArrayLike<number>): { at: Int32Array; values: number[] } {
  const values = [...new Set(Array.from(v))].sort((a, b) => a - b)
  const place = new Map(values.map((x, i) => [x, i]))
  return { at: Int32Array.from(v, (x) => place.get(x)!), values }
}

/** Grupos demais para poucas pessoas, ou grupos de menos, não sustentam a análise. */
export const enoughGroups = (n: number, groups: number) => groups >= 5 && groups <= n / 2

export const multilevel = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_spec, data, o: Asked<MultilevelOptions>): Multilevel {
    const v = o.variables
    const place = (role: string) => v.findIndex((x) => x.role === role)
    const [y0, g0] = [place('outcome'), place('group')]
    const rows = complete(data)
    const col = (i: number) => Float64Array.from(rows, (r) => data[i][r]!)
    const n = rows.length
    const y = col(y0)
    if (y.every((x) => x === y[0])) throw new ModelError('zeroVariance', v[y0].name)
    const { at, values } = indexOf(col(g0))
    const count = values.length
    if (!enoughGroups(n, count)) throw new ModelError('fewGroups', v[g0].name)
    const sizes = new Array<number>(count).fill(0)
    for (const g of at) sizes[g]++
    const average = (x: Float64Array) => { const s = new Float64Array(count); x.forEach((k, r) => { s[at[r]] += k / sizes[at[r]] }); return x.map((_, r) => s[at[r]]) }
    const X = [new Float64Array(n).fill(1)]
    const Z = [X[0]]
    const terms: Pick<MultilevelTerm, 'variable' | 'level' | 'reference' | 'part'>[] = [{}]
    const slopes: string[] = []
    v.forEach((c, i) => {
      if (c.role !== 'predictors' && c.role !== 'slopes') return
      const x = col(i)
      const seen = [...new Set(x)].sort((a, b) => a - b)
      if (seen.length < 2) throw new ModelError('zeroVariance', c.name)
      if (c.levels) { for (const k of seen.slice(1)) { X.push(x.map((w) => (w === k ? 1 : 0))); terms.push({ variable: c.name, level: c.levels[k], reference: c.levels[seen[0]] }) } return }
      const mean = o.split === 'yes' ? average(x) : null
      const inside = mean ? x.map((w, r) => w - mean[r]) : x
      const spread = (k: Float64Array) => k.some((w) => Math.abs(w - k[0]) > 1e-10)
      // O que não muda dentro do grupo só tem a parte entre grupos, e vice-versa.
      if (!mean) { X.push(x); terms.push({ variable: c.name }) } else {
        if (spread(inside)) { X.push(inside); terms.push({ variable: c.name, part: 'within' }) }
        if (spread(mean)) { X.push(mean); terms.push({ variable: c.name, part: 'between' }) }
      }
      if (c.role === 'slopes' && spread(inside)) { Z.push(inside); slopes.push(c.name) }
    })
    if (n < X.length + count / 2 + 5) throw new ModelError('tooFewRows', '')
    const m = mixed(X, y, Z, at, count)
    const plain = ordinary(X, y)
    const cluster = clustering(y, at, count)
    if (!m || !plain || !cluster) throw new ModelError('singular', '')
    const name = (k: number) => v[g0].levels?.[values[k]] ?? String(values[k])
    return {
      outcome: v[y0].name, group: v[g0].name, n, excluded: data[0].length - n, cluster,
      terms: terms.map((t, i) => ({ ...t, b: m.b[i], se: m.se[i], df: m.df[i], p: m.p[i], low: m.low[i], high: m.high[i] })), plain: plain.se,
      sigma: m.sigma, between: Math.sqrt(m.G[0][0]),
      varying: slopes.map((s, i) => {
        const less = mixed(X, y, Z.filter((_, k) => k !== i + 1), at, count)
        const sd = Math.sqrt(m.G[i + 1][i + 1])
        return { variable: s, sd, correlation: sd > 0 && m.G[0][0] > 0 ? m.G[0][i + 1] / Math.sqrt(m.G[0][0]) / sd : NaN, p: less ? edge(less.deviance - m.deviance, Z.length) : NaN }
      }),
      r2: explained(m, X, Z), singular: m.singular, split: o.split === 'yes',
      shifts: m.effects.map((e, k) => ({ name: name(k), n: sizes[k], v: e[0] })).sort((a, b) => b.v - a.v),
    }
  },
} satisfies DataCompute<MultilevelOptions, Multilevel>
