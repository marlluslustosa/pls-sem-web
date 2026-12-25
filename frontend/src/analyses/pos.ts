import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { estimateOriginal } from '../core/estimate.ts'
import { ModelError, prepare } from '../core/model.ts'
import { RRandom } from '../core/rng.ts'
import { scoreOf, Solver } from '../core/solver.ts'
import { rebus } from './rebus.ts'
import { profiles, runsOf, usedRows, type Descriptor, type Profile } from './scores.ts'

export interface PosOptions {
  /** Partidas, cada uma com outra divisão inicial. */
  samples: number
  seed: number
  segments: number
  /** REBUS-PLS no lugar da busca pela predição: só com constructos reflexivos. */
  method?: 'rebus'
  columns?: Descriptor[]
}
export interface Pos {
  samples: number
  failed: number
  seed: number
  n: number
  /** Soma dos R² de todos os segmentos. */
  objective: number
  /** Quantas partidas chegaram praticamente ao mesmo resultado da melhor. */
  same: number
  whole: { r2: number[]; paths: number[] }
  segments: { n: number; r2: number[]; paths: number[] }[]
  paths: [string, string][]
  targets: string[]
  profiles: Profile[]
  runs: [number, number][]
  minimum: number
  plain?: boolean
  /** Termos de moderação que ficaram de fora. */
  dropped: boolean
  method?: 'rebus'
}
/** Trocas de segmento até desistir; na prática a busca para bem antes. */
const MOVES = 5000

function setup(spec: EngineSpec, data: EngineData, k: number) {
  const terms = new Set(spec.interactions.map((i) => i.id))
  const paths = spec.paths.filter(([a]) => !terms.has(a))
  const m = prepare({ ...spec, consistent: undefined, interactions: [], paths }, data)
  const { n, p } = m
  const est = estimateOriginal(m)
  const Z = est.data.Z.slice(0, n * p)
  const targets = m.ids.flatMap((_, j) => (m.full.antecedents[j].length ? [j] : []))
  const most = Math.max(...targets.map((j) => m.full.antecedents[j].length))
  const minimum = Math.max(10, most + 2)
  if (n < k * minimum) throw new ModelError('tooFewRows', 'poucos casos para tantos segmentos')
  const score = m.full.items.map((I) => Float64Array.from({ length: n }, (_, i) => scoreOf(est.data.Z, i * est.data.width, I, est.full.weights)))
  return { m, n, p, Z, est, targets, minimum, score, paths }
}
export type Setup = ReturnType<typeof setup>

/** Somas e produtos de um segmento: pôr ou tirar um caso não exige refazer tudo. */
export class Segment {
  n = 0
  private sum: Float64Array
  private cross: Float64Array
  private S: Float64Array
  readonly solver: Solver
  paths: Float64Array | null = null
  value = NaN
  private readonly s: Setup
  constructor(s: Setup) {
    this.s = s
    this.sum = new Float64Array(s.p)
    this.cross = new Float64Array(s.p * s.p)
    this.S = new Float64Array(s.p * s.p)
    this.solver = new Solver(s.m.full)
  }
  move(i: number, sign: 1 | -1) {
    const { p, Z } = this.s
    this.n += sign
    for (let a = 0; a < p; a++) {
      const v = sign * Z[i * p + a]
      this.sum[a] += v
      for (let b = 0; b < p; b++) this.cross[a * p + b] += v * Z[i * p + b]
    }
  }
  /** Reestima o modelo só com os casos do segmento. */
  fit(): boolean {
    const { p, targets } = this.s
    const { n, sum, cross, S } = this
    this.value = NaN
    for (let a = 0; a < p; a++) for (let b = 0; b < p; b++) S[a * p + b] = cross[a * p + b] - (sum[a] * sum[b]) / n
    const sd = Array.from({ length: p }, (_, a) => Math.sqrt(S[a * p + a]))
    if (sd.some((v) => !(v > 1e-7))) return false
    for (let a = 0; a < p; a++) for (let b = 0; b < p; b++) S[a * p + b] /= sd[a] * sd[b]
    if (!this.solver.run(S)) return false
    this.paths = this.solver.paths()
    if (!this.paths) return false
    this.value = targets.reduce((x, j) => x + this.solver.r2(j, this.paths!), 0)
    return Number.isFinite(this.value)
  }
}

/** Distância de cada caso a cada segmento, pelos resíduos do modelo interno. */
function distances({ n, m, targets, score }: Setup, segments: Segment[]): Float64Array {
  const k = segments.length
  const c = m.full.c
  const D = new Float64Array(n * k)
  segments.forEach((s, g) => {
    for (const j of targets) {
      const e2 = new Float64Array(n)
      let sum = 0
      for (let i = 0; i < n; i++) {
        let e = score[j][i]
        for (const a of m.full.antecedents[j]) e -= s.paths![a * c + j] * score[a][i]
        sum += e2[i] = e * e
      }
      if (sum > Number.EPSILON) for (let i = 0; i < n; i++) D[i * k + g] += Math.sqrt(e2[i] / sum)
    }
  })
  return D
}
const nearest = (D: Float64Array, i: number, k: number, skip = -1) => {
  let best = -1
  for (let g = 0; g < k; g++) if (g !== skip && (best < 0 || D[i * k + g] < D[i * k + best])) best = g
  return best
}

