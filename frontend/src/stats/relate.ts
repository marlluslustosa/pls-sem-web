import { chiSquareUpper, fUpperTail, logGamma, studentTwoTailed } from '../core/distributions.ts'
import { ModelError } from '../core/model.ts'
import { RRandom } from '../core/rng.ts'
import { bayesR } from './bayes.ts'
import { leastSquares } from './fit.ts'
import { holm, kendall, ranks } from './ranks.ts'
import { complete, type Asked, type DataCompute, type DataOptions } from './types.ts'

export interface RelateOptions extends DataOptions { method: 'pearson' | 'spearman' | 'kendall' }
export interface Link { a: string; b: string; r: number; n: number; p: number; holm: number; low?: number; high?: number; bayes?: number }
export interface Relate { method: RelateOptions['method']; variables: string[]; controls: string[]; links: Link[]; n: number }

export function pearson(x: ArrayLike<number>, y: ArrayLike<number>): number {
  const n = x.length
  let [mx, my, a, b, c] = [0, 0, 0, 0, 0]
  for (let i = 0; i < n; i++) { mx += x[i] / n; my += y[i] / n }
  for (let i = 0; i < n; i++) { a += (x[i] - mx) * (y[i] - my); b += (x[i] - mx) ** 2; c += (y[i] - my) ** 2 }
  return a / Math.sqrt(b * c)
}
export const relate = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_spec, data, o: Asked<RelateOptions>): Relate {
    const at = (role: string) => o.variables.flatMap((v, i) => (v.role === role ? [i] : []))
    const [xs, zs] = [at('columns'), at('controls')]
    if (xs.length < 2) throw new ModelError('variables', 'faltam variáveis')
    const links: Omit<Link, 'holm'>[] = []
    for (let i = 1; i < xs.length; i++) for (let j = 0; j < i; j++) {
      // Cada par usa todos os casos que o responderam.
      const rows = complete(data, [xs[i], xs[j], ...zs])
      const n = rows.length
      const own = (c: number) => { const v = Float64Array.from(rows, (r) => data[c][r]!); return o.method === 'spearman' ? ranks(v).r : v }
      let [x, y] = [own(xs[j]), own(xs[i])]
      const names = { a: o.variables[xs[j]].name, b: o.variables[xs[i]].name, n }
      if (n < 4 + zs.length) throw new ModelError('tooFewRows', '')
      if ([x, y].some((v) => v.every((q) => q === v[0]))) throw new ModelError('zeroVariance', '')
      if (o.method === 'kendall') { const k = kendall(x, y); links.push({ ...names, r: k.tau, p: k.p }); continue }
      if (zs.length) {
        const Z = [new Float64Array(n).fill(1), ...zs.map(own)]
        const [a, b] = [leastSquares(Z, x), leastSquares(Z, y)]
        if (!a || !b) throw new ModelError('singular', '')
        ;[x, y] = [a.e, b.e]
      }
      const r = Math.max(-1, Math.min(1, pearson(x, y)))
      const free = n - 2 - zs.length
      const z = Math.atanh(r)
      const se = Math.sqrt((o.method === 'spearman' ? 1 + (r * r) / 2 : 1) / (free - 1)) * 1.959963984540054
      links.push({ ...names, r, p: Math.abs(r) === 1 ? 0 : studentTwoTailed(r * Math.sqrt(free / (1 - r * r)), free), low: Math.tanh(z - se), high: Math.tanh(z + se), ...(o.method === 'pearson' && !zs.length && Math.abs(r) < 1 ? { bayes: bayesR(r, n) } : {}) })
    }
    const adjusted = holm(links.map((l) => l.p))
    return { method: o.method, variables: xs.map((i) => o.variables[i].name), controls: zs.map((i) => o.variables[i].name), links: links.map((l, i) => ({ ...l, holm: adjusted[i] })), n: data[0].length }
  },
} satisfies DataCompute<RelateOptions, Relate>

