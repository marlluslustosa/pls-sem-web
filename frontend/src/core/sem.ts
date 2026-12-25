import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { choleskyInverse, crossInformation, expectedInformation, implied, matrices, maximize, observedInformation, type Cell, type CellKind, type GroupData, type Structure } from './covariance.ts'
import { chiSquareUpper, chiSquareUpperNoncentral, normalCdf } from './distributions.ts'
import { ModelError } from './model.ts'

export interface SemFit {
  chi2: number
  df: number
  p: number
  /** Correção para dados não normais (Yuan-Bentler). O qui-quadrado corrigido é `chi2 / scaling`. */
  scaling: number
  cfi: number
  tli: number
  rmsea: number
  rmseaLow: number
  rmseaHigh: number
  srmr: number
  aic: number
  bic: number
  parameters: number
}
export interface Coefficient {
  kind: 'load' | 'path' | 'covariance' | 'variance'
  from: string
  to: string
  value: number
  se: number | null
  /** Solução padronizada, com erro-padrão pelo método delta. */
  standard: number
  standardSe: number | null
  p: number | null
}
export interface Suggestion {
  kind: 'load' | 'residual'
  from: string
  to: string
  /** Queda esperada do qui-quadrado. */
  index: number
  /** Valor padronizado que o parâmetro teria. */
  change: number
}
export interface Sem {
  n: number
  fit: SemFit
  coefficients: Coefficient[]
  r2: Record<string, number>
  /** Resíduos padronizados mais altos. */
  residuals: { a: string; b: string; value: number }[]
  suggestions: Suggestion[]
  factors: { id: string; ave: number; omega: number }[]
  correlations: number[][]
  /** Variância de cada constructo, na escala do primeiro item. */
  variances: number[]
  /** Variância negativa ou correlação acima de 1. */
  improper: string[]
}

/** O desenho com os produtos da moderação já trocados por constructos com itens próprios. */
export interface SemSpec extends EngineSpec {
  products?: { id: string; iv: string; moderator: string }[]
  /** Pares de itens com resíduos ligados. */
  linked?: [string, string][]
}
export interface Drawn {
  structure: Structure
  items: string[]
  factors: string[]
  start: Float64Array
}
/** Dados completos, com as médias e covariâncias (divisor n). */
export function moments(columns: Float64Array[], rows: number[]): { group: GroupData; cases: Float64Array[] } {
  const p = columns.length
  const cases = rows.map((r) => Float64Array.from(columns, (c) => c[r]))
  const mean = new Float64Array(p)
  for (const x of cases) for (let i = 0; i < p; i++) mean[i] += x[i] / cases.length
  const S = new Float64Array(p * p)
  for (const x of cases) for (let i = 0; i < p; i++) for (let j = 0; j <= i; j++) S[i * p + j] += ((x[i] - mean[i]) * (x[j] - mean[j])) / cases.length
  for (let i = 0; i < p; i++) for (let j = 0; j < i; j++) S[j * p + i] = S[i * p + j]
  return { group: { n: cases.length, S, mean }, cases }
}

/**
 * Traduz o desenho para fatores comuns, com as escolhas padrão do lavaan: a primeira carga vale 1,
 * as origens se correlacionam e os destinos finais têm resíduos correlacionados. `measurement`
 * troca os caminhos por correlações entre todos os fatores.
 */
