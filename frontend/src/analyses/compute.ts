import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { copula } from './copula.ts'
import { cta } from './cta.ts'
import { curves } from './curves.ts'
import { exactFit } from './exactFit.ts'
import { fimix } from './fimix.ts'
import { groups } from './groups.ts'
import { models } from './models.ts'
import { nca } from './nca.ts'
import { nested } from './nested.ts'
import { pcm } from './pcm.ts'
import { pos } from './pos.ts'
import { cbsem } from './cbsem.ts'
import { invariance } from './invariance.ts'
import { qca } from './qca.ts'
import { redundancy } from './redundancy.ts'
import { simulation } from './simulation.ts'
import { tree } from './tree.ts'

/**
 * Parte de cálculo de uma análise. O trabalho se divide em linhas independentes
 * (subamostras, permutações…), que os Web Workers repartem; `finish` as resume.
 */
export interface Compute<O, R> {
  /** Quantas linhas calcular. */
  total(o: O): number
  /** Linhas `from` a `to`, contadas de 1 e com as duas pontas incluídas: o navegador pede em blocos e emenda.
   *  Todas têm o mesmo número de colunas. */
  chunk(spec: EngineSpec, data: EngineData, o: O, from: number, to: number): Float64Array
  finish(spec: EngineSpec, data: EngineData, o: O, rows: Float64Array): R
}

export const computes = { exactFit, redundancy, cta, copula, pcm, pos, tree, fimix, curves, models, nca, qca, cbsem, invariance, groups, nested, simulation } satisfies Record<string, Compute<never, unknown>>
export type AnalysisId = keyof typeof computes
export type OptionsOf<K extends AnalysisId> = Parameters<(typeof computes)[K]['total']>[0]
export type ResultOf<K extends AnalysisId> = ReturnType<(typeof computes)[K]['finish']>
/** Parte do relatório que mostra cada análise. */
export const sectionOf: Record<AnalysisId, string> = { exactFit: 'exact-fit', simulation: 'simulation', nested: 'nested', redundancy: 'redundancy', cta: 'cta', copula: 'copula', pcm: 'pcm', pos: 'pos', tree: 'tree', fimix: 'fimix', curves: 'curves', models: 'models', nca: 'nca', qca: 'qca', cbsem: 'cbsem', invariance: 'invariance', groups: 'groups' }
export const analysisIds = Object.keys(computes) as AnalysisId[]

/** Visão sem tipos específicos, para quem trata todas do mesmo jeito. */
export const computeOf = (id: AnalysisId) => computes[id] as unknown as Compute<unknown, unknown>