// ------------------------------------------------------------------ duas categorias
export interface CrosstabOptions extends DataOptions { seed: number }
export interface Crosstab {
  row: string; column: string
  rows: string[]; columns: string[]
  counts: number[][]
  /** Resíduo ajustado: além de ±2, a combinação foge do acaso. */
  residuals: number[][]
  n: number; excluded: number
  stat: number; df: number; p: number
  /** Quantas casas (0 a 1) têm menos de 5 casos esperados. */
  small: number
  exact?: { p: number; simulated: number }
  v: number
  odds?: { value: number; low: number; high: number }
}
const pearsonChi = (N: number[][], R: number[], C: number[], n: number) => N.reduce((s, x, i) => s + x.reduce((q, v, j) => { const e = (R[i] * C[j]) / n; return q + (v - e) ** 2 / e }, 0), 0)
/** Fisher bilateral em uma tabela 2 × 2: soma as tabelas tão ou mais raras que a observada. */
export function fisher([[a, b], [c, d]]: number[][]): number {
  const [r, s, k] = [a + b, c + d, a + c]
  const f = (n: number) => logGamma(n + 1)
  const p = (x: number) => Math.exp(f(r) + f(s) + f(k) + f(b + d) - f(r + s) - f(x) - f(r - x) - f(k - x) - f(s - k + x))
  const own = p(a) * (1 + 1e-7)
  let sum = 0
  for (let x = Math.max(0, k - s); x <= Math.min(r, k); x++) if (p(x) <= own) sum += p(x)
  return Math.min(1, sum)
}
export const crosstab = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_spec, data, o: Asked<CrosstabOptions>): Crosstab {
    if (o.variables.length < 2) throw new ModelError('variables', 'faltam variáveis')
    const used = complete(data, [0, 1])
    const factor = (i: number) => {
      const seen = [...new Set(used.map((r) => data[i][r]!))].sort((a, b) => a - b)
      return { names: seen.map((v) => o.variables[i].levels?.[v] ?? String(v)), codes: used.map((r) => seen.indexOf(data[i][r]!)) }
    }
    const [A, B] = [factor(0), factor(1)]
    const [k, m, n] = [A.names.length, B.names.length, used.length]
    if (k < 2 || m < 2) throw new ModelError('zeroVariance', '')
    const tally = (b: ArrayLike<number>) => { const N = Array.from({ length: k }, () => new Array<number>(m).fill(0)); A.codes.forEach((a, i) => { N[a][b[i]]++ }); return N }
    const N = tally(B.codes)
    const R = N.map((x) => x.reduce((s, v) => s + v, 0))
    const C = B.names.map((_, j) => N.reduce((s, x) => s + x[j], 0))
    const stat = pearsonChi(N, R, C, n)
    const df = (k - 1) * (m - 1)
    const small = N.reduce((s, _, i) => s + C.filter((c) => (R[i] * c) / n < 5).length, 0) / (k * m)
    const out: Crosstab = {
      row: o.variables[0].name, column: o.variables[1].name, rows: A.names, columns: B.names, counts: N, n, excluded: data[0].length - n, stat, df, p: chiSquareUpper(stat, df), small,
      residuals: N.map((x, i) => x.map((v, j) => { const e = (R[i] * C[j]) / n; return (v - e) / Math.sqrt(e * (1 - R[i] / n) * (1 - C[j] / n)) })),
      v: Math.sqrt(stat / (n * (Math.min(k, m) - 1))),
    }
    if (k === 2 && m === 2) {
      out.exact = { p: fisher(N), simulated: 0 }
      const h = N.flat().some((v) => !v) ? 0.5 : 0
      const [a, b, c, d] = N.flat().map((v) => v + h)
      const [value, se] = [(a * d) / (b * c), 1.959963984540054 * Math.sqrt(1 / a + 1 / b + 1 / c + 1 / d)]
      out.odds = { value, low: value * Math.exp(-se), high: value * Math.exp(se) }
    } else if (small > 0.2) {
      // Embaralha uma coluna: mostra o que o acaso faria com os mesmos totais.
      const [random, times] = [new RRandom(o.seed), 10000]
      let hits = 0
      for (let i = 0; i < times; i++) { const s = random.permutation(n); if (pearsonChi(tally(s.map((x) => B.codes[x])), R, C, n) >= stat - 1e-9) hits++ }
      out.exact = { p: (hits + 1) / (times + 1), simulated: times }
    }
    return out
  },
} satisfies DataCompute<CrosstabOptions, Crosstab>

