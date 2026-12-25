import { fUpperTail, studentCritical, studentTwoTailed } from '../core/distributions.ts'
import { eigenSymmetric } from '../core/fit.ts'
import { solve } from '../core/linalg.ts'
import { ModelError } from '../core/model.ts'
import { RRandom } from '../core/rng.ts'
import { bayesAnova, bayesT } from './bayes.ts'
import { leastSquares } from './fit.ts'
import { friedman, holm, kruskal, mannWhitney, signedRank } from './ranks.ts'
import { complete, type Asked, type DataCompute, type DataOptions } from './types.ts'

export interface CompareOptions extends DataOptions {
  /** Ordem que se esperava antes de ver os dados: médias crescentes ou decrescentes, na ordem dos grupos. */
  order?: 'none' | 'up' | 'down'
}
/** Teste F-barra: A pergunta se as médias seguem a ordem, contra todas iguais; B, se a ordem é contrariada. */
export interface Ordered { order: 'up' | 'down'; means: number[]; a: { stat: number; p: number }; b: { stat: number; p: number } }
export interface GroupStat { name: string; n: number; mean: number; sd: number; median: number; low: number; high: number; /** Média com os controles no valor médio. */ adjusted?: number }
export interface FTest { name: string; stat: number; df1: number; df2: number; p: number; /** Eta ao quadrado parcial. */ effect: number }
export interface Pair { a: string; b: string; diff: number; stat: number; df: number; p: number; holm: number; low: number; high: number; effect: number }
export interface Compared {
  outcome: string
  groups: GroupStat[]
  /** Dois grupos: t de Welch. Três ou mais: ANOVA de Welch. Com controles ou dois fatores, vale `terms`. */
  main?: { stat: number; df1: number; df2: number; p: number; effect: number; effectLow?: number; effectHigh?: number; bayes: number; /** Um grupo sem variação impede o Welch; vale a ANOVA clássica. */ pooled?: boolean }
  classic?: FTest
  ordered?: Ordered
  ranks?: { stat: number; df?: number; p: number; effect: number }
  spread: { stat: number; df1: number; df2: number; p: number }
  pairs: Pair[]
  terms?: FTest[]
  r2?: number
}
export interface Compare {
  group: string
  second?: string
  covariates: string[]
  n: number
  excluded: number
  outcomes: Compared[]
  /** Todos os resultados de uma vez: traço de Pillai. */
  manova?: { stat: number; f: number; df1: number; df2: number; p: number }
}

