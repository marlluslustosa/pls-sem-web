import { fUpperTail, studentCritical, studentTwoTailed } from '../core/distributions.ts'
import { ModelError } from '../core/model.ts'
import { fit, leastSquares } from './fit.ts'
import { complete, type Asked, type DataCompute, type DataOptions, type Variable } from './types.ts'

export interface Effect { b: number; se: number; df: number; p: number; low: number; high: number }
const effect = (b: number, se: number, df: number): Effect => { const c = studentCritical(0.05, df); return { b, se, df, p: studentTwoTailed(b / se, df), low: b - c * se, high: b + c * se } }
const mean = (v: ArrayLike<number>) => { let s = 0; for (let i = 0; i < v.length; i++) s += v[i]; return s / v.length }
const sd = (v: ArrayLike<number>) => { const m = mean(v); let s = 0; for (let i = 0; i < v.length; i++) s += (v[i] - m) ** 2; return Math.sqrt(s / (v.length - 1)) }

export interface CausalOptions extends DataOptions {
  /** Qual das duas respostas é a de quem participou. */
  target: 'last' | 'first'
}
interface Control { name: string; level?: string; x: Float64Array; used: boolean }
/** Características como números; categorias viram uma coluna por resposta, e a primeira fica de fora das contas. */
function controlsOf(vars: { v: Variable; x: Float64Array }[]): Control[] {
  return vars.flatMap(({ v, x }): Control[] => {
    const seen = [...new Set(x)].sort((a, b) => a - b)
    if (seen.length < 2) throw new ModelError('zeroVariance', v.name)
    if (!v.levels) return [{ name: v.name, x, used: true }]
    const each = seen.map((k, i) => ({ name: v.name, level: v.levels![k], x: x.map((w) => (w === k ? 1 : 0)), used: i > 0 }))
    return each.length === 2 ? [each[1]] : each
  })
}
/** Erro-padrão do coeficiente `at`, robusto (HC3) ou por pares. */
function robust(X: Float64Array[], f: NonNullable<ReturnType<typeof leastSquares>>, at: number, cluster?: Int32Array): number {
  const [q, n] = [X.length, X[0].length]
  const lever = (r: number, i: number) => { let s = 0; for (let j = 0; j < q; j++) s += f.XX[i * q + j] * X[j][r]; return s }
  if (!cluster) {
    let v = 0
    for (let r = 0; r < n; r++) { let h = 0; for (let i = 0; i < q; i++) h += X[i][r] * lever(r, i); v += (lever(r, at) * f.e[r] / (1 - h)) ** 2 }
    return Math.sqrt(v)
  }
  const G = Math.max(...cluster) + 1
  const sum = new Float64Array(G)
  for (let r = 0; r < n; r++) sum[cluster[r]] += lever(r, at) * f.e[r]
  return Math.sqrt((sum.reduce((s, v) => s + v * v, 0) * G * (n - 1)) / ((G - 1) * (n - q)))
}

