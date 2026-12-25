import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { constructScores } from '../core/estimate.ts'

/** Uma regressão do modelo interno, sobre os escores dos constructos. */
export interface Equation {
  to: string
  from: string[]
}
/** Linhas dos dados que entram na estimação. */
export const usedRows = (spec: EngineSpec, data: EngineData): number[] =>
  Array.from({ length: data[0].length }, (_, r) => r).filter((r) => spec.missing === 'mean' || data.every((c) => c[r] !== null))

/** Escores do PLS padrão e as equações do modelo interno. O PLS consistente não tem escores próprios. */
export function innerModel(spec: EngineSpec, data: EngineData) {
  const { ids, scores } = constructScores({ ...spec, consistent: undefined }, data)
  const to = [...new Set(spec.paths.map(([, b]) => b))]
  const equations: Equation[] = to.map((b) => ({ to: b, from: spec.paths.filter(([, x]) => x === b).map(([a]) => a) }))
  const score = new Map(ids.map((id, i) => [id, Float64Array.from(scores[i])]))
  return { n: scores[0].length, equations, score }
}

/** Coluna dos dados que pode explicar os segmentos, com o grupo de cada linha (0 é ausente). */
export interface Descriptor {
  column: string
  names: string[]
  member: number[]
}
export interface Profile {
  column: string
  /** V de Cramér entre a coluna e os segmentos. */
  v: number
  names: string[]
  /** Parte de cada segmento em cada grupo da coluna. */
  share: number[][]
}
/** As colunas mais ligadas aos segmentos, da mais forte para a mais fraca. */
export function profiles(columns: Descriptor[], rows: number[], segment: number[], k: number): Profile[] {
  return columns.map(({ column, names, member }) => {
    const count = Array.from({ length: k }, () => new Float64Array(names.length))
    let n = 0
    rows.forEach((r, i) => { if (member[r]) { count[segment[i]][member[r] - 1]++; n++ } })
    const total = names.map((_, j) => count.reduce((s, c) => s + c[j], 0))
    const size = count.map((c) => c.reduce((a, b) => a + b, 0))
    let chi = 0
    count.forEach((c, a) => c.forEach((o, j) => { const e = (size[a] * total[j]) / n; if (e > 0) chi += (o - e) ** 2 / e }))
    const df = Math.min(size.filter(Boolean).length, total.filter(Boolean).length) - 1
    return { column, names, v: df > 0 ? Math.sqrt(chi / (n * df)) : 0, share: count.map((c, a) => Array.from(c, (o) => (size[a] ? o / size[a] : 0))) }
  }).sort((a, b) => b.v - a.v).slice(0, 5)
}
/** Sequências [segmento, quantas linhas], para guardar pouco espaço. Fora da análise é −1. */
export function runsOf(rows: number[], segment: number[], total: number): [number, number][] {
  const all = Array<number>(total).fill(-1)
  rows.forEach((r, i) => (all[r] = segment[i]))
  const out: [number, number][] = []
  for (const s of all) if (out.at(-1)?.[0] === s) out.at(-1)![1]++
    else out.push([s, 1])
  return out
}

/** Congruência entre duas redes de correlações: o cosseno entre elas (Franke, Sarstedt e Danks, 2021). */
export function congruence(a: number[], b: number[]): number {
  const dot = (x: number[], y: number[]) => x.reduce((s, v, i) => s + v * y[i], 0)
  return dot(a, b) / Math.sqrt(dot(a, a) * dot(b, b))
}
