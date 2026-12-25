import { constructScores } from '../core/estimate.ts'
import type { EngineInput } from '../model/toEngine.ts'
import { isMissing, type Dataset, type Model } from '../model/types.ts'

/** O que o relatório precisa saber dos dados. Com isto, ele se refaz sem eles. */
export interface ReportFacts {
  data: string
  rows: number
  /** Casos fictícios, vindos de uma matriz (desde a 2.0). */
  matrix?: true
  /** Células ausentes nos indicadores usados. */
  lost: number
  /** Média e desvio-padrão do produto dos escores, por termo de interação, e faixa observada do moderador (desde a 1.2). */
  products: Record<string, { mean: number; sd: number; range?: [number, number] }>
}

export function reportFacts(model: Model, dataset: Dataset, input: EngineInput): ReportFacts {
  const used = new Set(model.constructs.flatMap((c) => c.items))
  const lost = dataset.columns
    .filter((c) => used.has(c.name) && c.kind === 'number')
    .reduce((s, c) => s + (c.values as (number | null)[]).filter((v) => isMissing(v, dataset.missingCodes)).length, 0)
  const products = input.spec.interactions.length ? Object.fromEntries(constructScores(input.spec, input.data).products) : {}
  return { data: dataset.name, rows: dataset.rows, lost, products, ...(dataset.matrix ? { matrix: true as const } : {}) }
}