export function drawSem(spec: SemSpec, S: Float64Array, measurement = false): Drawn {
  const dims = spec.dimensions ?? []
  const measured = [...spec.constructs, ...dims].filter((c) => !dims.some((d) => c.items.includes(d.id)))
  const higher = spec.constructs.filter((c) => dims.some((d) => c.items.includes(d.id)))
  if (spec.interactions.length) throw new ModelError('group', 'CB-SEM sem moderação')
  if ([...measured, ...higher].some((c) => c.mode === 'B' && c.items.length > 1)) throw new ModelError('group', 'CB-SEM sem constructo formativo')
  const factors = [...measured, ...higher].map((c) => c.id)
  const at = new Map(factors.map((id, i) => [id, i]))
  const p = spec.indicators.length
  const item = new Map(spec.indicators.map((id, i) => [id, i]))
  const cells: Cell[] = []
  const start: number[] = []
  const add = (kind: CellKind, r: number, c: number, value: number, free = true) => { cells.push({ group: 0, kind, r, c, value, par: free ? start.push(value) - 1 : -1 }) }
  const variance = (i: number) => S[i * p + i]
  const scale = new Map<string, number>()
  for (const f of measured) {
    const own = f.items.map((x) => item.get(x)!)
    const j = at.get(f.id)!
    own.forEach((i, q) => {
      const sign = Math.sign(S[own[0] * p + i]) || 1
      add('load', i, j, q ? sign * Math.sqrt(variance(i) / variance(own[0])) : 1, q > 0)
      add('theta', i, i, own.length > 1 ? variance(i) * 0.5 : 0, own.length > 1)
    })
    scale.set(f.id, own.length > 1 ? variance(own[0]) * 0.5 : variance(own[0]))
  }
  for (const f of higher) {
    f.items.forEach((d, q) => add('beta', at.get(d)!, at.get(f.id)!, q ? Math.sqrt(scale.get(d)! / scale.get(f.items[0])!) : 1, q > 0))
    scale.set(f.id, scale.get(f.items[0])! * 0.6)
  }
  const inside = new Set(higher.flatMap((f) => f.items))
  const outer = factors.filter((f) => !inside.has(f))
  const paths = measurement ? [] : spec.paths
  const target = new Set(paths.map(([, b]) => b))
  const source = new Set(paths.map(([a]) => a))
  for (const [a, b] of paths) add('beta', at.get(b)!, at.get(a)!, 0)
  for (const f of factors) add('psi', at.get(f)!, at.get(f)!, scale.get(f)! * (inside.has(f) ? 0.4 : 1))
  for (const [a, b] of spec.linked ?? []) { const [i, j] = [item.get(a)!, item.get(b)!]; add('theta', Math.max(i, j), Math.min(i, j), 0) }
  for (const group of [outer.filter((f) => !target.has(f)), outer.filter((f) => target.has(f) && !source.has(f))])
    group.forEach((a, i) => group.slice(0, i).forEach((b) => add('psi', at.get(a)!, at.get(b)!, 0)))
  return { structure: { p, k: factors.length, cells, free: start.length, means: false }, items: spec.indicators, factors, start: Float64Array.from(start) }
}

