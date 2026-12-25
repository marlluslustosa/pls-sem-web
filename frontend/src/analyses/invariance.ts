import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { choleskyInverse, crossInformation, implied, maximize, observedInformation, type Cell, type GroupData, type Structure } from '../core/covariance.ts'
import { chiSquareUpper, normalCdf } from '../core/distributions.ts'
import { ModelError } from '../core/model.ts'
import { drawSem, indices, moments, saturatedTraces, type Adjusted } from '../core/sem.ts'
import type { GroupsOptions } from './groups.ts'

export type InvarianceOptions = Omit<GroupsOptions, 'samples' | 'seed'>
export type Level = 'configural' | 'metric' | 'scalar' | 'strict'
export interface Step {
  level: Level
  chi2: number
  df: number
  scaling: number
  cfi: number
  rmsea: number
  /** Comparação com o passo anterior. */
  change?: { chi2: number; df: number; p: number; cfi: number; rmsea: number }
}
export interface Invariance {
  column: string
  a: { name: string; n: number }
  b: { name: string; n: number }
  steps: Step[]
  /** Diferença das médias dos fatores (segundo grupo menos o primeiro), em desvios-padrão do primeiro. */
  means: { id: string; value: number; p: number }[]
  /** Itens cuja igualdade mais pesa em cada passo. */
  worst: { level: 'metric' | 'scalar'; item: string; factor: string; index: number }[]
}
const LEVELS: Level[] = ['configural', 'metric', 'scalar', 'strict']

/** Repete a CFA nos dois grupos e iguala o que cada passo pede. */
function layout(one: ReturnType<typeof drawSem>, groups: GroupData[], level: number, free?: { kind: 'load' | 'nu'; item: number }) {
  const { p, k } = one.structure
  const cells: Cell[] = []
  const start: number[] = []
  const shared = new Map<string, number>()
  const single = new Set(one.structure.cells.filter((c) => c.kind === 'theta' && c.par < 0).map((c) => c.r))
  const add = (g: number, c: Omit<Cell, 'group' | 'par' | 'value'>, value: number, equal: boolean) => {
    const key = `${c.kind}${c.r},${c.c}`
    let par = equal ? shared.get(key) : undefined
    if (par === undefined) { par = start.push(value) - 1; if (equal) shared.set(key, par) }
    cells.push({ ...c, group: g, par, value })
  }
  groups.forEach((d, g) => {
    for (const c of one.structure.cells) {
      if (c.par < 0) { cells.push({ ...c, group: g }); continue }
      const ratio = c.kind === 'theta' || c.kind === 'psi' ? 1 : 0
      const value = c.kind === 'theta' ? d.S[c.r * (p + 1)] * 0.5 : c.kind === 'psi' && c.r === c.c ? one.start[c.par] * ratio : one.start[c.par]
      add(g, c, value, (c.kind === 'load' && level >= 1 && !(free?.kind === 'load' && free.item === c.r)) || (c.kind === 'theta' && level >= 3))
    }
    for (let i = 0; i < p; i++) add(g, { kind: 'nu', r: i, c: 0 }, d.mean[i], level >= 2 && !(free?.kind === 'nu' && free.item === i))
    if (level >= 2 && g) for (let j = 0; j < k; j++) add(g, { kind: 'alpha', r: j, c: 0 }, 0, false)
  })
  const structure: Structure = { p, k, cells, free: start.length, means: true }
  return { structure, start: Float64Array.from(start), single }
}
type Fitted = Adjusted & { x: Float64Array; structure: Structure; covariance: Float64Array }
function fitted(l: ReturnType<typeof layout>, groups: GroupData[], cases: Float64Array[][], saturated: { f: number; trace: number }, robust = true): Fitted | null {
  const s = l.structure
  const N = groups.reduce((a, g) => a + g.n, 0)
  const sol = maximize(s, groups, l.start)
  if (!sol?.converged) return null
  const df = groups.length * ((s.p * (s.p + 3)) / 2) - s.free
  const chi2 = Math.max(0, N * (-2 * sol.f - saturated.f))
  if (!robust) return { chi2, df, scaling: 1, x: sol.x, structure: s, covariance: new Float64Array(0) }
  const H = observedInformation(s, sol.x, groups)
  const inv = H && choleskyInverse(H, s.free)?.inverse
  if (!inv) return null
  const q = s.free
  const J = crossInformation(s, sol.x, groups, cases)
  const JH = new Float64Array(q * q)
  const V = new Float64Array(q * q)
  for (let i = 0; i < q; i++) for (let k = 0; k < q; k++) if (J[i * q + k]) for (let j = 0; j < q; j++) JH[i * q + j] += J[i * q + k] * inv[k * q + j]
  for (let i = 0; i < q; i++) for (let k = 0; k < q; k++) for (let j = 0; j < q; j++) V[i * q + j] += (inv[i * q + k] * JH[k * q + j]) / N
  let trace = 0
  for (let i = 0; i < q; i++) trace += JH[i * (q + 1)]
  return { chi2, df, scaling: (saturated.trace - trace) / df, x: sol.x, structure: s, covariance: V }
}

