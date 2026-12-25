import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { summarize, type BootstrapStat } from '../core/bootstrap.ts'
import { estimateOriginal } from '../core/estimate.ts'
import { ModelError, prepare } from '../core/model.ts'
import { RRandom } from '../core/rng.ts'
import { Estimator } from '../core/solver.ts'

export interface RedundancyOptions {
  samples: number
  seed: number
  /** Constructo formativo, pelo identificador do motor. */
  construct: string
  /** Coluna com o item global. */
  column: string
  /** Valores do item global. Montados na hora de calcular. */
  values?: (number | null)[]
}
export interface Redundancy {
  samples: number
  failed: number
  seed: number
  n: number
  construct: string
  column: string
  path: BootstrapStat
}
const GLOBAL = 'x9999'

/** Modelo de dois constructos: o formativo explica uma pergunta global sobre o mesmo conceito. */
function model(spec: EngineSpec, data: EngineData, o: RedundancyOptions) {
  const c = spec.constructs.find((x) => x.id === o.construct)
  if (!c || !o.values) throw new ModelError('singular', 'constructo não encontrado')
  return prepare(
    { ...spec, dimensions: undefined, consistent: undefined, interactions: [], indicators: [...c.items, GLOBAL], constructs: [c, { id: 'c0', mode: 'A', items: [GLOBAL] }], paths: [[c.id, 'c0']] },
    [...c.items.map((x) => data[spec.indicators.indexOf(x)]), o.values, ...(spec.weighted ? [data[spec.indicators.length]] : [])],
  )
}

/** Análise de redundância: validade convergente de um constructo formativo (Cheah et al., 2018). */
export const redundancy = {
  total: (o: RedundancyOptions) => o.samples,
  chunk(spec: EngineSpec, data: EngineData, o: RedundancyOptions, from: number, to: number): Float64Array {
    const m = model(spec, data, o)
    const est = new Estimator(m)
    const rng = new RRandom(0)
    const idx = new Int32Array(m.n)
    const out = new Float64Array(to - from + 1).fill(NaN)
    for (let i = from; i <= to; i++) {
      rng.seed(o.seed + i)
      rng.withReplacement(m.n, idx)
      if (est.run(idx)) out[i - from] = est.paths()?.[1] ?? NaN
    }
    return out
  },
  finish(spec: EngineSpec, data: EngineData, o: RedundancyOptions, rows: Float64Array): Redundancy {
    const m = model(spec, data, o)
    const good = rows.filter(Number.isFinite)
    if (good.length < 2) throw new Error('nenhuma subamostra teve solução')
    return { samples: good.length, failed: rows.length - good.length, seed: o.seed, n: m.n, construct: o.construct, column: o.column, path: summarize(good, estimateOriginal(m).paths()![1], 0.05, 2) }
  },
}
