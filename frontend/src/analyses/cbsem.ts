import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { quantile } from '../core/bootstrap.ts'
import { choleskyInverse, implied, lower, maximize } from '../core/covariance.ts'
import { estimate } from '../core/estimate.ts'
import { ModelError } from '../core/model.ts'
import { RRandom } from '../core/rng.ts'
import { drawSem, fitSem, moments, scaleOf, type Sem, type SemSpec } from '../core/sem.ts'
import { drawingWithProducts, instruments, twoSteps, type Instrumental } from '../core/semChecks.ts'
import { sparse, type Sparse } from '../core/sparse.ts'
import { chiSquareUpper } from '../core/distributions.ts'

export interface CbsemOptions {
  /** Subamostras do bootstrapping; 0 usa só os erros-padrão robustos. */
  samples: number
  seed: number
}
export interface Cbsem {
  measurement: Sem
  full: Sem
  /** O desenho liga todos os fatores: os dois ajustes são o mesmo. */
  same: boolean
  /** O que o desenho deixa de fora em relação à mensuração: diferença do qui-quadrado, com correção. */
  difference?: { chi2: number; df: number; p: number }
  /** Os mesmos caminhos por outras duas contas, na ordem de `full.coefficients`. */
  checks: { steps: (number | null)[]; miiv: (number | null)[]; equations: Instrumental[] }
  /** O mesmo desenho no PLS-SEM, na ordem de `full.coefficients`. */
  pls: (number | null)[]
  /** Setas que ficam sob penalidade; só com três ou mais setas para o mesmo destino. */
  sparse?: Sparse
  bootstrap?: { samples: number; failed: number; seed: number; bollenStine: number; limits: [number, number][] }
}
/** Só fatores comuns: nem formativo com vários itens, nem moderação junto com ordem superior. */
export const fitsCbsem = (spec: EngineSpec) => !(spec.interactions.length && spec.dimensions) && [...spec.constructs, ...(spec.dimensions ?? [])].every((c) => c.mode === 'A' || c.items.length === 1)
const plain = (spec: EngineSpec): EngineSpec => ({ ...spec, consistent: undefined, method: undefined, correlations: undefined, weighted: undefined })

function setup(raw: EngineSpec, original: EngineData) {
  const { spec, data } = drawingWithProducts(plain(raw), original)
  const rows = data[0].map((_, r) => r).filter((r) => spec.indicators.every((_, c) => data[c][r] !== null))
  const { group, cases } = moments(spec.indicators.map((_, c) => Float64Array.from(data[c], (v) => v ?? 0)), rows)
  return { spec, group, cases }
}
/** Cargas e caminhos padronizados, na ordem das células; as variâncias ficam de fora. */
function standardized(spec: SemSpec, d: ReturnType<typeof drawSem>, x: Float64Array, g: Parameters<typeof implied>[3]) {
  const { Sigma, Omega } = implied(d.structure, x, 0, g)
  const { p, k } = d.structure
  const sd = d.factors.map((_, i) => Math.sqrt(Omega[i * (k + 1)]))
  const scale = scaleOf(spec, d.factors)
  return d.structure.cells.filter((c) => c.kind === 'load' || c.kind === 'beta').map((c) => {
    const v = c.par < 0 ? c.value : x[c.par]
    return (v * (c.kind === 'beta' ? scale(c.c, sd) : sd[c.c])) / Math.sqrt(c.kind === 'load' ? Sigma[c.r * (p + 1)] : Omega[c.r * (k + 1)])
  })
}

