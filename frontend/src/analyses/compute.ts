import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { curves } from './curves.ts'
import { exactFit } from './exactFit.ts'
import { groups } from './groups.ts'
import { models } from './models.ts'
import { nca } from './nca.ts'

/**
 * Parte de cálculo de uma análise. O trabalho se divide em linhas independentes
 * (subamostras, permutações…), que os Web Workers repartem; `finish` as resume.
 */
export interface Compute<O, R> {
  /** Quantas linhas calcular. */
  total(o: O): number
  /** Linhas `from`..`to`, a partir de 1, cada uma com o mesmo número de colunas. */
  chunk(spec: EngineSpec, data: EngineData, o: O, from: number, to: number): Float64Array
  finish(spec: EngineSpec, data: EngineData, o: O, rows: Float64Array): R
}

export const computes = { exactFit, curves, models, nca, groups } satisfies Record<string, Compute<never, unknown>>
export type AnalysisId = keyof typeof computes
export type OptionsOf<K extends AnalysisId> = Parameters<(typeof computes)[K]['total']>[0]
export type ResultOf<K extends AnalysisId> = ReturnType<(typeof computes)[K]['finish']>
/** Parte do relatório que mostra cada análise. */
export const sectionOf: Record<AnalysisId, string> = { exactFit: 'exact-fit', curves: 'curves', models: 'models', nca: 'nca', groups: 'groups' }
export const analysisIds = Object.keys(computes) as AnalysisId[]

/** Visão sem tipos específicos, para quem trata todas do mesmo jeito. */
export const computeOf = (id: AnalysisId) => computes[id] as unknown as Compute<unknown, unknown>
