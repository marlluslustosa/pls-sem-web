import { chiSquareUpper, normalCdf } from '../core/distributions.ts'
import { implied, type GroupData } from '../core/covariance.ts'
import { ModelError } from '../core/model.ts'
import { builder, fitted, saturate, type Fitted, type Layout } from '../core/momentFit.ts'
import { indices, moments } from '../core/sem.ts'
import { holds, type Step } from '../analyses/invariance.ts'
import { complete, type Asked, type DataCompute, type DataOptions } from './types.ts'

export interface Estimate { b: number; se: number; p: number }
export interface TimeFit { chi2: number; df: number; p: number; scaling: number; cfi: number; tli: number; rmsea: number; low: number; high: number }
type Ground = NonNullable<ReturnType<typeof saturate>>
interface Sample { group: GroupData; cases: Float64Array[]; ground: Ground; n: number }

function sample(data: (number | null)[][], need: number): Sample {
  const rows = complete(data)
  const { group, cases } = moments(data.map((c) => Float64Array.from(c, (v) => v ?? 0)), rows)
  if (rows.length < need) throw new ModelError('tooFewRows', '')
  const ground = saturate([group], [cases])
  if (!ground) throw new ModelError('singular', '')
  return { group, cases, ground, n: rows.length }
}
const solve = (s: Sample, l: Layout) => fitted(l, [s.group], [s.cases], s.ground.saturated)
const measures = (s: Sample, f: Fitted): TimeFit => { const i = indices(f, s.ground.base, s.n); return { chi2: f.chi2 / f.scaling, df: f.df, p: i.p, scaling: f.scaling, cfi: i.cfi, tli: i.tli, rmsea: i.rmsea, low: i.rmseaLow, high: i.rmseaHigh } }
/** Diferença corrigida de Satorra e Bentler (2001) entre um modelo mais simples e um mais livre. */
function worse(simple: Fitted, free: Fitted) {
  const df = simple.df - free.df
  const c = (simple.df * simple.scaling - free.df * free.scaling) / df
  const chi2 = (simple.chi2 - free.chi2) / c
  return { chi2, df, p: c > 0 ? chiSquareUpper(Math.max(0, chi2), df) : NaN }
}
const at = (f: Fitted, par: number): Estimate => { const [b, se] = [f.x[par], Math.sqrt(f.covariance[par * (f.structure.free + 1)])]; return { b, se, p: 2 * (1 - normalCdf(Math.abs(b / se))) } }
const roleColumns = (o: Asked<DataOptions>, data: (number | null)[][], role: string) => o.variables.flatMap((v, i) => (v.role === role ? [{ name: v.name, values: data[i] }] : []))