export interface Balance { name: string; level?: string; treated: number; before: number; after: number; /** Diferença padronizada pelo desvio de quem participou. */ gapBefore: number; gapAfter: number }
export interface Causal {
  outcome: string; treatment: string; treated: string; control: string
  n: [treated: number, control: number]; excluded: number
  /** Pessoas que participaram e encontraram um par. */
  pairs: number
  balance: Balance[]
  raw: Effect; adjusted: Effect; matched: Effect
  /** Médias de cada lado entre os pares. */
  means: { treated: number; control: number }
  /** Cinelli e Hazlett (2020): força que algo não medido precisaria ter. */
  hidden: { value: number; significant: number; benchmarks: { name: string; level?: string; treatment: number; outcome: number; left: number }[] }
  covariates: string[]
}
/** Distância máxima entre os pares, em desvios-padrão do logito da chance de participar. */
export const CALIPER = 0.2
/** Pareamento 1 para 1, sem repetir, da maior chance para a menor; a mesma ordem do MatchIt. */
export function pairUp(score: Float64Array, treated: Uint8Array): [number, number][] {
  const width = CALIPER * sd(score)
  const order = Array.from(score, (_, i) => i).filter((i) => treated[i]).sort((a, b) => score[b] - score[a] || a - b)
  const free = Array.from(score, (_, i) => i).filter((i) => !treated[i])
  const out: [number, number][] = []
  for (const i of order) {
    let best = -1
    for (let k = 0; k < free.length; k++) {
      const [now, last] = [Math.abs(score[free[k]] - score[i]), best < 0 ? Infinity : Math.abs(score[free[best]] - score[i])]
      // Entre pessoas com a mesma chance, abaixo da procurada, fica a última: é o desempate do MatchIt.
      if (now < last || (now === last && score[free[k]] === score[free[best]] && score[free[k]] < score[i])) best = k
    }
    if (best < 0 || Math.abs(score[free[best]] - score[i]) > width) continue
    out.push([i, free[best]])
    free.splice(best, 1)
  }
  return out
}
export const causal = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_s, data, o: Asked<CausalOptions>): Causal {
    const v = o.variables
    const [y0, t0] = ['outcome', 'treatment'].map((r) => v.findIndex((x) => x.role === r))
    const rows = complete(data)
    const col = (i: number) => Float64Array.from(rows, (r) => data[i][r]!)
    const y = col(y0)
    const raw = col(t0)
    const seen = [...new Set(raw)].sort((a, b) => a - b)
    if (seen.length !== 2) throw new ModelError('smallGroup', v[t0].name)
    if (y.every((k) => k === y[0])) throw new ModelError('zeroVariance', v[y0].name)
    const pick = o.target === 'first' ? 0 : 1
    const label = (k: number) => v[t0].levels?.[k] ?? String(k)
    const d = raw.map((k) => (k === seen[pick] ? 1 : 0))
    const treated = Uint8Array.from(d)
    const n = rows.length
    const n1 = d.reduce((a, b) => a + b, 0)
    if (Math.min(n1, n - n1) < 10) throw new ModelError('smallGroup', v[t0].name)
    const controls = controlsOf(v.flatMap((c, i) => (c.role === 'covariates' ? [{ v: c, x: col(i) }] : [])))
    const used = controls.filter((c) => c.used)
    const one = new Float64Array(n).fill(1)
    if (n < used.length + 12) throw new ModelError('tooFewRows', '')
    const chance = fit('logistic', [one, ...used.map((c) => c.x)], d, 2)
    const X = [one, d, ...used.map((c) => c.x)]
    const [simple, full] = [leastSquares([one, d], y), leastSquares(X, y)]
    if (!chance || !simple || !full) throw new ModelError('singular', '')
    const b = Array.from(chance.b)
    if (b.some((k, i) => i && Math.abs(k * sd(used[i - 1].x)) > 15)) throw new ModelError('separation', v[t0].name)
    const score = Float64Array.from(rows, (_, r) => b[0] + used.reduce((s, c, i) => s + b[i + 1] * c.x[r], 0))
    const pairs = pairUp(score, treated)
    if (pairs.length < Math.max(8, used.length)) throw new ModelError('noPairs', v[t0].name)
    const kept = pairs.flat()
    const part = (x: Float64Array) => Float64Array.from(kept, (r) => x[r])
    // Uma característica pode ficar igual em todos os pares: sai da conta.
    const varied = [part(one), part(d), ...used.map((c) => part(c.x)).filter((x) => x.some((k) => k !== x[0]))]
    const close = leastSquares(varied, part(y))
    if (!close) throw new ModelError('singular', '')
    const cluster = Int32Array.from(kept, (_, i) => i >> 1)
    const side = (x: Float64Array, who: number, only?: number[]) => mean((only ?? rows.map((_, r) => r)).filter((r) => d[r] === who).map((r) => x[r]))
    const df = n - X.length
    const classic = Math.sqrt(full.V[X.length + 1])
    const t = full.b[1] / classic
    const f = Math.abs(t) / Math.sqrt(df)
    const strength = (x: number) => (x > 0 ? Math.min(1, (Math.sqrt(x ** 4 + 4 * x ** 2) - x ** 2) / 2) : 0)
    const crit = studentCritical(0.05, df - 1) / Math.sqrt(df - 1)
    const strict = f - crit
    const exposure = leastSquares([one, ...used.map((c) => c.x)], Float64Array.from(d))!
    // Quanto sobraria do efeito se faltasse medir algo tão forte quanto cada característica.
    const benchmarks = used.map((c, i) => {
      const part2 = (b2: number, se: number, k: number) => { const q = (b2 / se) ** 2; return q / (q + k) }
      const rd = part2(exposure.b[i + 1], Math.sqrt(exposure.V[(i + 1) * (used.length + 2)]), n - used.length - 1)
      const ry = part2(full.b[i + 2], Math.sqrt(full.V[(i + 2) * (X.length + 1)]), df)
      const dz = rd / (1 - rd)
      const zx = rd ** 2 / ((1 - rd) * (1 - rd))
      const yz = dz >= 1 || zx >= 1 ? 1 : Math.min(1, ((1 + Math.sqrt(zx)) / Math.sqrt(1 - zx)) ** 2 * (ry / (1 - ry)))
      const bias = dz >= 1 ? Infinity : Math.sqrt((yz * dz) / (1 - dz)) * classic * Math.sqrt(df)
      return { name: c.name, ...(c.level ? { level: c.level } : {}), treatment: dz, outcome: yz, left: Math.sign(full.b[1]) * (Math.abs(full.b[1]) - bias) }
    }).filter((k) => k.treatment < 1).sort((a, b2) => Math.sign(full.b[1]) * (a.left - b2.left)).slice(0, 3)
    return {
      outcome: v[y0].name, treatment: v[t0].name, treated: label(seen[pick]), control: label(seen[1 - pick]),
      n: [n1, n - n1], excluded: data[0].length - n, pairs: pairs.length, covariates: v.filter((c) => c.role === 'covariates').map((c) => c.name),
      balance: controls.map((c) => {
        // Em respostas de 0 e 1, o desvio-padrão sai da proporção, como no MatchIt.
        const own = Array.from(c.x).filter((_, r) => d[r])
        const binary = c.x.every((k) => k === 0 || k === 1)
        const s = (binary ? Math.sqrt(mean(own) * (1 - mean(own))) : sd(own)) || sd(c.x)
        const [m1, before, after, m1after] = [side(c.x, 1), side(c.x, 0), side(c.x, 0, kept), side(c.x, 1, kept)]
        return { name: c.name, ...(c.level ? { level: c.level } : {}), treated: m1, before, after, gapBefore: (m1 - before) / s, gapAfter: (m1after - after) / s }
      }),
      raw: effect(simple.b[1], robust([one, d], simple, 1), n - 2), adjusted: effect(full.b[1], robust(X, full, 1), df),
      matched: effect(close.b[1], robust(varied, close, 1, cluster), pairs.length - 1),
      means: { treated: side(y, 1, kept), control: side(y, 0, kept) },
      hidden: { value: strength(f), significant: strength(strict), benchmarks },
    }
  },
} satisfies DataCompute<CausalOptions, Causal>