// ------------------------------------------------------------------ medidas ou avaliadores concordam?
export interface AgreementOptions extends DataOptions { scale: 'number' | 'category' | 'order' }
export interface Icc { type: string; value: number; low: number; high: number; f: number; df1: number; df2: number; p: number }
export interface Agreement {
  raters: string[]; n: number; excluded: number
  icc?: Icc[]
  bland?: { bias: number; low: number; high: number; points: { x: number; y: number }[]; outside: number; /** Correlação entre a diferença e a média: o erro cresce com a medida? */ slope: number; slopeP: number }
  kappa?: { value: number; low: number; high: number; p: number; weighted: boolean; fleiss: boolean; observed: number; levels: string[]; /** Tabela, só com dois avaliadores. */ table?: number[][] }
}
/** Valor de F deixado por uma cauda superior `p`. */
export function fCritical(p: number, a: number, b: number): number {
  let [lo, hi] = [0, 2]
  while (fUpperTail(hi, a, b) > p) hi *= 2
  for (let i = 0; i < 200 && hi - lo > 1e-13 * hi; i++) { const m = (lo + hi) / 2; if (fUpperTail(m, a, b) > p) lo = m; else hi = m }
  return (lo + hi) / 2
}
export function intraclass(Y: number[][]): Icc[] {
  const [n, k] = [Y.length, Y[0].length]
  const all = Y.flat().reduce((a, b) => a + b, 0) / (n * k)
  const rows = Y.map((y) => y.reduce((a, b) => a + b, 0) / k)
  const cols = Y[0].map((_, j) => Y.reduce((s, y) => s + y[j], 0) / n)
  const sr = k * rows.reduce((s, m) => s + (m - all) ** 2, 0)
  const sc = n * cols.reduce((s, m) => s + (m - all) ** 2, 0)
  const st = Y.flat().reduce((s, v) => s + (v - all) ** 2, 0)
  const [R, C, E, W] = [sr / (n - 1), sc / (k - 1), (st - sr - sc) / ((n - 1) * (k - 1)), (st - sr) / (n * (k - 1))]
  const q = 0.025
  const one = (() => { const f = R / W, [d1, d2] = [n - 1, n * (k - 1)]; const [L, U] = [f / fCritical(q, d1, d2), f * fCritical(q, d2, d1)]; return { f, df1: d1, df2: d2, p: fUpperTail(f, d1, d2), L, U } })()
  const three = (() => { const f = R / E, [d1, d2] = [n - 1, (n - 1) * (k - 1)]; const [L, U] = [f / fCritical(q, d1, d2), f * fCritical(q, d2, d1)]; return { f, df1: d1, df2: d2, p: fUpperTail(f, d1, d2), L, U } })()
  const two = (R - E) / (R + (k - 1) * E + (k * (C - E)) / n)
  const Fj = C / E
  const v = ((k - 1) * (n - 1) * (k * two * Fj + n * (1 + (k - 1) * two) - k * two) ** 2) / ((n - 1) * k * k * two * two * Fj * Fj + (n * (1 + (k - 1) * two) - k * two) ** 2)
  const [hi, lo] = [fCritical(q, n - 1, v), fCritical(q, v, n - 1)]
  const low2 = (n * (R - hi * E)) / (hi * (k * C + (k * n - k - n) * E) + n * R)
  const high2 = (n * (lo * R - E)) / (k * C + (k * n - k - n) * E + n * lo * R)
  const up = (r: number) => (r * k) / (1 + r * (k - 1))
  const base = (x: typeof one) => ({ f: x.f, df1: x.df1, df2: x.df2, p: x.p })
  const s1 = { ...base(one), value: (R - W) / (R + (k - 1) * W), low: (one.L - 1) / (one.L + k - 1), high: (one.U - 1) / (one.U + k - 1) }
  const s2 = { ...base(three), value: two, low: low2, high: high2 }
  const s3 = { ...base(three), value: (R - E) / (R + (k - 1) * E), low: (three.L - 1) / (three.L + k - 1), high: (three.U - 1) / (three.U + k - 1) }
  return [
    { type: 'ICC1', ...s1 }, { type: 'ICC2', ...s2 }, { type: 'ICC3', ...s3 },
    { type: 'ICC1k', ...s1, value: (R - W) / R, low: 1 - 1 / one.L, high: 1 - 1 / one.U },
    { type: 'ICC2k', ...s2, value: (R - E) / (R + (C - E) / n), low: up(low2), high: up(high2) },
    { type: 'ICC3k', ...s3, value: (R - E) / R, low: 1 - 1 / three.L, high: 1 - 1 / three.U },
  ]
}
export const agreement = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_spec, data, o: Asked<AgreementOptions>): Agreement {
    const k = o.variables.length
    if (k < 2) throw new ModelError('variables', 'faltam variáveis')
    const rows = complete(data)
    const n = rows.length
    if (n < 5) throw new ModelError('tooFewRows', '')
    const out: Agreement = { raters: o.variables.map((v) => v.name), n, excluded: data[0].length - n }
    if (o.scale === 'number' && o.variables.every((v) => !v.levels)) {
      const Y = rows.map((r) => data.map((c) => c[r]!))
      if (Y.every((y) => y.every((v) => v === Y[0][0]))) throw new ModelError('zeroVariance', '')
      out.icc = intraclass(Y)
      if (k === 2) {
        const points = Y.map(([a, b]) => ({ x: (a + b) / 2, y: a - b }))
        const bias = points.reduce((s, p) => s + p.y, 0) / n
        const sd = Math.sqrt(points.reduce((s, p) => s + (p.y - bias) ** 2, 0) / (n - 1))
        const [low, high] = [bias - 1.959963984540054 * sd, bias + 1.959963984540054 * sd]
        const slope = sd ? pearson(points.map((p) => p.x), points.map((p) => p.y)) : 0
        out.bland = { bias, low, high, points, outside: points.filter((p) => p.y < low || p.y > high).length, slope, slopeP: Math.abs(slope) < 1 ? studentTwoTailed(slope * Math.sqrt((n - 2) / (1 - slope * slope)), n - 2) : 0 }
      }
      return out
    }
    // As categorias são comparadas pelo nome: cada coluna pode ter só parte delas.
    const label = (c: number, r: number) => o.variables[c].levels?.[data[c][r]!] ?? String(data[c][r])
    const Y = rows.map((r) => data.map((_, c) => label(c, r)))
    const names = [...new Set(Y.flat())]
    const levels = names.every((v) => Number.isFinite(Number(v))) ? names.sort((a, b) => Number(a) - Number(b)) : names.sort((a, b) => a.localeCompare(b))
    const m = levels.length
    if (m < 2) throw new ModelError('zeroVariance', '')
    if (k === 2) {
      const T = levels.map((a) => levels.map((b) => Y.filter((y) => y[0] === a && y[1] === b).length))
      const weighted = o.scale === 'order' && m > 2
      const w = (i: number, j: number) => (weighted ? 1 - ((i - j) / (m - 1)) ** 2 : i === j ? 1 : 0)
      const P = T.map((x) => x.map((v) => v / n))
      const [a, b] = [P.map((x) => x.reduce((s, v) => s + v, 0)), levels.map((_, j) => P.reduce((s, x) => s + x[j], 0))]
      const sum = (f: (i: number, j: number) => number) => levels.reduce((s, _, i) => s + levels.reduce((q, _v, j) => q + f(i, j), 0), 0)
      const [po, pe] = [sum((i, j) => w(i, j) * P[i][j]), sum((i, j) => w(i, j) * a[i] * b[j])]
      const value = (po - pe) / (1 - pe)
      const [wa, wb] = [levels.map((_, i) => levels.reduce((s, _v, j) => s + w(i, j) * b[j], 0)), levels.map((_, j) => levels.reduce((s, _v, i) => s + w(i, j) * a[i], 0))]
      const se = Math.sqrt(Math.max(0, sum((i, j) => P[i][j] * (w(i, j) - (wa[i] + wb[j]) * (1 - value)) ** 2) - (value - pe * (1 - value)) ** 2) / n) / (1 - pe)
      const zero = Math.sqrt(Math.max(0, sum((i, j) => a[i] * b[j] * (w(i, j) - (wa[i] + wb[j])) ** 2) - pe * pe) / n) / (1 - pe)
      out.kappa = { value, low: value - 1.959963984540054 * se, high: Math.min(1, value + 1.959963984540054 * se), p: chiSquareUpper((value / zero) ** 2, 1), weighted, fleiss: false, observed: levels.reduce((s, _, i) => s + P[i][i], 0), levels, table: T }
    } else {
      const N = Y.map((y) => levels.map((l) => y.filter((v) => v === l).length))
      const p = levels.map((_, j) => N.reduce((s, x) => s + x[j], 0) / (n * k))
      const po = N.reduce((s, x) => s + (x.reduce((q, v) => q + v * v, 0) - k) / (k * (k - 1)), 0) / n
      const pe = p.reduce((s, v) => s + v * v, 0)
      const value = (po - pe) / (1 - pe)
      const q = p.reduce((s, v) => s + v * (1 - v), 0)
      const se = Math.sqrt((2 / (q * q * n * k * (k - 1))) * (q * q - p.reduce((s, v) => s + v * (1 - v) * (1 - 2 * v), 0)))
      out.kappa = { value, low: value - 1.959963984540054 * se, high: Math.min(1, value + 1.959963984540054 * se), p: chiSquareUpper((value / se) ** 2, 1), weighted: false, fleiss: true, observed: po, levels }
    }
    return out
  },
} satisfies DataCompute<AgreementOptions, Agreement>
