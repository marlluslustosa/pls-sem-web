import { chiSquareUpper, studentCritical, studentTwoTailed } from '../core/distributions.ts'
import { ModelError } from '../core/model.ts'
import { leastSquares } from './fit.ts'
import { complete, type Asked, type DataCompute, type DataOptions } from './types.ts'

export interface MetaOptions extends DataOptions { kind: 'effect' | 'r' }
export interface Study { name: string; y: number; se: number; low: number; high: number; weight: number }
export interface Pooled { value: number; se: number; low: number; high: number; p: number }
export interface Meta {
  kind: MetaOptions['kind']; effect: string; k: number; excluded: number
  studies: Study[]
  random: Pooled; fixed: Pooled
  /** Onde deve cair o efeito de um estudo novo. */
  prediction?: [number, number]
  q: { stat: number; df: number; p: number }
  tau2: number; i2: number
  /** Assimetria do funil: pequenos estudos com efeitos maiores. */
  egger?: { intercept: number; t: number; p: number }
  /** Resultado sem cada um dos estudos. */
  without: { name: string; value: number; p: number }[]
}
const Z = 1.959963984540054
const sum = (v: number[]) => v.reduce((a, b) => a + b, 0)
/** Variância entre estudos por máxima verossimilhança restrita. */
export function reml(y: number[], v: number[]): number {
  const m = sum(y) / y.length
  let t = Math.max(0, sum(y.map((x) => (x - m) ** 2)) / (y.length - 1) - sum(v) / v.length)
  for (let i = 0; i < 1000; i++) {
    const w = v.map((x) => 1 / (x + t))
    const W = sum(w)
    const mu = sum(w.map((x, j) => x * y[j])) / W
    const w2 = sum(w.map((x) => x * x))
    // Passo de Fisher sobre a verossimilhança restrita.
    const [score, info] = [sum(w.map((x, j) => (x * (y[j] - mu)) ** 2)) - W + w2 / W, w2 - (2 * sum(w.map((x) => x ** 3))) / W + (w2 / W) ** 2]
    const next = Math.max(0, t + score / info)
    if (Math.abs(next - t) < 1e-13 * (1 + t)) return next
    t = next
  }
  return t
}
function pool(y: number[], v: number[]) {
  const k = y.length
  const t = reml(y, v)
  const w = v.map((x) => 1 / (x + t))
  const value = sum(w.map((x, i) => x * y[i])) / sum(w)
  // Hartung-Knapp: considera que a variação entre os estudos também foi estimada.
  const se = Math.sqrt(sum(w.map((x, i) => x * (y[i] - value) ** 2)) / ((k - 1) * sum(w)))
  const c = studentCritical(0.05, k - 1) * se
  return { t, w, random: { value, se, low: value - c, high: value + c, p: studentTwoTailed(value / se, k - 1) } }
}
export const meta = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_spec, data, o: Asked<MetaOptions>): Meta {
    const at = (role: string) => o.variables.findIndex((v) => v.role === role)
    const [e, s, name] = [at('effect'), at('precision'), at('study')]
    if (e < 0 || s < 0) throw new ModelError('variables', 'faltam variáveis')
    const r = o.kind === 'r'
    const rows = complete(data, [e, s]).filter((i) => (r ? Math.abs(data[e][i]!) < 1 && data[s][i]! > 3 : data[s][i]! > 0))
    const k = rows.length
    if (k < 3) throw new ModelError('tooFewRows', '')
    const y = rows.map((i) => (r ? Math.atanh(data[e][i]!) : data[e][i]!))
    const v = rows.map((i) => (r ? 1 / (data[s][i]! - 3) : data[s][i]! ** 2))
    const main = pool(y, v)
    const w = v.map((x) => 1 / x)
    const W = sum(w)
    const mu = sum(w.map((x, i) => x * y[i])) / W
    const q = sum(w.map((x, i) => x * (y[i] - mu) ** 2))
    const typical = ((k - 1) * W) / (W * W - sum(w.map((x) => x * x)))
    const names = rows.map((i) => (name < 0 ? String(i + 1) : data[name][i] === null ? String(i + 1) : (o.variables[name].levels?.[data[name][i]!] ?? String(data[name][i]))))
    const se = v.map(Math.sqrt)
    const back = (x: number) => (r ? Math.tanh(x) : x)
    const show = (p: Pooled): Pooled => ({ ...p, value: back(p.value), low: back(p.low), high: back(p.high) })
    const total = sum(main.w)
    const spread = k > 2 ? studentCritical(0.05, k - 1) * Math.sqrt(main.t + main.random.se ** 2) : 0
    // Egger: o efeito dividido pelo erro contra a precisão.
    const E = leastSquares([new Float64Array(k).fill(1), Float64Array.from(se, (x) => 1 / x)], Float64Array.from(y, (x, i) => x / se[i]))
    const [a, sa] = E && k > 3 ? [E.b[0], Math.sqrt(E.V[0])] : [0, 0]
    const fixedSe = 1 / Math.sqrt(W)
    return {
      kind: o.kind, effect: o.variables[e].name, k, excluded: data[0].length - k,
      studies: y.map((x, i) => ({ name: names[i], y: back(x), se: se[i], low: back(x - Z * se[i]), high: back(x + Z * se[i]), weight: main.w[i] / total })),
      random: show(main.random), fixed: show({ value: mu, se: fixedSe, low: mu - Z * fixedSe, high: mu + Z * fixedSe, p: chiSquareUpper((mu / fixedSe) ** 2, 1) }),
      prediction: [back(main.random.value - spread), back(main.random.value + spread)],
      q: { stat: q, df: k - 1, p: chiSquareUpper(q, k - 1) }, tau2: main.t, i2: main.t / (main.t + typical),
      ...(sa ? { egger: { intercept: a, t: a / sa, p: studentTwoTailed(a / sa, k - 2) } } : {}),
      without: k > 3 ? y.map((_, i) => { const p = pool(y.filter((_v, j) => j !== i), v.filter((_v, j) => j !== i)).random; return { name: names[i], value: back(p.value), p: p.p } }) : [],
    }
  },
} satisfies DataCompute<MetaOptions, Meta>