// ------------------------------------------------------------ curva de crescimento
export interface GrowthOptions extends DataOptions {
  shape: 'auto' | 'line' | 'curve'
  spacing: 'equal' | 'names'
}
export interface Growth {
  waves: string[]; times: number[]; n: number; excluded: number
  shape: 'line' | 'curve'
  observed: number[]; expected: number[]; sd: number
  fit: TimeFit
  /** Ponto de partida, mudança por unidade de tempo e curvatura. */
  parts: { mean: Estimate; variance: Estimate }[]
  /** Correlação entre o ponto de partida e a mudança. */
  link: Estimate & { r: number }
  covariates: { name: string; effects: Estimate[] }[]
  /** Quanto a curva melhora a reta. */
  bend?: { chi2: number; df: number; p: number }
  improper: boolean
}
/** Números no fim dos nomes, quando crescem: nota_1, nota_3, nota_6. */
export function timesOf(names: string[]): number[] | null {
  const v = names.map((n) => /(\d+)\D*$/.exec(n)?.[1]).map((x) => (x === undefined ? NaN : Number(x)))
  return v.every((x, i) => Number.isFinite(x) && (i === 0 || x > v[i - 1])) ? v.map((x) => x - v[0]) : null
}
function growthLayout(g: GroupData, times: number[], extra: number, order: number) {
  const [T, p] = [times.length, times.length + extra]
  const b = builder(p, order + extra)
  const S = (i: number) => g.S[i * (p + 1)]
  const span = times[T - 1]
  times.forEach((t, i) => { for (let k = 0; k < order; k++) b.fix('load', i, k, t ** k); b.free('theta', i, i, S(i) * 0.5) })
  const start = [g.mean[0], (g.mean[T - 1] - g.mean[0]) / span, 0]
  const mean = Array.from({ length: order }, (_, k) => b.free('alpha', k, 0, start[k]))
  const variance = Array.from({ length: order }, (_, k) => b.free('psi', k, k, (S(0) * 0.5) / (k ? 2 * span ** (2 * k) : 1)))
  const cross = Array.from({ length: order }, (_, k) => Array.from({ length: k }, (_v, j) => b.free('psi', k, j, 0)))
  const effect = Array.from({ length: extra }, (_, x) => {
    const [i, f] = [T + x, order + x]
    b.fix('load', i, f, 1); b.free('nu', i, 0, g.mean[i]); b.free('psi', f, f, S(i))
    for (let j = 0; j < x; j++) b.free('psi', f, order + j, g.S[i * p + T + j])
    return Array.from({ length: order }, (_v, k) => b.free('beta', k, f, 0))
  })
  return { layout: b.done(), mean, variance, link: cross[1][0], effect }
}
export const growth = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_s, data, o: Asked<GrowthOptions>): Growth {
    const waves = roleColumns(o, data, 'waves')
    const covariates = roleColumns(o, data, 'covariates')
    const T = waves.length
    const names = waves.map((w) => w.name)
    const times = (o.spacing === 'names' ? timesOf(names) : null) ?? names.map((_, i) => i)
    const s = sample([...waves, ...covariates].map((c) => c.values), 2 * (T + covariates.length) + 10)
    const make = (order: number) => { const l = growthLayout(s.group, times, covariates.length, order); return { l, f: solve(s, l.layout) } }
    const line = make(2)
    const curve = T > 3 && o.shape !== 'line' ? make(3) : null
    const bend = line.f && curve?.f ? worse(line.f, curve.f) : undefined
    const negative = (m: typeof line) => !m.f || m.l.variance.some((v) => m.f!.x[v] < 0) || m.f.structure.cells.some((c) => c.kind === 'theta' && m.f!.x[c.par] < 0)
    const bent = !!curve?.f && (o.shape === 'curve' || !line.f || (!negative(curve) && !!bend && bend.p < 0.05))
    const m = bent ? curve : line
    if (!m.f) throw new ModelError('singular', '')
    const f = m.f
    const im = implied(f.structure, f.x, 0, s.group)
    const k = f.structure.k
    return {
      waves: names, times, n: s.n, excluded: data[0].length - s.n, shape: bent ? 'curve' : 'line', fit: measures(s, f),
      sd: Math.sqrt(s.group.S[0]), observed: Array.from(s.group.mean.subarray(0, T)), expected: times.map((t) => m.l.mean.reduce((a, par, j) => a + f.x[par] * t ** j, 0)),
      parts: m.l.mean.map((par, j) => ({ mean: at(f, par), variance: at(f, m.l.variance[j]) })),
      link: { ...at(f, m.l.link), r: covariates.length ? f.x[m.l.link] / Math.sqrt(f.x[m.l.variance[0]] * f.x[m.l.variance[1]]) : im.Omega[1] / Math.sqrt(im.Omega[0] * im.Omega[k + 1]) },
      covariates: covariates.map((c, i) => ({ name: c.name, effects: m.l.effect[i].map((par) => at(f, par)) })),
      ...(bend ? { bend } : {}), improper: negative(m),
    }
  },
} satisfies DataCompute<GrowthOptions, Growth>