/** Queda do CFI e alta do RMSEA toleradas; em amostras de até 300 casos os limites são mais rígidos (Chen, 2007). */
export const tolerated = (n: number) => (n <= 300 ? { cfi: 0.005, rmsea: 0.01 } : { cfi: 0.01, rmsea: 0.015 })
export const holds = (s: Step, n: number) => !s.change || (s.change.cfi >= -tolerated(n).cfi && s.change.rmsea <= tolerated(n).rmsea)

/** Invariância da mensuração em fatores comuns: forma, cargas, interceptos e resíduos (Cheung e Rensvold, 2002). */
export const invariance = {
  total: (_: InvarianceOptions) => 1,
  chunk: () => new Float64Array(1),
  finish(raw: EngineSpec, data: EngineData, o: InvarianceOptions): Invariance {
    const spec: EngineSpec = { ...raw, interactions: [], dimensions: undefined, constructs: [...raw.constructs, ...(raw.dimensions ?? [])].filter((c) => c.items.every((i) => raw.indicators.includes(i))) }
    const columns = spec.indicators.map((_, c) => Float64Array.from(data[c], (v) => v ?? 0))
    const rows = [1, 2].map((g) => o.member!.flatMap((m, r) => (m === g && spec.indicators.every((_, c) => data[c][r] !== null) ? [r] : [])))
    const p = spec.indicators.length
    if (rows.some((r) => r.length <= p + 1)) throw new ModelError('group', 'grupo pequeno demais')
    const parts = rows.map((r) => moments(columns, r))
    const [groups, cases] = [parts.map((x) => x.group), parts.map((x) => x.cases)]
    const N = groups.reduce((a, g) => a + g.n, 0)
    const inv = groups.map((g) => choleskyInverse(g.S, p))
    if (inv.some((x) => !x)) throw new ModelError('group', 'grupo sem solução')
    const traces = groups.map((g, i) => saturatedTraces(g, cases[i], inv[i]!.inverse))
    const saturated = { f: groups.reduce((a, g, i) => a + (g.n / N) * (inv[i]!.logDet + p), 0), trace: traces.reduce((a, x) => a + x.full, 0) }
    const baseDf = groups.length * ((p * (p - 1)) / 2)
    const base: Adjusted = {
      df: baseDf, scaling: (saturated.trace - traces.reduce((a, x) => a + x.base, 0)) / baseDf,
      chi2: groups.reduce((a, g, i) => a + g.n * (Array.from({ length: p }, (_, j) => Math.log(g.S[j * (p + 1)])).reduce((x, v) => x + v, 0) - inv[i]!.logDet), 0),
    }
    const pooled = drawSem({ ...spec, paths: [] }, groups[0].S, true)
    const fits = LEVELS.map((_, i) => fitted(layout(pooled, groups, i), groups, cases, saturated))
    if (!fits[0]) throw new ModelError('group', 'grupo sem solução')
    const steps: Step[] = []
    for (const [i, f] of fits.entries()) {
      if (!f) break
      const now = indices(f, base, N, 2)
      const step: Step = { level: LEVELS[i], chi2: f.chi2, df: f.df, scaling: f.scaling, cfi: now.cfi, rmsea: now.rmsea }
      const last = steps.at(-1)
      if (last) {
        // Diferença corrigida de Satorra e Bentler (2001).
        const df = f.df - last.df
        const c = (f.df * f.scaling - last.df * last.scaling) / df
        const chi2 = (f.chi2 - last.chi2) / c
        step.change = { chi2, df, p: c > 0 ? chiSquareUpper(chi2, df) : NaN, cfi: now.cfi - last.cfi, rmsea: now.rmsea - last.rmsea }
      }
      steps.push(step)
    }
    // Quanto o ajuste melhora ao soltar um item de cada vez.
    const factorOf = new Map(pooled.structure.cells.filter((c) => c.kind === 'load').map((c) => [c.r, pooled.factors[c.c]]))
    const worst = ([['metric', 1, 'load'], ['scalar', 2, 'nu']] as const).flatMap(([level, i, kind]) => {
      const f = fits[i]
      if (!f || steps[i]?.change === undefined || holds(steps[i], N)) return []
      return spec.indicators.flatMap((item, r) => {
        const cell = pooled.structure.cells.find((c) => c.kind === 'load' && c.r === r)!
        if (kind === 'load' ? cell.par < 0 : layout(pooled, groups, 0).single.has(r)) return []
        const g = fitted(layout(pooled, groups, i, { kind, item: r }), groups, cases, saturated, false)
        return g ? [{ level, item, factor: factorOf.get(r)!, index: f.chi2 - g.chi2 }] : []
      }).sort((a, b) => b.index - a.index).slice(0, 3)
    })
    const scalar = fits[2]
    const means = !scalar ? [] : pooled.factors.map((id, j) => {
      const par = scalar.structure.cells.find((c) => c.kind === 'alpha' && c.r === j)!.par
      const sd = Math.sqrt(implied(scalar.structure, scalar.x, 0, groups[0]).Omega[j * (pooled.structure.k + 1)])
      const z = scalar.x[par] / Math.sqrt(scalar.covariance[par * (scalar.structure.free + 1)])
      return { id, value: scalar.x[par] / sd, p: 2 * (1 - normalCdf(Math.abs(z))) }
    })
    return { column: o.column, a: { name: o.a, n: groups[0].n }, b: { name: o.b, n: groups[1].n }, steps, means, worst }
  },
}
