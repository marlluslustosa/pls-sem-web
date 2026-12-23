import type { EngineData, EngineSpec } from '../contract/engine.ts'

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
  factorial: boolean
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
  /** Constructos medidos e, em seguida, interações. */
  ids: string[]
  measured: number
  full: Structure
  /** Primeiro estágio, sem interações; igual a `full` se não houver moderação. */
  first: Structure
  interactions: Interaction[]
}

export class ModelError extends Error {
  readonly code: 'singular' | 'zeroVariance' | 'tooFewRows'
  constructor(code: 'singular' | 'zeroVariance' | 'tooFewRows', message: string) {
    super(message)
    this.name = 'ModelError'
    this.code = code
  }
}

function makeStructure(
  items: number[][],
  modeB: boolean[],
  paths: [number, number][],
  spec: Pick<EngineSpec, 'scheme' | 'maxIterations' | 'stopCriterion'>,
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
    factorial: spec.scheme === 'factorial',
    maxIterations: spec.maxIterations,
    tolerance: 10 ** -spec.stopCriterion,
  }
}

export function prepare(spec: EngineSpec, data: EngineData): Prepared {
  // Só entram os indicadores usados, na ordem dos constructos.
  const used = spec.constructs.flatMap((c) => c.items)
  const column = new Map(spec.indicators.map((id, i) => [id, data[i]]))
  const cols = used.map((id) => column.get(id)!)
  const total = cols[0]?.length ?? 0
  const rows: number[] = []
  for (let r = 0; r < total; r++)
    if (spec.missing === 'mean' || cols.every((col) => col[r] !== null)) rows.push(r)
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
  return { n, p, X, ids, measured, full, first, interactions }
}