const avg = (v: ArrayLike<number>) => { let s = 0; for (let i = 0; i < v.length; i++) s += v[i]; return s / v.length }
const variance = (v: number[], m = avg(v)) => v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1)
export const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); const h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2 }
function describe(name: string, v: number[]): GroupStat {
  const [mean, sd] = [avg(v), Math.sqrt(variance(v))]
  const e = v.length > 1 ? (studentCritical(0.05, v.length - 1) * sd) / Math.sqrt(v.length) : NaN
  return { name, n: v.length, mean, sd, median: median(v), low: mean - e, high: mean + e }
}
/** t de Welch, com d de Cohen pelo desvio-padrão combinado. */
export function welch(a: number[], b: number[]) {
  const [m1, m2] = [avg(a), avg(b)]
  const [v1, v2] = [variance(a, m1), variance(b, m2)]
  const [e1, e2] = [v1 / a.length, v2 / b.length]
  const se = Math.sqrt(e1 + e2)
  const df = (e1 + e2) ** 2 / (e1 ** 2 / (a.length - 1) + e2 ** 2 / (b.length - 1))
  const diff = m1 - m2
  const q = studentCritical(0.05, df) * se
  const pooled = Math.sqrt(((a.length - 1) * v1 + (b.length - 1) * v2) / (a.length + b.length - 2))
  return { diff, stat: diff / se, df, p: studentTwoTailed(diff / se, df), low: diff - q, high: diff + q, effect: diff / pooled, student: diff / (pooled * Math.sqrt(1 / a.length + 1 / b.length)) }
}
function classicAnova(g: number[][]): { between: number; within: number; df1: number; df2: number; stat: number; p: number } {
  const all = g.flat()
  const m = avg(all)
  const between = g.reduce((s, v) => s + v.length * (avg(v) - m) ** 2, 0)
  const within = g.reduce((s, v) => s + variance(v) * (v.length - 1), 0)
  const [df1, df2] = [g.length - 1, all.length - g.length]
  const stat = between / df1 / (within / df2)
  return { between, within, df1, df2, stat, p: fUpperTail(stat, df1, df2) }
}
function welchAnova(g: number[][]) {
  const k = g.length
  const w = g.map((v) => v.length / variance(v))
  const W = w.reduce((a, b) => a + b, 0)
  const m = g.reduce((s, v, i) => s + w[i] * avg(v), 0) / W
  const c = g.reduce((s, v, i) => s + (1 - w[i] / W) ** 2 / (v.length - 1), 0) / (k * k - 1)
  const stat = g.reduce((s, v, i) => s + w[i] * (avg(v) - m) ** 2, 0) / ((k - 1) * (1 + 2 * (k - 2) * c))
  const df2 = 1 / (3 * c)
  return { stat, df1: k - 1, df2, p: fUpperTail(stat, k - 1, df2) }
}
function bayesGroups(g: number[][]): number {
  const all = g.flat()
  const [N, m, k] = [all.length, avg(all), g.length]
  // Efeitos fixos com soma zero: projeção em contrastes ortonormais (Rouder et al., 2012).
  const C = Array.from({ length: k - 1 }, (_, j) => Array.from({ length: k }, (_q, i) => (i <= j ? 1 : i === j + 1 ? -(j + 1) : 0) / Math.sqrt((j + 1) * (j + 2))))
  const A = new Float64Array((k - 1) ** 2)
  const b = C.map((c) => g.reduce((s, v, i) => s + c[i] * v.length * (avg(v) - m), 0))
  for (let i = 0; i < k - 1; i++) for (let j = 0; j < k - 1; j++) {
    const [ci, cj] = [g.reduce((s, v, q) => s + v.length * C[i][q], 0) / N, g.reduce((s, v, q) => s + v.length * C[j][q], 0) / N]
    A[i * (k - 1) + j] = g.reduce((s, v, q) => s + v.length * (C[i][q] - ci) * (C[j][q] - cj), 0)
  }
  const { values, V } = eigenSymmetric(A, k - 1, true)
  const z = Array.from({ length: k - 1 }, (_, c) => b.reduce((s, x, r) => s + x * V![r * (k - 1) + c], 0))
  return bayesAnova(values, z, all.reduce((s, x) => s + (x - m) ** 2, 0), N)
}

const dummies = (codes: number[], k: number): Float64Array[] => Array.from({ length: k - 1 }, (_, j) => Float64Array.from(codes, (c) => (c === j + 1 ? 1 : 0)))
/** Cada termo testado depois dos outros (tipo II), com o erro do modelo completo. */
function linearTerms(y: Float64Array, parts: { name: string; X: Float64Array[]; inside?: number[] }[]): { terms: FTest[]; r2: number; full: NonNullable<ReturnType<typeof leastSquares>> } | null {
  const one = new Float64Array(y.length).fill(1)
  const solveWith = (use: number[]) => leastSquares([one, ...use.flatMap((i) => parts[i].X)], y)
  const all = parts.map((_, i) => i)
  const full = solveWith(all)
  if (!full) return null
  const df2 = y.length - 1 - parts.reduce((s, x) => s + x.X.length, 0)
  const m = avg(y)
  const total = y.reduce((s, v) => s + (v - m) ** 2, 0)
  const terms: FTest[] = []
  for (const i of all) {
    // Um efeito principal é testado sem a interação que o contém.
    const base = all.filter((j) => !parts[j].inside?.includes(i))
    const [big, small] = [solveWith(base), solveWith(base.filter((j) => j !== i))]
    if (!big || !small) return null
    const [ss, df1] = [small.rss - big.rss, parts[i].X.length]
    const stat = ss / df1 / (full.rss / df2)
    terms.push({ name: parts[i].name, stat, df1, df2, p: fUpperTail(stat, df1, df2), effect: ss / (ss + full.rss) })
  }
  return { terms, r2: 1 - full.rss / total, full }
}