/** O produto se padroniza pelos desvios dos dois constructos, como no gráfico da moderação (Wen, Marsh e Hau, 2010). */
export function scaleOf(spec: SemSpec, factors: string[]): (i: number, sd: ArrayLike<number>) => number {
  const pair = factors.map((f) => spec.products?.find((x) => x.id === f)).map((x) => x && [factors.indexOf(x.iv), factors.indexOf(x.moderator)])
  return (i, sd) => { const x = pair[i]; return x ? sd[x[0]] * sd[x[1]] : sd[i] }
}
const LOG2PI = Math.log(2 * Math.PI)
/** Limites da RMSEA: não centralidade em que o qui-quadrado observado fica no percentil 95 ou 5. */
function noncentral(chi2: number, df: number, upper: number): number {
  if (chiSquareUpperNoncentral(chi2, df, 0) > upper) return 0
  let [a, b] = [0, Math.max(chi2, df) * 4]
  for (let i = 0; i < 100; i++) { const m = (a + b) / 2; if (chiSquareUpperNoncentral(chi2, df, m) < upper) a = m; else b = m }
  return (a + b) / 2
}
export interface Adjusted {
  chi2: number
  df: number
  scaling: number
}
export function indices(model: Adjusted, base: Adjusted, N: number, groups = 1) {
  const excess = Math.max(model.chi2 - model.scaling * model.df, 0)
  const none = Math.max(base.chi2 - base.scaling * base.df, 0)
  const corrected = model.chi2 / model.scaling
  const size = (v: number) => (model.df ? Math.sqrt((Math.max(v, 0) * groups) / (N * model.df)) : 0)
  return {
    p: model.df ? chiSquareUpper(corrected, model.df) : 1,
    cfi: Math.max(none, excess) ? 1 - excess / Math.max(none, excess) : 1,
    tli: model.df ? 1 - ((model.chi2 / model.df - model.scaling) / (base.chi2 / base.df - base.scaling)) : 1,
    rmsea: size(excess),
    rmseaLow: model.df ? size(model.scaling * noncentral(corrected, model.df, 0.05)) : 0,
    rmseaHigh: model.df ? size(model.scaling * noncentral(corrected, model.df, 0.95)) : 0,
  }
}
/** Traço da correção no modelo saturado e no modelo sem relações, com as médias. */
export function saturatedTraces(g: GroupData, cases: Float64Array[], W: Float64Array) {
  const p = g.mean.length
  let four = 0
  const kurt = new Float64Array(p)
  for (const x of cases) {
    let d = 0
    for (let i = 0; i < p; i++) {
      let r = 0
      for (let j = 0; j < p; j++) r += W[i * p + j] * (x[j] - g.mean[j])
      const z = x[i] - g.mean[i]
      d += z * r
      kurt[i] += (z * z * z * z) / (g.S[i * p + i] ** 2 * cases.length)
    }
    four += (d * d) / cases.length
  }
  return { full: (four - p) / 2 + p, base: kurt.reduce((s, v) => s + (v - 1) / 2, 0) + p }
}
/** Acrescenta uma média livre por item, para a correção de Yuan-Bentler. */
export const withMeans = (s: Structure, mean: Float64Array, x: Float64Array): { s: Structure; x: Float64Array } => ({
  s: { ...s, means: true, free: s.free + s.p, cells: [...s.cells, ...Array.from(mean, (_, i): Cell => ({ group: 0, kind: 'nu', r: i, c: 0, par: s.free + i, value: 0 }))] },
  x: Float64Array.from([...x, ...mean]),
})

