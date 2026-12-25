import { chiSquareUpper, normalCdf } from '../core/distributions.ts'

/** Postos médios e a soma de t³ − t dos empates. */
export function ranks(v: ArrayLike<number>): { r: Float64Array; ties: number; groups: number[] } {
  const order = Array.from({ length: v.length }, (_, i) => i).sort((a, b) => v[a] - v[b])
  const r = new Float64Array(v.length)
  const groups: number[] = []
  let ties = 0
  for (let i = 0; i < order.length;) {
    let j = i
    while (j + 1 < order.length && v[order[j + 1]] === v[order[i]]) j++
    for (let k = i; k <= j; k++) r[order[k]] = (i + j) / 2 + 1
    const t = j - i + 1
    groups.push(t)
    ties += t ** 3 - t
    i = j + 1
  }
  return { r, ties, groups }
}
const twoSided = (z: number) => Math.min(1, 2 * normalCdf(-Math.abs(z)))

/** Mann-Whitney com correção de empates e de continuidade, como `wilcox.test(exact = FALSE)`. */
export function mannWhitney(a: number[], b: number[]): { stat: number; p: number; /** Correlação bisserial de postos. */ effect: number } {
  const { r, ties } = ranks([...a, ...b])
  const [m, n] = [a.length, b.length]
  const N = m + n
  const stat = a.reduce((s, _, i) => s + r[i], 0) - (m * (m + 1)) / 2
  const z = stat - (m * n) / 2
  const sd = Math.sqrt(((m * n) / 12) * (N + 1 - ties / (N * (N - 1))))
  return { stat, p: sd ? twoSided((z - Math.sign(z) * 0.5) / sd) : 1, effect: (2 * stat) / (m * n) - 1 }
}
/** Wilcoxon pareado, sem os pares iguais. */
export function signedRank(d: number[]): { stat: number; p: number; effect: number; used: number } {
  const x = d.filter((v) => v !== 0)
  const n = x.length
  if (!n) return { stat: 0, p: 1, effect: 0, used: 0 }
  const { r, ties } = ranks(x.map(Math.abs))
  const stat = x.reduce((s, v, i) => s + (v > 0 ? r[i] : 0), 0)
  const total = (n * (n + 1)) / 2
  const z = stat - total / 2
  const sd = Math.sqrt((n * (n + 1) * (2 * n + 1)) / 24 - ties / 48)
  return { stat, p: twoSided((z - Math.sign(z) * 0.5) / sd), effect: (2 * stat) / total - 1, used: n }
}
export function kruskal(groups: number[][]): { stat: number; df: number; p: number; effect: number } {
  const { r, ties } = ranks(groups.flat())
  const N = r.length
  let [i, s] = [0, 0]
  for (const g of groups) { let t = 0; for (let k = 0; k < g.length; k++) t += r[i++]; s += (t * t) / g.length }
  const stat = ((12 * s) / (N * (N + 1)) - 3 * (N + 1)) / (1 - ties / (N ** 3 - N))
  const df = groups.length - 1
  return { stat, df, p: chiSquareUpper(stat, df), effect: stat / (N - 1) }
}
/** `rows`: um caso por linha, uma medida por coluna. */
export function friedman(rows: number[][]): { stat: number; df: number; p: number; effect: number } {
  const [n, k] = [rows.length, rows[0].length]
  const sum = new Float64Array(k)
  let ties = 0
  for (const x of rows) { const q = ranks(x); ties += q.ties; q.r.forEach((v, j) => { sum[j] += v }) }
  const stat = (12 * sum.reduce((s, v) => s + (v - (n * (k + 1)) / 2) ** 2, 0)) / (n * k * (k + 1) - ties / (k - 1))
  return { stat, df: k - 1, p: chiSquareUpper(stat, k - 1), effect: stat / (n * (k - 1)) }
}
/** Tau-b de Kendall, com o teste normal que corrige empates, como `cor.test(exact = FALSE)`. */
export function kendall(x: ArrayLike<number>, y: ArrayLike<number>): { tau: number; p: number } {
  const n = x.length
  let s = 0
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) s += Math.sign(x[i] - x[j]) * Math.sign(y[i] - y[j])
  const [a, b] = [ranks(x).groups, ranks(y).groups]
  const sum = (g: number[], f: (t: number) => number) => g.reduce((q, t) => q + f(t), 0)
  const [T0, T1, T2] = [(n * (n - 1)) / 2, sum(a, (t) => (t * (t - 1)) / 2), sum(b, (t) => (t * (t - 1)) / 2)]
  const [v0, vt, vu] = [n * (n - 1) * (2 * n + 5), sum(a, (t) => t * (t - 1) * (2 * t + 5)), sum(b, (t) => t * (t - 1) * (2 * t + 5))]
  const v1 = sum(a, (t) => t * (t - 1)) * sum(b, (t) => t * (t - 1))
  const v2 = sum(a, (t) => t * (t - 1) * (t - 2)) * sum(b, (t) => t * (t - 1) * (t - 2))
  const sd = Math.sqrt((v0 - vt - vu) / 18 + v1 / (2 * n * (n - 1)) + v2 / (9 * n * (n - 1) * (n - 2)))
  return { tau: s / Math.sqrt((T0 - T1) * (T0 - T2)), p: twoSided(s / sd) }
}
/** Correção de Holm. */
export function holm(p: number[]): number[] {
  const order = p.map((_, i) => i).sort((a, b) => p[a] - p[b])
  const out = [...p]
  let top = 0
  order.forEach((i, k) => { top = Math.max(top, Math.min(1, p[i] * (p.length - k))); out[i] = top })
  return out
}
