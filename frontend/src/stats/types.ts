import type { EngineData, EngineSpec } from '../contract/engine.ts'

/** Uma coluna escolhida. Com `levels`, os dados trazem a posição da categoria. */
export interface Variable {
  name: string
  role: string
  levels?: string[]
}
/** O que a janela decide e fica guardado com o resultado. */
export interface DataOptions {
  /** Colunas de cada papel, na ordem escolhida. */
  roles: Record<string, string[]>
  /** Colunas numéricas que o usuário quer ler como categorias. */
  categorical?: string[]
  [option: string]: unknown
}
/** O mesmo, com o que só viaja para o cálculo. */
export type Asked<O extends DataOptions = DataOptions> = O & { variables: Variable[] }

/** Como `Compute`, sem modelo: `data` traz só as colunas escolhidas, na ordem de `variables`. */
export interface DataCompute<O extends DataOptions, R> {
  total(o: Asked<O>): number
  /** Linhas `from` a `to`, contadas de 1 e com as duas pontas incluídas: o navegador pede em blocos e emenda. */
  chunk(spec: EngineSpec, data: EngineData, o: Asked<O>, from: number, to: number): Float64Array
  finish(spec: EngineSpec, data: EngineData, o: Asked<O>, rows: Float64Array): R
}

/** Linhas sem ausente em nenhuma das colunas pedidas. */
export const complete = (data: EngineData, columns = data.map((_, i) => i)): number[] =>
  Array.from({ length: data[0]?.length ?? 0 }, (_, r) => r).filter((r) => columns.every((c) => data[c][r] !== null))
