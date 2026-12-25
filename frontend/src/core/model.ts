import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { Estimator, scoreOf } from './solver.ts'

/** Modelo indexado por números, pronto para o laço de estimação. */
export interface Structure {
  /** Número de indicadores (colunas de S). */
  p: number
  /** Número de constructos. */
  c: number
  /** Constructo dono de cada indicador. */
  own: Int32Array
  items: Int32Array[]
  antecedents: Int32Array[]
  successors: Int32Array[]
  modeB: boolean[]
  scheme: EngineSpec['scheme']
  /** PLS consistente: corrige correlações e cargas dos constructos reflexivos. */
  consistent: boolean
  method?: EngineSpec['method']
  maxIterations: number
  tolerance: number
}

export interface Interaction {
  /** Posição do termo na lista de constructos do modelo completo. */
  index: number
  iv: number
  moderator: number
}

export interface Prepared {
  n: number
  /** Indicadores observados; as colunas de interação vêm depois deles. */
  p: number
  /** Dados por linha (n×p); NaN é ausente. */
  X: Float64Array
  correlations?: EngineSpec['correlations']
  /** Peso de cada linha, com média 1; ausente quando todas valem o mesmo. */
  w?: Float64Array
  /** Constructos medidos e, em seguida, interações. */
  ids: string[]
  measured: number
  full: Structure
  /** Primeiro estágio, sem interações; igual a `full` se não houver moderação. */
  first: Structure
  interactions: Interaction[]
  /** Primeiro estágio dos constructos de ordem superior: as dimensões no lugar deles. */
  lower?: { m: Prepared; spec: EngineSpec; /** Colunas de X que são escores: posição e constructo do primeiro estágio. */ scores: { column: number; construct: number }[] }
}

/** Troca cada constructo de ordem superior pelas suas dimensões, que herdam os caminhos. */
export function lowerOrder(spec: EngineSpec): EngineSpec {
  const dims = new Map(spec.dimensions!.map((d) => [d.id, d]))
  const parts = new Map(spec.constructs.filter((c) => dims.has(c.items[0])).map((c) => [c.id, c.items]))
  const terms = new Set(spec.interactions.map((i) => i.id))
  const open = (id: string) => parts.get(id) ?? [id]
  return {
    ...spec, dimensions: undefined, interactions: [],
    constructs: [...spec.constructs.filter((c) => !parts.has(c.id)), ...spec.dimensions!],
    paths: spec.paths.filter(([a]) => !terms.has(a)).flatMap(([a, b]) => open(a).flatMap((x) => open(b).map((y): [string, string] => [x, y]))),
  }
}

type ModelErrorCode = 'singular' | 'zeroVariance' | 'tooFewRows' | 'inadmissible' | 'group' | 'variables' | 'levels' | 'counts' | 'separation' | 'smallGroup' | 'fewGroups' | 'noPairs' | 'gaps'
export class ModelError extends Error {
  readonly code: ModelErrorCode
  constructor(code: ModelErrorCode, message: string) {
    super(message)
    this.name = 'ModelError'
    this.code = code
  }
}

function makeStructure(
  items: number[][],
  modeB: boolean[],
  paths: [number, number][],
  spec: Pick<EngineSpec, 'scheme' | 'consistent' | 'method' | 'maxIterations' | 'stopCriterion'>,
): Structure {
  const c = items.length
  const p = items.reduce((m, it) => Math.max(m, ...it.map((i) => i + 1)), 0)
  const own = new Int32Array(p).fill(-1)
  items.forEach((it, k) => it.forEach((i) => (own[i] = k)))
  return {
    p,
    c,
    own,
    items: items.map((it) => Int32Array.from(it)),
    antecedents: items.map((_, j) => Int32Array.from(paths.filter(([, b]) => b === j).map(([a]) => a))),
    successors: items.map((_, j) => Int32Array.from(paths.filter(([a]) => a === j).map(([, b]) => b))),
    modeB,
    scheme: spec.scheme,
    consistent: !!spec.consistent,
    ...(spec.method ? { method: spec.method } : {}),
    maxIterations: spec.maxIterations,
    tolerance: 10 ** -spec.stopCriterion,
  }
}

