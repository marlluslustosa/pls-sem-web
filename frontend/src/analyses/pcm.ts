import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { predict } from '../core/predict.ts'
import { usedRows } from './scores.ts'

export interface PcmOptions {
  /** Repetições da validação cruzada, cada uma com outra divisão dos casos. */
  samples: number
  seed: number
}
const FOLDS = 10
interface Triple {
  from: string
  via: string
  to: string
}
export interface Pcm {
  samples: number
  seed: number
  folds: number
  routes: (Triple & {
    /** Erro sem usar os valores do mediador e usando, por indicador do destino. */
    items: { indicator: string; without: number; using: number }[]
    /** Parte do erro que o mediador elimina, na média dos indicadores. */
    pcm: number
  })[]
  skipped?: boolean
}
const isMeasured = (spec: EngineSpec, id: string) => !!spec.constructs.find((c) => c.id === id)?.items.every((i) => spec.indicators.includes(i))

/** Trajetos origem, mediador e destino em que os três são medidos por indicadores. */
export function triples(spec: EngineSpec): Triple[] {
  return spec.paths.flatMap(([via, to]) => spec.paths.filter(([, b]) => b === via).map(([from]) => ({ from, via, to })))
    .filter((r) => [r.from, r.via, r.to].every((id) => isMeasured(spec, id)))
}
/** Modelo só com o trajeto, sempre com o caminho direto (Danks, 2021). */
const isolated = (spec: EngineSpec, r: Triple): EngineSpec => ({
  ...spec, consistent: undefined, dimensions: undefined, weighted: undefined, missing: 'mean', interactions: [],
  constructs: [r.from, r.via, r.to].map((id) => spec.constructs.find((c) => c.id === id)!),
  paths: [[r.from, r.via], [r.from, r.to], [r.via, r.to]],
})
function setup(spec: EngineSpec, data: EngineData) {
  const rows = usedRows(spec, data)
  return triples(spec).map((r) => {
    const s = isolated(spec, r)
    const indicators = s.constructs.flatMap((c) => c.items)
    return { r, spec: { ...s, indicators }, data: indicators.map((i) => { const c = data[spec.indicators.indexOf(i)]; return rows.map((k) => c[k]) }), items: s.constructs[2].items }
  })
}

/** Contribuição do mediador para a predição: compara prever com e sem os valores observados dele. */
export const pcm = {
  total: (o: PcmOptions) => o.samples,
  chunk(spec: EngineSpec, data: EngineData, o: PcmOptions, from: number, to: number): Float64Array {
    const parts = setup(spec, data)
    const out: number[] = []
    for (let i = from; i <= to; i++)
      for (const p of parts)
        for (const technique of ['earliest', 'direct'] as const) {
          const r = predict(p.spec, p.data, { folds: FOLDS, reps: 1, seed: o.seed + i - 1, technique })
          out.push(...p.items.map((x) => r.items.find((q) => q.indicator === x)!.plsRmse ?? NaN))
        }
    return Float64Array.from(out)
  },
  finish(spec: EngineSpec, _data: EngineData, o: PcmOptions, rows: Float64Array): Pcm {
    const list = triples(spec)
    const width = rows.length / o.samples
    const mean = (k: number) => { let s = 0; for (let i = 0; i < o.samples; i++) s += rows[i * width + k]; return s / o.samples }
    let k = 0
    const routes = list.map((r) => {
      const { items } = spec.constructs.find((c) => c.id === r.to)!
      const at = k
      k += 2 * items.length
      const out = items.map((indicator, q) => ({ indicator, without: mean(at + q), using: mean(at + items.length + q) }))
      return { ...r, items: out, pcm: out.reduce((s, v) => s + (v.without - v.using) / v.without, 0) / out.length }
    })
    return { samples: o.samples, seed: o.seed, folds: FOLDS, routes, ...(spec.dimensions ? { skipped: true } : {}) }
  },
}
