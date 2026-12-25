import type { AnalysisId } from '../analyses/compute.ts'
import type { DataAnalysisId } from '../stats/compute.ts'
import type { Rich } from '../document/blocks.ts'
import type { RefKey, Via } from './references.ts'

/**
 * Estrutura única do relatório. A tela, o Excel e o HTML são três desenhos
 * destas mesmas seções, por isso nunca divergem.
 */
export type Status = 'ok' | 'warn' | 'bad'

export interface Cell {
  /** Nulo aparece como travessão; texto aparece como está. */
  v: number | string | null
  digits?: number
  /** Valor-p, com o formato "< 0,001". */
  p?: boolean
  status?: Status
  /** Substitui "atende / atenção / não atende" quando o sinal tem outro sentido. */
  tag?: string
  strong?: boolean
}
export interface Row {
  head: string
  cells: Cell[]
}
export interface Table {
  title?: string
  corner: string
  columns: string[]
  rows: Row[]
  note?: string
  /** Complemento: na tela, começa recolhido. */
  detail?: boolean
}
export interface Criterion {
  text: string
  /** Fonte como aparece na tela. */
  source: string
  /** Chave e página em `references.ts`; ausente quando a linha só descreve o cálculo. */
  ref?: RefKey
  page?: string
  via?: Via
  /** Limite de outra fonte, diferente do principal. Informa, mas não muda os sinais. */
  other?: boolean
}
export type GroupId = 'overview' | 'final' | 'quality' | 'boot' | 'predict' | 'more' | 'data' | 'config'

export interface SlopeLine {
  level: string
  /** Valor previsto do destino com o preditor em −1 DP e +1 DP. */
  low: number
  high: number
  slope: number
}
export interface SlopePlot {
  title: string
  x: string
  y: string
  moderator: string
  lines: SlopeLine[]
}
/** Gráfico de pontos, com linhas e uma região em destaque opcionais. */
export interface ScatterPlot {
  title: string
  x: string
  y: string
  points: { x: number; y: number; name?: string }[]
  lines?: { name: string; points: [number, number][] }[]
  /** Divide o gráfico em quatro partes; `zone` nomeia a de baixo, à direita. */
  cross?: { x: number; y: number }
  zone?: string
  /** Destaca a linha do zero. */
  zero?: boolean
  /** Uma cor por linha, quando cada uma é um grupo. */
  distinct?: boolean
  /** O eixo vertical cresce para baixo, como no gráfico de funil. */
  mirror?: boolean
  /** O eixo horizontal conta itens: só números inteiros. */
  whole?: boolean
  xRange: [number, number]
  yRange: [number, number]
}
/** Rede: posições de 0 a 1, peso com sinal e grupo de cada nó. */
export interface GraphPlot {
  title: string
  nodes: { name: string; x: number; y: number; group: number }[]
  edges: { a: number; b: number; v: number }[]
  /** O que a cor do nó mostra. */
  by?: string
  /** Peso da linha mais grossa, para comparar duas redes. */
  top?: number
}
/** Uma barra por linha, com intervalo ou limite opcionais. */
export interface BarPlot {
  title: string
  rows: { name: string; v: number; low?: number; high?: number; status?: Status }[]
  /** Linha vertical do critério. */
  limit?: number
  limitName?: string
}
/** Distribuição de um resultado nas subamostras. */
export interface Distribution {
  name: string
  histogram: { from: number; width: number; counts: number[] }
  original: number
  low: number
  high: number
}
export interface Section {
  /** Análise que aprofunda esta parte, oferecida no fim dela. */
  next?: { analysis: AnalysisId; question: string }
  /** Análise só com os dados que gerou esta parte. */
  run?: string
  /** Análise cujos segmentos podem virar uma coluna dos dados. */
  segment?: 'fimix' | 'pos' | 'tree' | 'types'
  id: string
  group: GroupId
  title: string
  lead: string
  criteria: Criterion[]
  tables: Table[]
  /** Texto pronto para o trabalho, em partes com subtítulo. */
  text?: { title: string; text: Rich[] }[]
  /** Obras citadas no texto, além das que aparecem nos critérios. */
  refs?: RefKey[]
  /** O que fazer com os itens que não atendem. */
  advice: string[]
  plots?: SlopePlot[]
  graphs?: GraphPlot[]
  scatters?: ScatterPlot[]
  bars?: BarPlot[]
  distributions?: Distribution[]
}
export interface Missing {
  id: string
  group: GroupId
  title: string
  needs: 'bootstrap' | 'predict' | AnalysisId | DataAnalysisId
  /** Análise só com os dados a recalcular. */
  run?: string
  stale: boolean
}