/** Médias mais próximas das observadas que respeitam a ordem crescente. */
export function pava(m: ArrayLike<number>, n: ArrayLike<number>): { fit: number[]; levels: number } {
  const blocks: { sum: number; w: number; size: number }[] = []
  for (let i = 0; i < m.length; i++) {
    blocks.push({ sum: m[i] * n[i], w: n[i], size: 1 })
    while (blocks.length > 1) {
      const [a, b] = blocks.slice(-2)
      if (a.sum / a.w <= b.sum / b.w) break
      blocks.splice(-2, 2, { sum: a.sum + b.sum, w: a.w + b.w, size: a.size + b.size })
    }
  }
  return { fit: blocks.flatMap((b) => Array<number>(b.size).fill(b.sum / b.w)), levels: blocks.length }
}
const DRAWS = 100_000
function ordered(g: number[][], order: 'up' | 'down', within: number, df: number): Ordered {
  const sign = order === 'up' ? 1 : -1
  const n = g.map((v) => v.length)
  const m = g.map((v) => sign * avg(v))
  const N = n.reduce((a, b) => a + b, 0)
  const all = m.reduce((s, v, i) => s + v * n[i], 0) / N
  const { fit } = pava(m, n)
  const s2 = within / df
  const up = fit.reduce((s, v, i) => s + n[i] * (v - all) ** 2, 0) / s2
  const off = fit.reduce((s, v, i) => s + n[i] * (v - m[i]) ** 2, 0) / s2
  // Chance de cada número de degraus quando as médias são iguais, por sorteio.
  const share = new Float64Array(g.length + 1)
  const rng = new RRandom(123)
  const z = new Float64Array(g.length)
  for (let r = 0; r < DRAWS; r++) {
    for (let i = 0; i < z.length; i++) z[i] = Math.sqrt(-2 * Math.log(1 - rng.uniform())) * Math.cos(2 * Math.PI * rng.uniform()) / Math.sqrt(n[i])
    share[pava(z, n).levels] += 1 / DRAWS
  }
  const k = g.length
  const tail = (stat: number, parts: (level: number) => number) => (stat < 1e-12 ? 1 : share.reduce((s, w, l) => { const d = parts(l); return s + (l && d ? w * fUpperTail(stat / d, d, df) : 0) }, 0))
  return { order, means: fit.map((v) => sign * v), a: { stat: up, p: tail(up, (l) => l - 1) }, b: { stat: off, p: tail(off, (l) => k - l) } }
}