// ------------------------------------------------------------ painel cruzado
export type PanelOptions = DataOptions
export interface Effect extends Estimate { from: 'x' | 'y'; to: 'x' | 'y'; wave: number; standard: number }
export interface PanelModel {
  fit: TimeFit
  /** Um efeito por intervalo; iguais em todos quando `same`. */
  effects: Effect[]
  same: boolean
  /** Teste de que os efeitos se repetem em todos os intervalos. */
  equality?: { chi2: number; df: number; p: number }
  /** Correlação entre os níveis estáveis das pessoas. */
  stable?: number
  improper: boolean
}
export interface Panel {
  x: string[]; y: string[]; n: number; excluded: number
  means: { x: number[]; y: number[] }
  sd: { x: number; y: number }
  /** Separa o nível estável de cada pessoa; pede três ondas. */
  within?: PanelModel
  classic: PanelModel
}
function panelLayout(g: GroupData, T: number, random: boolean, same: boolean) {
  const p = 2 * T
  const extra = random ? 2 : 0
  const b = builder(p, p + extra)
  const S = (i: number, j: number) => g.S[i * p + j]
  const share = random ? 0.5 : 1
  const effect: { from: number; to: number; wave: number; par: number }[] = []
  for (let i = 0; i < p; i++) { b.fix('load', i, i, 1); b.free('nu', i, 0, g.mean[i]); if (random) b.fix('load', i, p + Math.floor(i / T), 1) }
  for (let t = 0; t < T; t++) {
    for (const v of [0, 1]) b.free('psi', v * T + t, v * T + t, S(v * T + t, v * T + t) * share * (t ? 0.8 : 1))
    b.free('psi', T + t, t, S(T + t, t) * share * 0.5)
    if (t) for (const to of [0, 1]) for (const from of [0, 1]) effect.push({ from, to, wave: t, par: b.free('beta', to * T + t, from * T + t - 1, from === to ? 0.3 : 0, same ? `${from}${to}` : undefined) })
  }
  const pair = random ? [b.free('psi', p, p, S(0, T - 1) || S(0, 0) * 0.3), b.free('psi', p + 1, p + 1, S(T, p - 1) || S(T, T) * 0.3), b.free('psi', p + 1, p, S(0, p - 1) * 0.5)] : []
  return { layout: b.done(), effect, pair }
}
export const panel = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_s, data, o: Asked<PanelOptions>): Panel {
    const [x, y] = [roleColumns(o, data, 'x'), roleColumns(o, data, 'y')]
    const T = x.length
    if (T !== y.length || T < 2) throw new ModelError('variables', 'ondas')
    const s = sample([...x, ...y].map((c) => c.values), 4 * T + 10)
    const model = (random: boolean): PanelModel | null => {
      const make = (same: boolean) => { const l = panelLayout(s.group, T, random, same); return { l, f: solve(s, l.layout) } }
      const free = make(false)
      const equal = T > 2 ? make(true) : null
      const equality = free.f && equal?.f ? worse(equal.f, free.f) : undefined
      const same = !!equal?.f && (!free.f || !(equality!.p < 0.05))
      const m = same ? equal! : free
      if (!m.f) return null
      const f = m.f
      const { Omega } = implied(f.structure, f.x, 0, s.group)
      const k = f.structure.k
      const sd = (i: number) => Math.sqrt(Omega[i * (k + 1)])
      const name = (v: number) => (v ? 'y' : 'x')
      return {
        fit: measures(s, f), same, ...(equality ? { equality } : {}),
        effects: m.l.effect.map((e) => ({ from: name(e.from), to: name(e.to), wave: e.wave, ...at(f, e.par), standard: (f.x[e.par] * sd(e.from * T + e.wave - 1)) / sd(e.to * T + e.wave) })),
        ...(random ? { stable: f.x[m.l.pair[2]] / Math.sqrt(f.x[m.l.pair[0]] * f.x[m.l.pair[1]]) } : {}),
        improper: f.structure.cells.some((c) => c.kind === 'psi' && c.r === c.c && f.x[c.par] < 0) || (random && Math.abs(f.x[m.l.pair[2]]) > Math.sqrt(Math.max(0, f.x[m.l.pair[0]] * f.x[m.l.pair[1]]))),
      }
    }
    const classic = model(false)
    if (!classic) throw new ModelError('singular', '')
    const within = T > 2 ? model(true) : null
    const m = Array.from(s.group.mean)
    return { x: x.map((c) => c.name), y: y.map((c) => c.name), n: s.n, excluded: data[0].length - s.n, means: { x: m.slice(0, T), y: m.slice(T) }, sd: { x: Math.sqrt(s.group.S[0]), y: Math.sqrt(s.group.S[T * (2 * T + 1)]) }, ...(within ? { within } : {}), classic }
  },
} satisfies DataCompute<PanelOptions, Panel>

