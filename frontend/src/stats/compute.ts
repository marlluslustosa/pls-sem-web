import { analysisIds, computeOf, type AnalysisId, type Compute } from '../analyses/compute.ts'
import { roc, survival } from './clinic.ts'
import { compare, repeated } from './compare.ts'
import { canonical, discriminant } from './discriminant.ts'
import { factor, reliability } from './factor.ts'
import { inspect } from './inspect.ts'
import { process } from './process.ts'
import { regression } from './regression.ts'
import { agreement, crosstab, relate } from './relate.ts'
import { meta } from './meta.ts'
import { series } from './series.ts'
import { causal, did } from './causal.ts'
import { dyads, surface } from './pairs.ts'
import { dif } from './dif.ts'
import { itemsModel, types } from './latent.ts'
import { growth, panel, stability } from './longitudinal.ts'
import { multilevel } from './multilevel.ts'
import { network, networks } from './network.ts'
import type { DataCompute, DataOptions } from './types.ts'

/** Análises que usam só os dados, sem modelo desenhado. Ficam à parte: quem percorre `computes` supõe um modelo. */
export const dataComputes = {
  inspect, reliability, factor, items: itemsModel, dif, compare, crosstab, discriminant, types, causal, multilevel, network, networks, relate, regression, process, canonical, surface, dyads, repeated, did, growth, panel, stability, series, survival, agreement, roc, meta,
} satisfies Record<string, DataCompute<never, unknown>>
export type DataAnalysisId = keyof typeof dataComputes
export type DataOptionsOf<K extends DataAnalysisId> = Omit<Parameters<(typeof dataComputes)[K]['total']>[0], 'variables'>
export type DataResultOf<K extends DataAnalysisId> = ReturnType<(typeof dataComputes)[K]['finish']>
export const dataAnalysisIds = Object.keys(dataComputes) as DataAnalysisId[]
export const isDataAnalysis = (id: string): id is DataAnalysisId => id in dataComputes

/** Uma análise calculada e guardada no projeto. O mesmo tipo pode aparecer várias vezes. */
export interface DataRun {
  uid: string
  id: string
  /** Muda com os dados e com as opções; o desenho não interfere. */
  key: string
  options: DataOptions
  value: unknown
}

/** Para o Web Worker, que atende às análises do modelo e às dos dados. */
export const anyCompute = (id: AnalysisId | DataAnalysisId): Compute<unknown, unknown> =>
  (analysisIds as string[]).includes(id) ? computeOf(id as AnalysisId) : (dataComputes[id as DataAnalysisId] as unknown as Compute<unknown, unknown>)