export const compare = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_spec, data, o: Asked<CompareOptions>): Compare {
    const at = (role: string) => o.variables.flatMap((v, i) => (v.role === role ? [i] : []))
    const [ys, [g], [h], cov] = [at('outcomes'), at('group'), at('second'), at('covariates')]
    if (!ys.length || g === undefined) throw new ModelError('variables', 'faltam variáveis')
    const rows = complete(data)
    const factor = (i: number) => {
      const seen = [...new Set(rows.map((r) => data[i][r]!))].sort((a, b) => a - b)
      return { names: seen.map((v) => o.variables[i].levels?.[v] ?? String(v)), codes: rows.map((r) => seen.indexOf(data[i][r]!)) }
    }
    const G = factor(g)
    const k = G.names.length
    if (k < 2) throw new ModelError('zeroVariance', o.variables[g].name)
    if (Array.from({ length: k }, (_, j) => G.codes.filter((c) => c === j).length).some((n) => n < 2)) throw new ModelError('smallGroup', o.variables[g].name)
    const H = h === undefined ? null : factor(h)
    const outcomes = ys.map((i): Compared => {
      const y = Float64Array.from(rows, (r) => data[i][r]!)
      const groups = Array.from({ length: k }, (_, j) => Array.from(y).filter((_v, r) => G.codes[r] === j))
      if (groups.every((v) => !variance(v))) throw new ModelError('zeroVariance', o.variables[i].name)
      const stats = groups.map((v, j) => describe(G.names[j], v))
      const centre = groups.map((v) => { const m = median(v); return v.map((x) => Math.abs(x - m)) })
      const spread = classicAnova(centre)
      const raw: Omit<Pair, 'holm'>[] = []
      for (let a = 0; a < k; a++) for (let b = 0; b < a; b++) raw.push({ a: G.names[a], b: G.names[b], ...pick(welch(groups[a], groups[b])) })
      const adjusted = holm(raw.map((x) => x.p))
      const out: Compared = {
        outcome: o.variables[i].name, groups: stats, pairs: raw.map((x, j) => ({ ...x, holm: adjusted[j] })),
        spread: { stat: spread.stat, df1: spread.df1, df2: spread.df2, p: spread.p },
      }
      if (H || cov.length) {
        const parts: { name: string; X: Float64Array[]; inside?: number[] }[] = [{ name: o.variables[g].name, X: dummies(G.codes, k) }]
        if (H) parts.push({ name: o.variables[h].name, X: dummies(H.codes, H.names.length) })
        for (const c of cov) parts.push({ name: o.variables[c].name, X: o.variables[c].levels ? dummies(factor(c).codes, factor(c).names.length) : [Float64Array.from(rows, (r) => data[c][r]!)] })
        const plain = parts.length
        if (H) parts.push({ name: `${o.variables[g].name} × ${o.variables[h].name}`, X: parts[0].X.flatMap((a) => parts[1].X.map((b) => a.map((v, r) => v * b[r]))), inside: [0, 1] })
        const fitted = linearTerms(y, parts)
        if (!fitted) throw new ModelError('singular', '')
        out.terms = fitted.terms
        out.r2 = fitted.r2
        // Média ajustada: os controles no valor médio, sem a interação.
        const base = leastSquares([new Float64Array(y.length).fill(1), ...parts.slice(0, plain).flatMap((x) => x.X)], y)!
        const rest = parts.slice(1, plain).flatMap((x) => x.X).reduce((s, x, j) => s + avg(x) * base.b[k + j], base.b[0])
        stats.forEach((s, j) => { s.adjusted = rest + (j ? base.b[j] : 0) })
        return out
      }
      const c = classicAnova(groups)
      if (k === 2) {
        const w = welch(groups[0], groups[1])
        const [n1, n2] = [groups[0].length, groups[1].length]
        // Hedges: tira o exagero do d em amostras pequenas. Intervalo pela aproximação normal.
        const j = 1 - 3 / (4 * (n1 + n2) - 9)
        const se = Math.sqrt((n1 + n2) / (n1 * n2) + w.effect ** 2 / (2 * (n1 + n2)))
        out.main = { stat: w.stat, df1: 1, df2: w.df, p: w.p, effect: w.effect * j, effectLow: (w.effect - 1.959963984540054 * se) * j, effectHigh: (w.effect + 1.959963984540054 * se) * j, bayes: bayesT(w.student, (n1 * n2) / (n1 + n2), n1 + n2 - 2) }
        out.ranks = mannWhitney(groups[0], groups[1])
      } else {
        const omega = Math.max(0, (c.between - c.df1 * (c.within / c.df2)) / (c.between + c.within + c.within / c.df2))
        out.main = { ...(groups.every((v) => variance(v) > 0) ? welchAnova(groups) : { stat: c.stat, df1: c.df1, df2: c.df2, p: c.p, pooled: true }), effect: omega, bayes: bayesGroups(groups) }
        out.ranks = kruskal(groups)
      }
      if (k > 2 && (o.order === 'up' || o.order === 'down') && c.within > 0) out.ordered = ordered(groups, o.order, c.within, c.df2)
      out.classic = { name: '', stat: c.stat, df1: c.df1, df2: c.df2, p: c.p, effect: c.between / (c.between + c.within) }
      return out
    })
    const result: Compare = { group: o.variables[g].name, ...(h === undefined ? {} : { second: o.variables[h].name }), covariates: cov.map((c) => o.variables[c].name), n: rows.length, excluded: data[0].length - rows.length, outcomes }
    if (ys.length > 1 && !H && !cov.length) result.manova = pillai(ys.map((i) => rows.map((r) => data[i][r]!)), G.codes, k)
    return result
  },
} satisfies DataCompute<CompareOptions, Compare>