export function prepare(spec: EngineSpec, data: EngineData): Prepared {
  if (spec.dimensions) return prepareHigher(spec, data)
  // Só entram os indicadores usados, na ordem dos constructos.
  const used = spec.constructs.flatMap((c) => c.items)
  const column = new Map(spec.indicators.map((id, i) => [id, data[i]]))
  const cols = used.map((id) => column.get(id)!)
  const total = cols[0]?.length ?? 0
  const weight = spec.weighted ? data[spec.indicators.length] : null
  const rows: number[] = []
  for (let r = 0; r < total; r++)
    if (weight && !((weight[r] ?? 0) > 0)) continue
    // A média de uma escala não é uma das categorias dela.
    else if ((spec.missing === 'mean' && spec.correlations !== 'polychoric') || cols.every((col) => col[r] !== null)) rows.push(r)
  const n = rows.length
  const p = used.length
  if (n < 3) throw new ModelError('tooFewRows', 'menos de 3 linhas válidas')
  const X = new Float64Array(n * p)
  for (let i = 0; i < n; i++) for (let j = 0; j < p; j++) X[i * p + j] = cols[j][rows[i]] ?? NaN

  const pos = new Map(used.map((id, i) => [id, i]))
  const ids = [...spec.constructs.map((c) => c.id), ...spec.interactions.map((i) => i.id)]
  const idx = new Map(ids.map((id, i) => [id, i]))
  const items = spec.constructs.map((c) => c.items.map((i) => pos.get(i)!))
  const modeB = spec.constructs.map((c) => c.mode === 'B' && c.items.length > 1)
  const paths = spec.paths.map(([a, b]): [number, number] => [idx.get(a)!, idx.get(b)!])
  const measured = spec.constructs.length
  const interactions = spec.interactions.map((it, k) => ({
    index: measured + k,
    iv: idx.get(it.iv)!,
    moderator: idx.get(it.moderator)!,
  }))
  const full = makeStructure(
    [...items, ...interactions.map((_, k) => [p + k])],
    [...modeB, ...interactions.map(() => false)],
    paths,
    spec,
  )
  const first = interactions.length
    ? makeStructure(items, modeB, paths.filter(([a]) => a < measured), spec)
    : full
  const sum = weight ? rows.reduce((a, r) => a + weight[r]!, 0) : 0
  return { n, p, X, ids, measured, full, first, interactions, ...(spec.correlations ? { correlations: spec.correlations } : {}), ...(weight ? { w: Float64Array.from(rows, (r) => (weight[r]! * n) / sum) } : {}) }
}

/** Escores das dimensões, uma coluna por constructo de `lower.scores`, para as linhas estimadas. */
export function lowerScores(lower: NonNullable<Prepared['lower']>, est: Estimator): Float64Array[] {
  const { Z, width, n } = est.data
  return lower.scores.map(({ construct }) => Float64Array.from({ length: n }, (_, i) => scoreOf(Z, i * width, lower.m.full.items[construct], est.full.weights)))
}

/** Os escores das dimensões, estimados no primeiro estágio, viram indicadores no segundo. */
function prepareHigher(spec: EngineSpec, data: EngineData): Prepared {
  const low = lowerOrder(spec)
  const lm = prepare(low, data)
  const est = new Estimator(lm)
  if (!est.run(Int32Array.from({ length: lm.n }, (_, i) => i)))
    throw est.data ? new ModelError('singular', 'o primeiro estágio não tem solução') : new ModelError('zeroVariance', 'indicador sem variância')
  const used = spec.constructs.flatMap((c) => c.items)
  const lowItems = low.constructs.flatMap((c) => c.items)
  const scores = used.flatMap((id, column) => (id.startsWith('c') ? [{ column, construct: lm.ids.indexOf(id) }] : []))
  const lower = { m: lm, spec: low, scores }
  const values = lowerScores(lower, est)
  const columns: EngineData = used.map((id, column) => {
    const k = scores.findIndex((s) => s.column === column)
    if (k >= 0) return Array.from(values[k])
    const j = lowItems.indexOf(id)
    return Array.from({ length: lm.n }, (_, i) => (Number.isNaN(lm.X[i * lm.p + j]) ? null : lm.X[i * lm.p + j]))
  })
  if (lm.w) columns.push(Array.from(lm.w))
  // Os casos com ausentes, se for a opção, já saíram no primeiro estágio.
  return { ...prepare({ ...spec, dimensions: undefined, indicators: used, missing: 'mean' }, columns), lower }
}