/** Uma partida: divide ao acaso e troca um caso de segmento por vez, enquanto o R² total subir. */
export function climb(s: Setup, k: number, seed: number): { value: number; member: Int32Array } | null {
  const { n, minimum } = s
  const rng = new RRandom(seed)
  const extra = rng.withReplacement(k, new Int32Array(n - k * minimum), n - k * minimum)
  const start = [...Array.from({ length: k * minimum }, (_, i) => Math.floor(i / minimum)), ...extra]
  let member = Int32Array.from(rng.permutation(n), (i) => start[i])
  const build = () => {
    const list = Array.from({ length: k }, () => new Segment(s))
    member.forEach((g, i) => list[g].move(i, 1))
    return list.every((x) => x.n >= minimum && x.fit()) ? list : null
  }
  let segments = build()
  if (!segments) return null
  const first = distances(s, segments)
  member = Int32Array.from({ length: n }, (_, i) => nearest(first, i, k))
  segments = build()
  if (!segments) return null
  let value = segments.reduce((a, x) => a + x.value, 0)
  for (let step = 0; step < MOVES; step++) {
    const D = distances(s, segments)
    const list: { i: number; to: number; gain: number }[] = []
    for (let i = 0; i < n; i++) {
      const to = nearest(D, i, k, member[i])
      const gain = D[i * k + member[i]] - D[i * k + to]
      if (gain > 0) list.push({ i, to, gain })
    }
    list.sort((a, b) => b.gain - a.gain)
    let moved = false
    for (const { i, to } of list) {
      const [a, b] = [segments[member[i]], segments[to]]
      if (a.n - 1 < minimum) continue
      const before = value - a.value - b.value
      a.move(i, -1)
      b.move(i, 1)
      const now = a.fit() && b.fit() ? before + a.value + b.value : -Infinity
      if (now > value + 1e-12) {
        member[i] = to
        value = now
        moved = true
        break
      }
      a.move(i, 1)
      b.move(i, -1)
      a.fit()
      b.fit()
    }
    if (!moved) break
  }
  return { value, member }
}
export const posSetup = setup

/** Segmentação orientada à predição (Becker et al., 2013): forma os grupos que mais elevam o R². */
export const pos = {
  total: (o: PosOptions) => (o.method ? 1 : o.samples),
  chunk(spec: EngineSpec, data: EngineData, o: PosOptions, from: number, to: number): Float64Array {
    const s = setup(spec, data, o.segments)
    const out = new Float64Array((to - from + 1) * (s.n + 1)).fill(NaN)
    for (let i = from; i <= to; i++) {
      const r = o.method ? rebus(s, o.segments) : climb(s, o.segments, o.seed + i)
      if (r) {
        out[(i - from) * (s.n + 1)] = r.value
        out.set(r.member, (i - from) * (s.n + 1) + 1)
      }
    }
    return out
  },
  finish(spec: EngineSpec, data: EngineData, o: PosOptions, rows: Float64Array): Pos {
    const k = o.segments
    const s = setup(spec, data, k)
    const width = s.n + 1
    const total = rows.length / width
    const values = Array.from({ length: total }, (_, i) => rows[i * width]).map((v) => (Number.isNaN(v) ? -Infinity : v))
    const objective = Math.max(...values)
    if (!Number.isFinite(objective)) throw new ModelError('tooFewRows', 'nenhuma divisão válida')
    const at = values.indexOf(objective) * width + 1
    const raw = Array.from(rows.subarray(at, at + s.n))
    const size = Array.from({ length: k }, (_, g) => raw.filter((x) => x === g).length)
    const order = size.map((_, g) => g).sort((a, b) => size[b] - size[a])
    const segment = raw.map((g) => order.indexOf(g))
    const list = order.map(() => new Segment(s))
    segment.forEach((g, i) => list[g].move(i, 1))
    const pairs = s.targets.flatMap((j) => Array.from(s.m.full.antecedents[j], (a): [number, number] => [a, j]))
    const show = (solver: Solver) => {
      const P = solver.paths()!
      return { r2: s.targets.map((j) => solver.r2(j, P)), paths: pairs.map(([a, j]) => P[a * s.m.full.c + j]) }
    }
    const used = usedRows(spec, data)
    return {
      samples: total, failed: values.filter((v) => !Number.isFinite(v)).length, seed: o.seed, n: s.n, objective,
      same: values.filter((v) => objective - v < 0.01).length, whole: show(s.est.full),
      segments: list.map((x) => { x.fit(); return { n: x.n, ...show(x.solver) } }),
      paths: pairs.map(([a, j]) => [s.m.ids[a], s.m.ids[j]]), targets: s.targets.map((j) => s.m.ids[j]),
      profiles: profiles(o.columns ?? [], used, segment, k), runs: runsOf(used, segment, data[0].length),
      minimum: 10 * Math.max(...s.targets.map((j) => s.m.full.antecedents[j].length)), dropped: spec.interactions.length > 0,
      ...(o.method ? { method: o.method } : {}), ...(spec.consistent ? { plain: true } : {}),
    }
  },
}
