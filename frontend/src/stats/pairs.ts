import { chiSquareUpper, fUpperTail, normalCdf } from '../core/distributions.ts'
import { implied } from '../core/covariance.ts'
import { ModelError } from '../core/model.ts'
import { builder, fitted, saturate, type Fitted } from '../core/momentFit.ts'
import { moments } from '../core/sem.ts'
import { solve } from '../core/linalg.ts'
import { inference, leastSquares } from './fit.ts'
import { complete, type Asked, type DataCompute, type DataOptions } from './types.ts'

export interface Coefficient { b: number; se: number; p: number; low: number; high: number }

// ------------------------------------------------------------ duas medidas que combinam (superfície de resposta)
export type SurfaceOptions = DataOptions
export interface Surface {
  outcome: string; x: string; y: string; covariates: string[]; n: number; excluded: number
  centre: number; spread: number
  /** x, y, x², xy e y², com x e y centrados no mesmo ponto. */
  terms: Coefficient[]; intercept: number
  /** Linha da igualdade (a1, a2), da diferença (a3, a4) e desvio do topo (a5). */
  shape: Coefficient[]
  linear: number; full: number
  /** O que a curva acrescenta à reta. */
  gain: { stat: number; df1: number; df2: number; p: number }
  /** Pessoas com x maior, parecido e menor que y (meio desvio-padrão). */
  sides: [number, number, number]
  verdict: 'match' | 'mismatch' | 'shifted' | 'line' | 'curve' | 'none'
}
export const surface = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_s, data, o: Asked<SurfaceOptions>): Surface {
    const at = (role: string) => o.variables.flatMap((v, i) => (v.role === role ? [i] : []))
    const [[z], [a], [b], cov] = [at('outcome'), at('first'), at('second'), at('covariates')]
    if (z === undefined || a === undefined || b === undefined) throw new ModelError('variables', '')
    const rows = complete(data)
    const n = rows.length
    const col = (i: number) => Float64Array.from(rows, (r) => data[i][r]!)
    const [w, raw, other] = [col(z), col(a), col(b)]
    const controls = cov.flatMap((i) => { const v = col(i); const l = o.variables[i].levels; if (!l) { const m = v.reduce((s, q) => s + q, 0) / n; return [v.map((q) => q - m)] } const seen = [...new Set(v)].sort((p, q) => p - q); return seen.slice(1).map((k) => v.map((q) => (q === k ? 1 : 0))) })
    if (n < 20 + 5 * controls.length) throw new ModelError('tooFewRows', '')
    const centre = (raw.reduce((s, v) => s + v, 0) + other.reduce((s, v) => s + v, 0)) / (2 * n)
    const [x, y] = [raw.map((v) => v - centre), other.map((v) => v - centre)]
    const spread = Math.sqrt((x.reduce((s, v) => s + v * v, 0) + y.reduce((s, v) => s + v * v, 0)) / (2 * n))
    const one = new Float64Array(n).fill(1)
    const m = leastSquares([one, x, y, x.map((v) => v * v), x.map((v, i) => v * y[i]), y.map((v) => v * v), ...controls], w)
    const line = leastSquares([one, x, y, ...controls], w)
    if (!m || !line) throw new ModelError('singular', '')
    const q = 6 + controls.length
    const df2 = n - q
    const combine = (c: number[]): Coefficient => {
      const v = c.reduce((s, ci, i) => s + c.reduce((r, cj, j) => r + ci * cj * m.V[(i + 1) * q + j + 1], 0), 0)
      const value = c.reduce((s, ci, i) => s + ci * m.b[i + 1], 0)
      const { se, p, low, high } = inference(value, Math.sqrt(v), df2)
      return { b: value, se, p, low, high }
    }
    const mean = w.reduce((s, v) => s + v, 0) / n
    const total = w.reduce((s, v) => s + (v - mean) ** 2, 0)
    const stat = (line.rss - m.rss) / 3 / (m.rss / df2)
    const gain = { stat, df1: 3, df2, p: fUpperTail(stat, 3, df2) }
    const shape = [[1, 1, 0, 0, 0], [0, 0, 1, 1, 1], [1, -1, 0, 0, 0], [0, 0, 1, -1, 1], [0, 0, 1, 0, -1]].map(combine)
    const [, , a3, a4, a5] = shape
    const full = 1 - m.rss / total
    const linear = 1 - line.rss / total
    const sided = Array.from(x, (v, i) => (v - y[i]) / spread)
    // Topo (ou vale) em cima da igualdade: curva na linha da diferença, sem inclinação nem desvio.
    const centred = a3.p >= 0.05 && a5.p >= 0.05
    const f = ((full / (q - 1)) / ((1 - full) / df2))
    const verdict = gain.p < 0.05
      ? a4.p < 0.05 ? a4.b < 0 ? (centred ? 'match' : 'shifted') : centred ? 'mismatch' : 'curve' : 'curve'
      : fUpperTail(f, q - 1, df2) < 0.05 ? 'line' : 'none'
    return {
      outcome: o.variables[z].name, x: o.variables[a].name, y: o.variables[b].name, covariates: cov.map((i) => o.variables[i].name), n, excluded: data[0].length - n, centre, spread, intercept: m.b[0],
      terms: Array.from({ length: 5 }, (_, i) => combine(Array.from({ length: 5 }, (_v, j) => (i === j ? 1 : 0)))), shape, linear, full, gain, verdict,
      sides: [sided.filter((v) => v > 0.5).length, sided.filter((v) => Math.abs(v) <= 0.5).length, sided.filter((v) => v < -0.5).length],
    }
  },
} satisfies DataCompute<SurfaceOptions, Surface>

