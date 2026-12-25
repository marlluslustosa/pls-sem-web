import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { studentTwoTailed } from '../core/distributions.ts'
import { estimate } from '../core/estimate.ts'
import { ModelError } from '../core/model.ts'
import { predict } from '../core/predict.ts'
import { search, type Search } from './search.ts'

/** Outro modelo do projeto, com pelo menos um resultado em comum com o atual. */
export interface Rival {
  id: string
  name: string
  /** Desenho no momento da conta; se mudar, a comparação perde a validade. */
  design: string
  /** Resultado do modelo atual → o mesmo resultado neste. */
  shared: Record<string, string>
  spec: EngineSpec
  data: EngineData
}
export interface ModelsOptions {
  samples: number
  seed: number
  /** Nome do modelo atual. */
  name?: string
  rivals?: Rival[]
}
export interface Models {
  samples: number
  seed: number
  n: number
  rivals: { id: string; name: string; design: string }[]
  /** Mudanças de uma seta e setas invertíveis no modelo atual. */
  search?: Search
  /** BIC e AIC com PLS consistente; a predição é sempre do PLS comum. */
  consistent?: boolean
  outcomes: {
    construct: string
    /** O primeiro é o modelo atual. */
    models: {
      name: string
      predictors: number
      r2adj: number | null
      bic: number | null
      aic: number | null
      /** Peso de Akaike sobre o BIC e sobre o AIC: a chance relativa de ser o melhor do conjunto. */
      bicWeight: number | null
      aicWeight: number | null
      /** Erro quadrático médio de predição, e o teste contra o modelo atual. */
      loss: number | null
      t: number | null
      p: number | null
    }[]
  }[]
}
const FOLDS = 10

/** Com exclusão de casos, todos os modelos usam as mesmas linhas: só assim se comparam. */
function aligned(spec: EngineSpec, data: EngineData, o: ModelsOptions): { spec: EngineSpec; data: EngineData }[] {
  const all = [{ spec, data }, ...o.rivals!]
  if (spec.missing === 'mean') return all
  const keep = data[0].map((_, r) => r).filter((r) => all.every((m) => m.data.every((c) => c[r] !== null)))
  return all.map((m) => ({ spec: m.spec, data: m.data.map((c) => keep.map((r) => c[r])) }))
}
const outcomesOf = (o: ModelsOptions, spec: EngineSpec) => spec.constructs.map((c) => c.id).filter((id) => o.rivals!.some((r) => r.shared[id]))
/** Nome do resultado dentro do modelo `m`; o zero é o atual. */
const nameIn = (o: ModelsOptions, m: number, id: string): string | undefined => (m ? o.rivals![m - 1].shared[id] : id)

export const models = {
  total: (o: ModelsOptions) => (o.rivals?.length ? o.samples : 1),
  /** Uma linha por repetição da validação cruzada: a perda de cada caso, resultado e modelo. */
  chunk(spec: EngineSpec, data: EngineData, o: ModelsOptions, from: number, to: number): Float64Array {
    const all = aligned(spec, data, o)
    const ids = outcomesOf(o, spec)
    const n = all[0].data[0].length
    if (!ids.length) return new Float64Array(to - from + 1)
    const width = n * ids.length * all.length
    const out = new Float64Array((to - from + 1) * width).fill(NaN)
    all.forEach((m, k) => {
      for (let i = from; i <= to; i++)
        predict(m.spec, m.data, { folds: FOLDS, reps: 1, seed: o.seed + i - 1, technique: 'direct' }, undefined, (judged, losses) => {
          ids.forEach((id, q) => {
            const own = nameIn(o, k, id)
            const at = own ? judged.indexOf(own) : -1
            if (at >= 0) for (let r = 0; r < n; r++) out[(i - from) * width + (k * ids.length + q) * n + r] = losses[r * judged.length + at]
          })
        })
    })
    return out
  },
  finish(spec: EngineSpec, data: EngineData, o: ModelsOptions, rows: Float64Array): Models {
    const all = aligned(spec, data, o)
    const ids = outcomesOf(o, spec)
    const n = all[0].data[0].length
    if (n < 2 * FOLDS) throw new ModelError('tooFewRows', 'poucas linhas em comum')
    const width = n * ids.length * all.length
    const reps = ids.length ? rows.length / width : 0
    const loss = (k: number, q: number) => Float64Array.from({ length: n }, (_, r) => {
      let s = 0
      for (let i = 0; i < reps; i++) s += rows[i * width + (k * ids.length + q) * n + r] / reps
      return s
    })
    const fits = all.map((m) => estimate(m.spec, m.data))
    return {
      samples: reps, seed: o.seed, n,
      ...(spec.consistent ? { consistent: true } : {}),
      search: search(all[0].spec, all[0].data),
      rivals: o.rivals!.map(({ id, name, design }) => ({ id, name, design })),
      outcomes: ids.map((construct, q) => {
        const base = loss(0, q)
        const list = all.flatMap((m, k) => {
          const id = nameIn(o, k, construct)
          if (!id) return []
          const at = fits[k].ids.indexOf(id)
          const predictors = m.spec.paths.filter(([, to]) => to === id).length
          // Escores de variância 1: a soma dos quadrados é (1 − R²)(n − 1), como no seminr.
          const deviance = n * Math.log(((1 - fits[k].r2[at]!) * (n - 1)) / n)
          const own = loss(k, q)
          const mean = own.reduce((s, v) => s + v, 0) / n
          const gap = own.map((v, r) => v - base[r])
          const d = gap.reduce((s, v) => s + v, 0) / n
          const t = k ? d / Math.sqrt(gap.reduce((s, v) => s + (v - d) ** 2, 0) / (n - 1) / n) : NaN
          return [{
            name: k ? o.rivals![k - 1].name : o.name!, predictors, r2adj: fits[k].r2adj[at],
            bic: deviance + (predictors + 1) * Math.log(n), aic: deviance + 2 * (predictors + 1),
            loss: Number.isFinite(mean) ? mean : null, t: Number.isFinite(t) ? t : null, p: Number.isFinite(t) ? studentTwoTailed(t, n - 1) : null,
          }]
        })
        const weights = (key: 'bic' | 'aic') => {
          const best = Math.min(...list.map((m) => m[key]))
          const likely = list.map((m) => Math.exp(-0.5 * (m[key] - best)))
          return likely.map((v) => v / likely.reduce((a, b) => a + b, 0))
        }
        const [bicWeight, aicWeight] = [weights('bic'), weights('aic')]
        return { construct, models: list.map((m, i) => ({ ...m, bicWeight: bicWeight[i], aicWeight: aicWeight[i] })) }
      }),
    }
  },
}