const pick = ({ diff, stat, df, p, low, high, effect }: ReturnType<typeof welch>) => ({ diff, stat, df, p, low, high, effect })
function pillai(Y: number[][], codes: number[], k: number): Compare['manova'] {
  const [p, n] = [Y.length, codes.length]
  const T = new Float64Array(p * p)
  const B = new Float64Array(p * p)
  const means = Y.map((y) => ({ all: avg(y), own: Array.from({ length: k }, (_, j) => avg(y.filter((_v, r) => codes[r] === j))) }))
  const size = Array.from({ length: k }, (_, j) => codes.filter((c) => c === j).length)
  for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) {
    T[i * p + j] = Y[i].reduce((s, v, r) => s + (v - means[i].all) * (Y[j][r] - means[j].all), 0)
    B[i * p + j] = size.reduce((s, m, g) => s + m * (means[i].own[g] - means[i].all) * (means[j].own[g] - means[j].all), 0)
  }
  let stat = 0
  for (let j = 0; j < p; j++) {
    const x = solve(T, Float64Array.from({ length: p }, (_, i) => B[i * p + j]), p)
    if (!x) return undefined
    stat += x[j]
  }
  const s = Math.min(p, k - 1)
  const [m, q] = [(Math.abs(p - k + 1) - 1) / 2, (n - k - p - 1) / 2]
  const [df1, df2] = [s * (2 * m + s + 1), s * (2 * q + s + 1)]
  const f = ((stat / (s - stat)) * (2 * q + s + 1)) / (2 * m + s + 1)
  return { stat, f, df1, df2, p: fUpperTail(f, df1, df2) }
}

