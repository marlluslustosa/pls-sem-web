import { chiSquareUpper } from '../core/distributions.ts'
import { ModelError } from '../core/model.ts'
import { median } from './compare.ts'
import { kendall } from './ranks.ts'
import type { Asked, DataCompute, DataOptions } from './types.ts'

export interface SeriesOptions extends DataOptions {
  /** 0 ou 1: sem estação. 12 para meses, 4 para trimestres. */
  period: number
  ahead: number
}
export interface Series {
  name: string; n: number; period: number
  values: number[]
  trend: { tau: number; p: number; /** Mudança típica por passo (Sen). */ slope: number }
  acf: number[]
  smoothing: { alpha: number; beta: number; gamma?: number }
  fitted: (number | null)[]
  /** Erro médio, em unidades e em porcentagem. */
  error: { mae: number; mape?: number; /** Erro de quem repetisse o último valor (ou o da estação anterior). */ naive: number }
  left: { stat: number; df: number; p: number }
  forecast: { value: number; low: number; high: number }[]
}
export const autocorrelation = (x: number[], most: number): number[] => {
  const m = x.reduce((a, b) => a + b, 0) / x.length
  const v = x.reduce((s, a) => s + (a - m) ** 2, 0)
  return Array.from({ length: most }, (_, l) => x.slice(l + 1).reduce((s, a, i) => s + (a - m) * (x[i] - m), 0) / v)
}
/** Holt-Winters aditivo, com os pontos de partida do R. */
export function holtWinters(x: number[], f: number, [alpha, beta, gamma]: number[]) {
  const season = new Array<number>(Math.max(1, f)).fill(0)
  let [level, slope, first] = [x[1], x[1] - x[0], 2]
  if (f > 1) {
    const two = x.slice(0, 2 * f)
    const half = Math.floor(f / 2)
    const mid = two.map((_, i) => { if (i < half || i > 2 * f - 1 - half) return NaN; let s = 0; for (let k = -half; k <= half; k++) s += two[i + k] * (f % 2 === 0 && Math.abs(k) === half ? 0.5 : 1); return s / f })
    const own = season.map((_, k) => { const v = [k, k + f].filter((i) => !Number.isNaN(mid[i])).map((i) => two[i] - mid[i]); return v.reduce((a, b) => a + b, 0) / v.length })
    const mean = own.reduce((a, b) => a + b, 0) / f
    own.forEach((v, k) => { season[k] = v - mean })
    const y = mid.filter((v) => !Number.isNaN(v))
    const [mx, my] = [(y.length + 1) / 2, y.reduce((a, b) => a + b, 0) / y.length]
    slope = y.reduce((s, v, i) => s + (i + 1 - mx) * (v - my), 0) / y.reduce((s, _, i) => s + (i + 1 - mx) ** 2, 0)
    level = my - slope * mx
    first = f
  }
  const fitted: (number | null)[] = new Array<number | null>(first).fill(null)
  const residuals: number[] = []
  for (let i = first; i < x.length; i++) {
    const s = f > 1 ? season[i % f] : 0
    const hat = level + slope + s
    fitted.push(hat)
    residuals.push(x[i] - hat)
    const next = alpha * (x[i] - s) + (1 - alpha) * (level + slope)
    slope = beta * (next - level) + (1 - beta) * slope
    level = next
    if (f > 1) season[i % f] = gamma * (x[i] - level) + (1 - gamma) * s
  }
  return { fitted, residuals, level, slope, season, sse: residuals.reduce((s, r) => s + r * r, 0) }
}
/** Nelder-Mead dentro da caixa [0, 1]. */
function minimize(f: (x: number[]) => number, start: number[]): number[] {
  const clip = (x: number[]) => x.map((v) => Math.min(1, Math.max(0, v)))
  const q = start.length
  let S = [start, ...start.map((_, i) => start.map((v, j) => (i === j ? (v > 0.5 ? v - 0.25 : v + 0.25) : v)))].map((x) => ({ x, f: f(x) }))
  for (let it = 0; it < 800; it++) {
    S = S.sort((a, b) => a.f - b.f)
    if (Math.max(...S.slice(1).flatMap((s) => s.x.map((v, j) => Math.abs(v - S[0].x[j])))) < 1e-10) break
    const c = start.map((_, j) => S.slice(0, q).reduce((s, v) => s + v.x[j], 0) / q)
    const at = (k: number) => { const x = clip(c.map((v, j) => v + k * (v - S[q].x[j]))); return { x, f: f(x) } }
    const r = at(1)
    if (r.f < S[0].f) { const e = at(2); S[q] = e.f < r.f ? e : r } else if (r.f < S[q - 1].f) S[q] = r
    else { const k = at(r.f < S[q].f ? 0.5 : -0.5); if (k.f < Math.min(r.f, S[q].f)) S[q] = k; else S = S.map((s, i) => { if (!i) return s; const x = s.x.map((v, j) => (v + S[0].x[j]) / 2); return { x, f: f(x) } }) }
  }
  return S.sort((a, b) => a.f - b.f)[0].x
}
export const series = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_spec, data, o: Asked<SeriesOptions>): Series {
    const column = data[0]
    // Só um buraco no começo ou no fim pode ser cortado sem mudar a ordem do tempo.
    const [from, to] = [column.findIndex((v) => v !== null), column.findLastIndex((v) => v !== null)]
    const x = column.slice(Math.max(0, from), to + 1)
    if (x.some((v) => v === null)) throw new ModelError('gaps', o.variables[0].name)
    const y = x as number[]
    const f = o.period > 1 ? o.period : 0
    if (y.length < Math.max(8, 2 * f + 3)) throw new ModelError('tooFewRows', '')
    if (y.every((v) => v === y[0])) throw new ModelError('zeroVariance', '')
    const loss = (p: number[]) => holtWinters(y, f, [p[0], p[1], p[2] ?? 0]).sse
    let best = { x: [0.3, 0.1, 0.1].slice(0, f ? 3 : 2), f: Infinity }
    for (const a of [0.1, 0.3, 0.6, 0.9]) for (const b of [0.02, 0.2, 0.6]) for (const c of f ? [0.1, 0.5] : [0]) { const s = minimize(loss, f ? [a, b, c] : [a, b]); const v = loss(s); if (v < best.f * (1 - 1e-9)) best = { x: s, f: v } }
    const [alpha, beta, gamma = 0] = best.x
    const m = holtWinters(y, f, [alpha, beta, gamma])
    const mean = m.residuals.reduce((a, b) => a + b, 0) / m.residuals.length
    const v = m.residuals.reduce((s, r) => s + (r - mean) ** 2, 0) / (m.residuals.length - 1)
    let grow = 1
    const forecast = Array.from({ length: o.ahead }, (_, h) => {
      if (h) grow += (alpha * (1 + h * beta) + (f && h % f === 0 ? gamma * (1 - alpha) : 0)) ** 2
      const value = m.level + (h + 1) * m.slope + (f ? m.season[(y.length + h) % f] : 0)
      const e = 1.959963984540054 * Math.sqrt(v * grow)
      return { value, low: value - e, high: value + e }
    })
    const slopes: number[] = []
    for (let i = 0; i < y.length; i++) for (let j = 0; j < i; j++) slopes.push((y[i] - y[j]) / (i - j))
    const lag = Math.min(f ? 2 * f : 10, Math.floor(y.length / 5))
    const r = autocorrelation(m.residuals, lag)
    const stat = m.residuals.length * (m.residuals.length + 2) * r.reduce((s, a, i) => s + (a * a) / (m.residuals.length - i - 1), 0)
    const used = m.fitted.flatMap((h, i) => (h === null ? [] : [i]))
    const off = (g: (i: number) => number) => used.reduce((s, i) => s + g(i), 0) / used.length
    const k = kendall(y.map((_, i) => i), y)
    return {
      name: o.variables[0].name, n: y.length, period: f, values: y, trend: { tau: k.tau, p: k.p, slope: median(slopes) }, acf: autocorrelation(y, Math.min(f ? 2 * f : 10, y.length - 1)),
      smoothing: { alpha, beta, ...(f ? { gamma } : {}) }, fitted: m.fitted,
      error: { mae: off((i) => Math.abs(y[i] - m.fitted[i]!)), ...(y.every((q) => q > 0) ? { mape: off((i) => Math.abs(y[i] - m.fitted[i]!) / y[i]) } : {}), naive: off((i) => Math.abs(y[i] - y[i - (f || 1)])) },
      left: { stat, df: lag, p: chiSquareUpper(stat, lag) }, forecast,
    }
  },
} satisfies DataCompute<SeriesOptions, Series>