// ------------------------------------------------------------ duplas (modelo ator-parceiro)
export interface DyadsOptions extends DataOptions {
  /** As pessoas da dupla têm papéis diferentes, como chefe e funcionário, ou são trocáveis. */
  roles2: 'distinct' | 'same'
}
export interface DyadEffect extends Coefficient { kind: 'actor' | 'partner'; person: 0 | 1; standard: number }
export interface Dyads {
  outcomes: [string, string]; predictors: [string, string]; n: number; excluded: number
  same: boolean
  effects: DyadEffect[]
  r2: [number, number]
  /** Ligação que sobra entre os resultados da dupla. */
  left: number
  /** Ligação entre as características das duas pessoas. */
  alike: number
  /** Efeitos iguais nos dois papéis; ou, em duplas trocáveis, o ajuste dessa suposição. */
  equality: { chi2: number; df: number; p: number }
}
export const dyads = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_s, data, o: Asked<DyadsOptions>): Dyads {
    const at = (role: string) => o.variables.findIndex((v) => v.role === role)
    const order = [at('outcomeA'), at('outcomeB'), at('predictorA'), at('predictorB')]
    if (order.some((i) => i < 0)) throw new ModelError('variables', '')
    const columns = order.map((i) => data[i])
    const rows = complete(columns)
    const n = rows.length
    if (n < 20) throw new ModelError('tooFewRows', '')
    const { group: g, cases } = moments(columns.map((c) => Float64Array.from(c, (v) => v ?? 0)), rows)
    const ground = saturate([g], [cases])
    if (!ground) throw new ModelError('singular', '')
    const same = o.roles2 === 'same'
    const S = (i: number, j: number) => g.S[i * 4 + j]
    const l = builder(4, 4)
    const tag = (s: string) => (same ? s : undefined)
    for (let i = 0; i < 4; i++) { l.fix('load', i, i, 1); l.free('nu', i, 0, g.mean[i], tag(`m${i >> 1}`)) }
    const first = [0, 1].map((p) => solve(Float64Array.of(S(2, 2), S(2, 3), S(3, 2), S(3, 3)), Float64Array.of(S(2, p), S(3, p)), 2))
    if (first.some((v) => !v)) throw new ModelError('singular', '')
    const effects = ([0, 1] as const).flatMap((p) => ([0, 1] as const).map((q) => ({ person: p, kind: p === q ? 'actor' as const : 'partner' as const, from: 2 + q, par: l.free('beta', p, 2 + q, same ? 0.1 : first[p]![q], tag(p === q ? 'a' : 'p')) })))
    for (let i = 0; i < 4; i++) l.free('psi', i, i, S(i, i) * (i < 2 ? 0.8 : 1), tag(`v${i >> 1}`))
    const [left, alike] = [l.free('psi', 1, 0, S(1, 0) * 0.5), l.free('psi', 3, 2, S(3, 2))]
    const f: Fitted | null = fitted(l.done(), [g], [cases], ground.saturated)
    if (!f) throw new ModelError('singular', '')
    const { Omega } = implied(f.structure, f.x, 0, g)
    const sd = (i: number) => Math.sqrt(Omega[i * 5])
    const free = f.structure.free
    const psi = (i: number) => { const c = f.structure.cells.find((c) => c.kind === 'psi' && c.r === i && c.c === i)!; return f.x[c.par] }
    const out = effects.map((e): DyadEffect => {
      const [b, se] = [f.x[e.par], Math.sqrt(f.covariance[e.par * (free + 1)])]
      return { kind: e.kind, person: e.person, b, se, p: 2 * normalCdf(-Math.abs(b / se)), low: b - 1.959963984540054 * se, high: b + 1.959963984540054 * se, standard: (b * sd(e.from)) / sd(e.person) }
    })
    let equality: Dyads['equality']
    if (same) { const chi2 = f.chi2 / f.scaling; equality = { chi2, df: f.df, p: chiSquareUpper(chi2, f.df) } }
    else {
      // Teste de Wald: ator igual a ator e parceiro igual a parceiro.
      const pair = [[0, 3], [1, 2]].map(([i, j]) => [effects[i].par, effects[j].par])
      const d = pair.map(([i, j]) => f.x[i] - f.x[j])
      const C = (i: number, j: number) => f.covariance[i * free + j]
      const V = Float64Array.from([0, 1].flatMap((r) => [0, 1].map((c) => C(pair[r][0], pair[c][0]) - C(pair[r][0], pair[c][1]) - C(pair[r][1], pair[c][0]) + C(pair[r][1], pair[c][1]))))
      const w = solve(V, Float64Array.from(d), 2)
      const chi2 = w ? d[0] * w[0] + d[1] * w[1] : NaN
      equality = { chi2, df: 2, p: chiSquareUpper(chi2, 2) }
    }
    const name = (i: number) => o.variables[order[i]].name
    return {
      outcomes: [name(0), name(1)], predictors: [name(2), name(3)], n, excluded: data[0].length - n, same, effects: same ? out.slice(0, 2) : out,
      r2: [1 - psi(0) / Omega[0], 1 - psi(1) / Omega[5]], left: f.x[left] / Math.sqrt(psi(0) * psi(1)), alike: f.x[alike] / (sd(2) * sd(3)), equality,
    }
  },
} satisfies DataCompute<DyadsOptions, Dyads>