export const cbsem = {
  total: (o: CbsemOptions) => Math.max(1, o.samples),
  /** Cada linha: qui-quadrado de Bollen-Stine e coeficientes padronizados de uma subamostra. */
  chunk(raw: EngineSpec, data: EngineData, o: CbsemOptions, from: number, to: number): Float64Array {
    if (!o.samples) return new Float64Array(1)
    const { spec, group, cases } = setup(raw, data)
    const d = drawSem(spec, group.S)
    const first = maximize(d.structure, [group], d.start)
    if (!first?.converged) throw new ModelError('singular', 'o CB-SEM não convergiu')
    const p = spec.indicators.length
    const { Sigma } = implied(d.structure, first.x, 0, group)
    // Dados girados para que o modelo seja verdadeiro neles (Bollen e Stine, 1992).
    const [LS, LM] = [lower(group.S, p), lower(Sigma, p)]
    const turned = cases.map((x) => {
      const z = new Float64Array(p)
      for (let i = 0; i < p; i++) { let r = x[i] - group.mean[i]; for (let j = 0; j < i; j++) r -= LS[i * p + j] * z[j]; z[i] = r / LS[i * p + i] }
      return Float64Array.from({ length: p }, (_, i) => { let r = 0; for (let j = 0; j <= i; j++) r += LM[i * p + j] * z[j]; return r })
    })
    const columns = (list: Float64Array[]) => Array.from({ length: p }, (_, j) => Float64Array.from(list, (x) => x[j]))
    const [own, null0] = [columns(cases), columns(turned)]
    const width = 1 + d.structure.cells.filter((c) => c.kind === 'load' || c.kind === 'beta').length
    const out = new Float64Array((to - from + 1) * width).fill(NaN)
    const rng = new RRandom(0)
    for (let b = from; b <= to; b++) {
      rng.seed(o.seed + b)
      const pick = Array.from(rng.withReplacement(cases.length, new Int32Array(cases.length)))
      const at = (b - from) * width
      const [a, z] = [moments(own, pick).group, moments(null0, pick).group]
      const [fa, fz] = [a, z].map((g) => maximize(d.structure, [g], first.x, 300, 1e-12))
      const inv = choleskyInverse(z.S, p)
      if (fz?.converged && inv) out[at] = Math.max(0, group.n * (-2 * fz.f - inv.logDet - p))
      if (fa?.converged) out.set(standardized(spec, d, fa.x, a), at + 1)
    }
    return out
  },
  finish(raw: EngineSpec, original: EngineData, o: CbsemOptions, rows: Float64Array): Cbsem {
    const { spec, data } = drawingWithProducts(plain(raw), original)
    const full = fitSem(spec, data)
    const measurement = fitSem(spec, data, true)
    const e = estimate({ ...plain(raw), missing: 'casewise' }, original)
    const all = [e, ...(e.lower ? [e.lower] : [])]
    const pls = full.coefficients.map((c) => {
      for (const x of all) {
        if (c.kind === 'path') { const [i, j] = [x.ids.indexOf(c.from), x.ids.indexOf(c.to)]; if (i >= 0 && j >= 0 && x.paths[i][j] !== null) return x.paths[i][j] }
        if (c.kind === 'load') { const i = x.indicators.indexOf(c.to); if (i >= 0) return x.loadings[i] }
      }
      return null
    })
    const same = full.fit.df === measurement.fit.df
    const equations = instruments(spec, data, full)
    const steps = twoSteps(spec, measurement)
    const of = (get: (from: string, to: string) => number | undefined) => full.coefficients.map((c) => (c.kind === 'path' ? get(c.from, c.to) ?? null : null))
    const out: Cbsem = {
      full, measurement, same, pls,
      checks: { steps: of((a, b) => steps?.get(`${a}>${b}`)), miiv: of((a, b) => equations.find((e) => e.to === b)?.paths.find((x) => x.from === a)?.standard), equations },
    }
    // Com moderação, a diferença também conta o que o produto não explica, e isso não é um caminho esquecido.
    if (!same && !spec.products) {
      // Satorra e Bentler (2001): a diferença tem a sua própria correção.
      const [a, b] = [full.fit, measurement.fit]
      const df = a.df - b.df
      const scaling = (a.scaling * a.df - b.scaling * b.df) / df
      if (df > 0 && scaling > 0) { const chi2 = Math.max(0, a.chi2 - b.chi2) / scaling; out.difference = { chi2, df, p: chiSquareUpper(chi2, df) } }
    }
    if (!spec.products && spec.paths.some(([, b]) => spec.paths.filter(([, y]) => y === b).length > 2)) { const s = sparse(spec, data); if (s) out.sparse = s }
    if (!o.samples) return out
    const kept = full.coefficients.flatMap((c, i) => (c.kind === 'load' || c.kind === 'path' ? [i] : []))
    const width = kept.length + 1
    const column = (k: number) => Float64Array.from({ length: rows.length / width }, (_, b) => rows[b * width + k]).filter(Number.isFinite)
    const tests = column(0)
    const one = column(1)
    if (tests.length < 20 || one.length < 20) throw new ModelError('group', 'poucas subamostras com solução')
    const limits = full.coefficients.map((): [number, number] => [NaN, NaN])
    kept.forEach((i, k) => { const v = column(k + 1).sort(); limits[i] = [quantile(v, 0.025), quantile(v, 0.975)] })
    out.bootstrap = { samples: one.length, failed: o.samples - one.length, seed: o.seed, bollenStine: tests.filter((t) => t >= full.fit.chi2).length / tests.length, limits }
    return out
  },
}