// ------------------------------------------------------------ diferenças em diferenças
export interface Did {
  treatment: string; treated: string; control: string; n: [treated: number, control: number]; excluded: number
  before: string[]; after: string[]; covariates: string[]
  means: { name: string; treated: number; control: number }[]
  change: { treated: number; control: number }
  effect: Effect
  /** Efeito dividido pelo desvio-padrão do grupo de comparação antes. */
  size: number
  /** Diferença entre os grupos em cada momento, em relação ao último antes. */
  path: (Effect & { name: string })[]
  /** Os grupos já andavam separados antes? */
  parallel?: { stat: number; df1: number; df2: number; p: number }
}
export const did = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_s, data, o: Asked<CausalOptions>): Did {
    const v = o.variables
    const rows = complete(data)
    const n = rows.length
    const pick = (role: string) => v.flatMap((c, i) => (c.role === role ? [{ v: c, x: Float64Array.from(rows, (r) => data[i][r]!) }] : []))
    const [before, after, [g]] = [pick('before'), pick('after'), pick('treatment')]
    const seen = [...new Set(g.x)].sort((a, b) => a - b)
    if (seen.length !== 2) throw new ModelError('smallGroup', g.v.name)
    const at = o.target === 'first' ? 0 : 1
    const d = g.x.map((k) => (k === seen[at] ? 1 : 0))
    const n1 = d.reduce((a, b) => a + b, 0)
    if (Math.min(n1, n - n1) < 5) throw new ModelError('smallGroup', g.v.name)
    const controls = controlsOf(pick('covariates')).filter((c) => c.used)
    const X = [new Float64Array(n).fill(1), d, ...controls.map((c) => c.x)]
    if (n < X.length + 8) throw new ModelError('tooFewRows', '')
    const average = (list: { x: Float64Array }[]) => Float64Array.from(rows, (_, r) => mean(list.map((c) => c.x[r])))
    const [b0, a0] = [average(before), average(after)]
    const df = n - X.length
    const gap = (y: Float64Array) => { const f = leastSquares(X, y); if (!f) throw new ModelError('singular', ''); return { f, e: y.every((k) => Math.abs(k - y[0]) < 1e-12) ? null : effect(f.b[1], robust(X, f, 1), df) } }
    const main = gap(a0.map((k, r) => k - b0[r]))
    if (!main.e) throw new ModelError('zeroVariance', after[0].v.name)
    const side = (x: Float64Array, who: number) => mean(Array.from(x).filter((_, r) => d[r] === who))
    const last = before.at(-1)!
    const steps = [...before.slice(0, -1), ...after].map((c) => ({ name: c.v.name, ...gap(c.x.map((k, r) => k - last.x[r])) }))
    const pre = steps.slice(0, before.length - 1)
    let parallel: Did['parallel']
    if (pre.length && pre.every((s) => s.e)) {
      const q = X.length
      const pull = (r: number) => { let s = 0; for (let j = 0; j < q; j++) s += pre[0].f.XX[q + j] * X[j][r]; return s }
      const V = pre.map((a) => pre.map((b) => { let s = 0; for (let r = 0; r < n; r++) s += pull(r) ** 2 * a.f.e[r] * b.f.e[r]; return (s * n) / (n - q) }))
      const w = quad(V, pre.map((s) => s.f.b[1]))
      if (w !== null) { const stat = w / pre.length; parallel = { stat, df1: pre.length, df2: df, p: fUpperTail(stat, pre.length, df) } }
    }
    const label = (k: number) => g.v.levels?.[k] ?? String(k)
    const flat: Effect = { b: 0, se: 0, df, p: 1, low: 0, high: 0 }
    return {
      treatment: g.v.name, treated: label(seen[at]), control: label(seen[1 - at]), n: [n1, n - n1], excluded: data[0].length - n,
      before: before.map((c) => c.v.name), after: after.map((c) => c.v.name), covariates: v.filter((c) => c.role === 'covariates').map((c) => c.name),
      means: [...before, ...after].map((c) => ({ name: c.v.name, treated: side(c.x, 1), control: side(c.x, 0) })),
      change: { treated: side(a0, 1) - side(b0, 1), control: side(a0, 0) - side(b0, 0) },
      effect: main.e, size: main.e.b / sd(Array.from(b0).filter((_, r) => !d[r])),
      path: [...steps.slice(0, before.length - 1).map((s) => ({ name: s.name, ...(s.e ?? flat) })), { name: last.v.name, ...flat }, ...steps.slice(before.length - 1).map((s) => ({ name: s.name, ...(s.e ?? flat) }))],
      ...(parallel ? { parallel } : {}),
    }
  },
} satisfies DataCompute<CausalOptions, Did>
/** x' V⁻¹ x, ou nulo quando V não tem inversa. */
function quad(V: number[][], x: number[]): number | null {
  const A = V.map((r, i) => [...r, x[i]])
  for (let i = 0; i < x.length; i++) {
    if (!(A[i][i] > 1e-14)) return null
    for (let k = i + 1; k < x.length; k++) { const f = A[k][i] / A[i][i]; for (let j = i; j <= x.length; j++) A[k][j] -= f * A[i][j] }
  }
  let s = 0
  const b = new Array<number>(x.length).fill(0)
  for (let i = x.length - 1; i >= 0; i--) { b[i] = (A[i][x.length] - A[i].slice(i + 1, x.length).reduce((q, a, k) => q + a * b[i + 1 + k], 0)) / A[i][i]; s += b[i] * x[i] }
  return s
}