export function fitSem(spec: SemSpec, data: EngineData, measurement = false): Sem {
  const rows = data[0].map((_, r) => r).filter((r) => spec.indicators.every((_, c) => data[c][r] !== null))
  const { group, cases } = moments(spec.indicators.map((_, c) => Float64Array.from(data[c], (v) => v ?? 0)), rows)
  const p = spec.indicators.length
  const N = group.n
  const saturated = choleskyInverse(group.S, p)
  if (!saturated || N <= p) throw new ModelError('singular', 'covariâncias sem inversa')
  const d = drawSem(spec, group.S, measurement)
  const { structure: s, factors, items } = d
  const df = (p * (p + 1)) / 2 - s.free
  if (df < 0) throw new ModelError('singular', 'modelo sem graus de liberdade')
  const sol = maximize(s, [group], d.start)
  if (!sol?.converged) throw new ModelError('singular', 'o CB-SEM não convergiu')
  const m = withMeans(s, group.mean, sol.x)
  const H = observedInformation(m.s, m.x, [group])
  const inv = H && choleskyInverse(H, m.s.free)?.inverse
  if (!inv) throw new ModelError('singular', 'o CB-SEM não tem solução única')
  const q = m.s.free
  const J = crossInformation(m.s, m.x, [group], [cases])
  let trace = 0
  for (let i = 0; i < q * q; i++) trace += J[i] * inv[i]
  const JH = new Float64Array(q * q)
  for (let i = 0; i < q; i++) for (let k = 0; k < q; k++) { const v = J[i * q + k]; if (v) for (let j = 0; j < q; j++) JH[i * q + j] += v * inv[k * q + j] }
  const V = new Float64Array(q * q)
  for (let i = 0; i < q; i++) for (let k = 0; k < q; k++) { const v = inv[i * q + k] / N; for (let j = 0; j < q; j++) V[i * q + j] += v * JH[k * q + j] }

  const traces = saturatedTraces(group, cases, saturated.inverse)
  const chi2 = Math.max(0, N * (-2 * sol.f - saturated.logDet - p))
  const model: Adjusted = { chi2, df, scaling: df ? (traces.full - trace) / df : 1 }
  const baseDf = (p * (p - 1)) / 2
  const logs = Array.from({ length: p }, (_, i) => Math.log(group.S[i * (p + 1)])).reduce((a, b) => a + b, 0)
  const base: Adjusted = { chi2: N * (logs - saturated.logDet), df: baseDf, scaling: (traces.full - traces.base) / baseDf }

  const { Sigma, Omega } = implied(s, sol.x, 0, group)
  const k = factors.length
  const sd = Array.from({ length: p }, (_, i) => Math.sqrt(group.S[i * (p + 1)]))
  const residual = (i: number, j: number) => group.S[i * p + j] / (sd[i] * sd[j]) - Sigma[i * p + j] / (sd[i] * sd[j])
  let square = 0
  const residuals: Sem['residuals'] = []
  for (let i = 0; i < p; i++) for (let j = 0; j <= i; j++) {
    const r = residual(i, j)
    square += r * r
    if (i !== j) residuals.push({ a: items[j], b: items[i], value: r })
  }

  // Solução padronizada e os seus erros-padrão.
  const free = s.cells.filter((c) => c.kind === 'load' || c.kind === 'beta' || c.kind === 'psi')
  const factorScale = scaleOf(spec, factors)
  const standardOf = (x: ArrayLike<number>) => {
    const im = implied(s, x, 0, group)
    const [fs, xs] = [Array.from({ length: k }, (_, i) => Math.sqrt(im.Omega[i * (k + 1)])), Array.from({ length: p }, (_, i) => Math.sqrt(im.Sigma[i * (p + 1)]))]
    const { P } = matrices(s, x, 0)
    return Float64Array.from(free, (c) => {
      const v = c.par < 0 ? c.value : x[c.par]
      if (c.kind === 'load') return (v * fs[c.c]) / xs[c.r]
      if (c.kind === 'beta') return (v * factorScale(c.c, fs)) / fs[c.r]
      return c.r === c.c ? v / im.Omega[c.r * (k + 1)] : v / Math.sqrt(Math.abs(P[c.r * (k + 1)] * P[c.c * (k + 1)]))
    })
  }
  const standard = standardOf(sol.x)
  const D = Array.from({ length: s.free }, (_, j) => {
    const h = 1e-5 * Math.max(1, Math.abs(sol.x[j]))
    const [a, b] = [h, -h].map((e) => standardOf(sol.x.map((v, i) => (i === j ? v + e : v))))
    return a.map((v, i) => (v - b[i]) / (2 * h))
  })
  const deltaSe = (i: number) => { let r = 0; for (let a = 0; a < s.free; a++) if (D[a][i]) for (let b = 0; b < s.free; b++) r += D[a][i] * V[a * q + b] * D[b][i]; return r > 1e-14 ? Math.sqrt(r) : null }
  const inner = new Set((spec.dimensions ?? []).map((x) => x.id))
  const coefficients = free.map((c, i): Coefficient => {
    const [kind, from, to] = c.kind === 'load' ? (['load', factors[c.c], items[c.r]] as const)
      : c.kind === 'beta' ? ([inner.has(factors[c.r]) ? 'load' : 'path', factors[c.c], factors[c.r]] as const)
        : ([c.r === c.c ? 'variance' : 'covariance', factors[c.c], factors[c.r]] as const)
    const se = deltaSe(i)
    return {
      kind, from, to, value: c.par < 0 ? c.value : sol.x[c.par], se: c.par < 0 ? null : Math.sqrt(V[c.par * (q + 1)]),
      standard: standard[i], standardSe: se, p: se ? 2 * (1 - normalCdf(Math.abs(standard[i] / se))) : null,
    }
  })

  // Índices de modificação: ganho de liberar cada carga cruzada ou resíduo correlacionado.
  const taken = new Set(s.cells.map((c) => `${c.kind}${c.r},${c.c}`))
  const single = new Set(s.cells.filter((c) => c.kind === 'theta' && c.par < 0).map((c) => c.r))
  const extra: Cell[] = []
  for (let i = 0; i < p; i++) if (!single.has(i)) {
    for (let j = 0; j < k; j++) if (!taken.has(`load${i},${j}`) && s.cells.some((c) => c.kind === 'load' && c.c === j)) extra.push({ group: 0, kind: 'load', r: i, c: j, value: 0, par: -1 })
    for (let j = 0; j < i; j++) if (!single.has(j)) extra.push({ group: 0, kind: 'theta', r: i, c: j, value: 0, par: -1 })
  }
  const wide = s.free + extra.length
  const at0 = Float64Array.from({ length: wide }, (_, i) => (i < s.free ? sol.x[i] : 0))
  const ext = extra.map((c, i) => ({ ...c, par: s.free + i }))
  const e = expectedInformation({ ...s, cells: [...s.cells, ...ext], free: wide }, at0, [group])
  const inside = choleskyInverse(Float64Array.from({ length: s.free ** 2 }, (_, i) => e.info[Math.floor(i / s.free) * wide + (i % s.free)]), s.free)
  const suggestions = !inside ? [] : ext.flatMap((c): Suggestion[] => {
    let left = e.info[c.par * (wide + 1)]
    for (let a = 0; a < s.free; a++) { let r = 0; for (let b = 0; b < s.free; b++) r += inside.inverse[a * s.free + b] * e.info[b * wide + c.par]; left -= e.info[c.par * wide + a] * r }
    if (left < 1e-10) return []
    const change = e.gradient[c.par] / left
    const index = N * e.gradient[c.par] * change
    if (c.kind === 'load') return [{ kind: 'load', from: factors[c.c], to: items[c.r], index, change: (change * Math.sqrt(Omega[c.c * (k + 1)])) / Math.sqrt(Sigma[c.r * (p + 1)]) }]
    const { T } = matrices(s, sol.x, 0)
    return [{ kind: 'residual', from: items[c.c], to: items[c.r], index, change: change / Math.sqrt(Math.abs(T[c.r * (p + 1)] * T[c.c * (p + 1)])) }]
  })

  const correlations = factors.map((_, i) => factors.map((_, j) => Omega[i * k + j] / Math.sqrt(Omega[i * (k + 1)] * Omega[j * (k + 1)])))
  const improper = [
    ...s.cells.flatMap((c) => ((c.kind === 'theta' || c.kind === 'psi') && c.r === c.c && c.par >= 0 && sol.x[c.par] < 0 ? [c.kind === 'theta' ? items[c.r] : factors[c.r]] : [])),
    ...factors.flatMap((a, i) => factors.slice(0, i).flatMap((b, j) => (Math.abs(correlations[i][j]) > 1 ? [`${b}|${a}`] : []))),
  ]
  // As médias são saturadas e ficam fora da conta, como no lavaan.
  const parameters = s.free
  const logLik = N * sol.f - (N * p * LOG2PI) / 2
  const { P } = matrices(s, sol.x, 0)
  return {
    n: N,
    fit: { chi2, df, scaling: model.scaling, ...indices(model, base, N), srmr: Math.sqrt(square / ((p * (p + 1)) / 2)), aic: -2 * logLik + 2 * parameters, bic: -2 * logLik + Math.log(N) * parameters, parameters },
    coefficients,
    r2: Object.fromEntries(factors.flatMap((f, i) => (s.cells.some((c) => c.kind === 'beta' && c.r === i) ? [[f, 1 - P[i * (k + 1)] / Omega[i * (k + 1)]]] : []))),
    residuals: residuals.sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, 15),
    suggestions: suggestions.sort((a, b) => b.index - a.index).slice(0, 15),
    factors: factors.map((id) => {
      const l = coefficients.filter((c) => c.kind === 'load' && c.from === id).map((c) => c.standard)
      const sum = l.reduce((a, b) => a + b, 0)
      return { id, ave: l.reduce((a, b) => a + b * b, 0) / l.length, omega: sum ** 2 / (sum ** 2 + l.reduce((a, b) => a + 1 - b * b, 0)) }
    }),
    correlations, variances: factors.map((_, i) => Omega[i * (k + 1)]), improper,
  }
}