// ------------------------------------------------------------------ as mesmas pessoas, duas ou mais vezes
export interface Repeated {
  n: number
  excluded: number
  measures: GroupStat[]
  group?: { name: string; levels: string[]; sizes: number[]; /** Média de cada grupo em cada medida. */ means: number[][] }
  /** Tempo e, com grupos, a interação (se um grupo mudou mais que o outro) e a diferença geral entre eles. */
  tests: (FTest & { /** Valor-p com a correção de Greenhouse-Geisser. */ corrected: number })[]
  epsilon: number
  ranks: { stat: number; df?: number; p: number; effect: number }
  pairs: Pair[]
  /** Só com duas medidas e sem grupos. */
  bayes?: number
}
export const repeated = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_spec, data, o: Asked<DataOptions>): Repeated {
    const cols = o.variables.flatMap((v, i) => (v.role === 'measures' ? [i] : []))
    const g = o.variables.findIndex((v) => v.role === 'group')
    const k = cols.length
    if (k < 2) throw new ModelError('variables', 'faltam variáveis')
    const rows = complete(data)
    const Y = rows.map((r) => cols.map((c) => data[c][r]!))
    const n = Y.length
    const seen = g < 0 ? [0] : [...new Set(rows.map((r) => data[g][r]!))].sort((a, b) => a - b)
    const code = rows.map((r) => (g < 0 ? 0 : seen.indexOf(data[g][r]!)))
    const q = seen.length
    const size = seen.map((_, j) => code.filter((c) => c === j).length)
    if (n < q + 2 || size.some((x) => x < 2)) throw new ModelError('tooFewRows', '')
    // Contrastes ortonormais entre as medidas: o erro de cada um, dentro dos grupos.
    const C = Array.from({ length: k - 1 }, (_, j) => Array.from({ length: k }, (_v, i) => (i <= j ? 1 : i === j + 1 ? -(j + 1) : 0) / Math.sqrt((j + 1) * (j + 2))))
    const Z = Y.map((y) => C.map((c) => c.reduce((s, v, i) => s + v * y[i], 0)))
    const own = seen.map((_, j) => C.map((_c, i) => avg(Z.filter((_z, r) => code[r] === j).map((z) => z[i]))))
    const all = C.map((_, i) => avg(Z.map((z) => z[i])))
    const E = new Float64Array((k - 1) ** 2)
    Z.forEach((z, r) => { for (let i = 0; i < k - 1; i++) for (let j = 0; j < k - 1; j++) E[i * (k - 1) + j] += (z[i] - own[code[r]][i]) * (z[j] - own[code[r]][j]) })
    const trace = C.reduce((s, _c, i) => s + E[i * k], 0)
    if (!trace) throw new ModelError('zeroVariance', '')
    const epsilon = trace ** 2 / ((k - 1) * E.reduce((s, v) => s + v * v, 0))
    const df2 = (n - q) * (k - 1)
    const test = (name: string, ss: number, df1: number) => {
      const stat = ss / df1 / (trace / df2)
      return { name, stat, df1, df2, p: fUpperTail(stat, df1, df2), corrected: fUpperTail(stat, df1 * epsilon, df2 * epsilon), effect: ss / (ss + trace) }
    }
    const names = cols.map((c) => o.variables[c].name)
    const tests = [test('time', n * all.reduce((s, v) => s + v * v, 0), k - 1)]
    if (q > 1) tests.push(test('interaction', size.reduce((s, m, j) => s + m * own[j].reduce((x, v, i) => x + (v - all[i]) ** 2, 0), 0), (q - 1) * (k - 1)))
    const raw: Omit<Pair, 'holm'>[] = []
    for (let a = 0; a < k; a++) for (let b = 0; b < a; b++) {
      const d = Y.map((y) => y[a] - y[b])
      const [m, sd] = [avg(d), Math.sqrt(variance(d))]
      const se = sd / Math.sqrt(n)
      const e = studentCritical(0.05, n - 1) * se
      raw.push({ a: names[a], b: names[b], diff: m, stat: sd ? m / se : 0, df: n - 1, p: sd ? studentTwoTailed(m / se, n - 1) : 1, low: m - e, high: m + e, effect: sd ? m / sd : 0 })
    }
    const adjusted = holm(raw.map((x) => x.p))
    if (q > 1) {
      // Diferença geral entre os grupos: a média de cada pessoa em todas as medidas.
      const c = classicAnova(seen.map((_, j) => Y.filter((_y, r) => code[r] === j).map((y) => avg(y) * Math.sqrt(k))))
      tests.push({ name: 'between', stat: c.stat, df1: c.df1, df2: c.df2, p: c.p, corrected: c.p, effect: c.between / (c.between + c.within) })
    }
    return {
      n, excluded: data[0].length - n, measures: names.map((name, i) => describe(name, Y.map((y) => y[i]))),
      ...(q > 1 ? { group: { name: o.variables[g].name, levels: seen.map((v) => o.variables[g].levels?.[v] ?? String(v)), sizes: size, means: seen.map((_, j) => names.map((_n, i) => avg(Y.filter((_y, r) => code[r] === j).map((y) => y[i])))) } } : {}),
      tests, epsilon, ranks: k === 2 ? signedRank(Y.map((y) => y[1] - y[0])) : friedman(Y), pairs: raw.map((x, i) => ({ ...x, holm: adjusted[i] })),
      ...(k === 2 && q === 1 ? { bayes: bayesT(raw[0].stat, n, n - 1) } : {}),
    }
  },
} satisfies DataCompute<DataOptions, Repeated>
