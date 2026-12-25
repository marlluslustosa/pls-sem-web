import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { summarize, type BootstrapStat } from '../core/bootstrap.ts'
import { estimateOriginal } from '../core/estimate.ts'
import { prepare, type Prepared } from '../core/model.ts'
import { RRandom } from '../core/rng.ts'
import { Estimator, scoreOf } from '../core/solver.ts'

export interface CurvesOptions {
  samples: number
  seed: number
}
export interface Curves {
  samples: number
  failed: number
  seed: number
  paths: {
    from: string
    to: string
    /** Coeficientes de x e de x², com os escores padronizados. */
    linear: number
    quadratic: BootstrapStat
    f2: number | null
    /** Reta estimada no modelo original, sem o termo ao quadrado. */
    straight: number
    /** Faixa observada de x e ponto em que a curva muda de direção, se estiver nela. */
    range: [number, number]
    turn: number | null
    points: { x: number; y: number }[]
  }[]
  /** Caminhos sem teste: a origem tem só dois valores. */
  skipped: [string, string][]
  /** O modelo pedia o PLS consistente, que não se aplica aqui. */
  plain?: boolean
}
const TERM = 'quadrado'

/** Um modelo por caminho, com o quadrado da origem apontando para o destino. */
function setup(spec: EngineSpec, data: EngineData) {
  // O PLS consistente não corrige termos não lineares.
  const base = { ...spec, consistent: undefined }
  const m = prepare(base, data)
  const est = estimateOriginal(m)
  const score = (k: number) => Float64Array.from({ length: m.n }, (_, i) => scoreOf(est.data.Z, i * est.data.width, m.full.items[k], est.full.weights))
  const tested: { from: string; to: string; m: Prepared }[] = []
  const skipped: [string, string][] = []
  for (const [from, to] of spec.paths) {
    const a = m.ids.indexOf(from)
    if (a >= m.measured) continue
    if (new Set(Array.from(score(a), (v) => v.toFixed(8))).size < 3) skipped.push([from, to])
    else tested.push({ from, to, m: prepare({ ...base, interactions: [...spec.interactions, { id: TERM, iv: from, moderator: from }], paths: [...spec.paths, [TERM, to]] }, data) })
  }
  return { m, est, score, tested, skipped }
}
const coefficient = (e: Estimator, m: Prepared, from: string, to: string) => e.paths()?.[m.ids.indexOf(from) * m.full.c + m.ids.indexOf(to)] ?? NaN

export const curves = {
  total: (o: CurvesOptions) => o.samples,
  chunk(spec: EngineSpec, data: EngineData, o: CurvesOptions, from: number, to: number): Float64Array {
    const { m, tested } = setup(spec, data)
    const width = Math.max(1, tested.length)
    const out = new Float64Array((to - from + 1) * width).fill(NaN)
    const estimators = tested.map((t) => new Estimator(t.m))
    const rng = new RRandom(0)
    const idx = new Int32Array(m.n)
    for (let i = from; i <= to; i++) {
      rng.seed(o.seed + i)
      rng.withReplacement(m.n, idx)
      tested.forEach((t, k) => { if (estimators[k].run(idx)) out[(i - from) * width + k] = coefficient(estimators[k], t.m, TERM, t.to) })
    }
    return out
  },
  finish(spec: EngineSpec, data: EngineData, o: CurvesOptions, rows: Float64Array): Curves {
    const { m, est, score, tested, skipped } = setup(spec, data)
    const width = Math.max(1, tested.length)
    const total = rows.length / width
    const r2 = (e: Estimator, p: Prepared, to: string) => e.full.r2(p.ids.indexOf(to), e.full.paths()!)
    let failed = 0
    const paths = tested.map((t, k) => {
      const values = Float64Array.from({ length: total }, (_, i) => rows[i * width + k]).filter(Number.isFinite)
      failed = Math.max(failed, total - values.length)
      if (values.length < 2) throw new Error('nenhuma subamostra teve solução')
      const e = estimateOriginal(t.m)
      const [linear, square] = [coefficient(e, t.m, t.from, t.to), coefficient(e, t.m, TERM, t.to)]
      const [with2, without] = [r2(e, t.m, t.to), r2(est, m, t.to)]
      const [x, y] = [score(m.ids.indexOf(t.from)), score(m.ids.indexOf(t.to))]
      const range: [number, number] = [x.reduce((a, b) => Math.min(a, b)), x.reduce((a, b) => Math.max(a, b))]
      const turn = -linear / (2 * square)
      const step = Math.ceil(m.n / 400)
      return {
        from: t.from, to: t.to, linear, quadratic: summarize(values, square, 0.05, 2), f2: with2 < 1 ? (with2 - without) / (1 - with2) : null,
        straight: coefficient(est, m, t.from, t.to), range, turn: turn > range[0] && turn < range[1] ? turn : null,
        points: Array.from({ length: Math.ceil(m.n / step) }, (_, i) => ({ x: Math.round(1000 * x[i * step]) / 1000, y: Math.round(1000 * y[i * step]) / 1000 })),
      }
    })
    return { samples: total - failed, failed, seed: o.seed, paths, skipped, ...(spec.consistent ? { plain: true } : {}) }
  },
}
