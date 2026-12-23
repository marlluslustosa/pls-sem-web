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
}
export interface Criterion {
  text: string
  source: string
}
export type GroupId = 'overview' | 'final' | 'quality' | 'boot' | 'predict' | 'config'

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
export interface Section {
  id: string
  group: GroupId
  title: string
  lead: string
  criteria: Criterion[]
  tables: Table[]
  /** O que fazer com os itens que não atendem. */
  advice: string[]
  plots?: SlopePlot[]
}
export interface Missing {
  id: string
  group: GroupId
  title: string
  needs: 'bootstrap' | 'predict'
  stale: boolean
}