// ------------------------------------------------------------ mesma medida no tempo
export type StabilityOptions = DataOptions
export interface Stability {
  waves: string[][]; n: number; excluded: number
  steps: Step[]
  /** Mudança da média do conceito desde o primeiro momento, em desvios-padrão dele. */
  means: Estimate[]
  /** Correlação do conceito entre cada momento e o primeiro. */
  correlations: number[]
  /** Pergunta cuja igualdade mais pesa no passo que falhou. */
  worst: { level: 'metric' | 'scalar'; item: number; index: number }[]
}
function stabilityLayout(g: GroupData, items: number, T: number, level: number, loose?: number) {
  const p = items * T
  const b = builder(p, T)
  const S = (i: number, j: number) => g.S[i * p + j]
  const equal = (kind: 'load' | 'nu', i: number) => (level >= (kind === 'load' ? 1 : 2) && !(loose === i && level === (kind === 'load' ? 1 : 2)) ? `${kind}${i}` : undefined)
  const change: number[] = []
  for (let t = 0; t < T; t++) {
    const first = t * items
    for (let i = 0; i < items; i++) {
      const r = first + i
      if (i) b.free('load', r, t, (Math.sign(S(r, first)) || 1) * Math.sqrt(S(r, r) / S(first, first)), equal('load', i)); else b.fix('load', r, t, 1)
      b.free('theta', r, r, S(r, r) * 0.5, level >= 3 ? `theta${i}` : undefined)
      for (let u = 0; u < t; u++) b.free('theta', r, u * items + i, 0)
      b.free('nu', r, 0, g.mean[r], equal('nu', i))
    }
    b.free('psi', t, t, S(first, first) * 0.5)
    for (let u = 0; u < t; u++) b.free('psi', t, u, S(first, u * items) * 0.5)
    if (level >= 2 && t) change.push(b.free('alpha', t, 0, 0))
  }
  return { layout: b.done(), change }
}
export const stability = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_s, data, o: Asked<StabilityOptions>): Stability {
    const waves = ['first', 'second', 'third', 'fourth'].map((r) => roleColumns(o, data, r)).filter((w) => w.length)
    const items = waves[0].length
    if (waves.length < 2 || waves.some((w) => w.length !== items)) throw new ModelError('variables', 'momentos')
    const T = waves.length
    const s = sample(waves.flat().map((c) => c.values), items * T + 10)
    const fits = [0, 1, 2, 3].map((l) => { const m = stabilityLayout(s.group, items, T, l); return { ...m, f: solve(s, m.layout) } })
    if (!fits[0].f) throw new ModelError('singular', '')
    const steps: Step[] = []
    for (const [i, { f }] of fits.entries()) {
      if (!f) break
      const now = indices(f, s.ground.base, s.n)
      const last = steps.at(-1)
      const before = fits[i - 1]?.f
      steps.push({ level: (['configural', 'metric', 'scalar', 'strict'] as const)[i], chi2: f.chi2, df: f.df, scaling: f.scaling, cfi: now.cfi, rmsea: now.rmsea, ...(last && before ? { change: { ...worse(f, before), cfi: now.cfi - last.cfi, rmsea: now.rmsea - last.rmsea } } : {}) })
    }
    const scalar = fits[2].f
    const im = scalar && implied(scalar.structure, scalar.x, 0, s.group)
    const sd = im ? Array.from({ length: T }, (_, t) => Math.sqrt(im.Omega[t * (T + 1)])) : []
    const worst = ([['metric', 1], ['scalar', 2]] as const).flatMap(([level, i]) => {
      const f = fits[i].f
      if (!f || !steps[i] || holds(steps[i], s.n)) return []
      return Array.from({ length: items - 1 }, (_, k) => k + 1).flatMap((item) => { const g = solve(s, stabilityLayout(s.group, items, T, i, item).layout); return g ? [{ level, item, index: f.chi2 - g.chi2 }] : [] }).sort((a, b) => b.index - a.index).slice(0, 2)
    })
    return {
      waves: waves.map((w) => w.map((c) => c.name)), n: s.n, excluded: data[0].length - s.n, steps, worst,
      means: scalar ? fits[2].change.map((par) => { const e = at(scalar, par); return { ...e, b: e.b / sd[0], se: e.se / sd[0] } }) : [],
      correlations: im ? sd.slice(1).map((v, t) => im.Omega[t + 1] / (v * sd[0])) : [],
    }
  },
} satisfies DataCompute<StabilityOptions, Stability>
