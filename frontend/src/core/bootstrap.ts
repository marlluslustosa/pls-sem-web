import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { normalCdf, normalQuantile, studentTwoTailed } from './distributions.ts'
import { estimateOriginal } from './estimate.ts'
import { prepare, type Prepared } from './model.ts'
import { RRandom } from './rng.ts'
import { Estimator, htmt, totalEffects } from './solver.ts'

export type ParameterKind = 'path' | 'total' | 'weight' | 'loading' | 'htmt' | 'r2'

/** Identifica cada coluna da matriz de subamostras. A ordem é a mesma no `motor.R`. */
export interface Parameter {
  kind: ParameterKind
  from: string
  to: string
}

function reachable(m: Prepared): boolean[][] {
  const { c, successors } = m.full
  return Array.from({ length: c }, (_, a) => {
    const seen = Array<boolean>(c).fill(false)
    const stack = Array.from(successors[a])
    while (stack.length) {
      const k = stack.pop()!
      if (!seen[k]) {
        seen[k] = true
        stack.push(...successors[k])
      }
    }
    return seen
  })
}

export function bootstrapLayout(spec: EngineSpec, m: Prepared): Parameter[] {
  const items = spec.constructs.flatMap((x) => x.items.map((i) => ({ i, c: x.id })))
  const { c, antecedents } = m.full
  const out: Parameter[] = []
  for (let a = 0; a < c; a++)
    for (let b = 0; b < c; b++) if (antecedents[b].includes(a)) out.push({ kind: 'path', from: m.ids[a], to: m.ids[b] })
  const reach = reachable(m)
  for (let a = 0; a < c; a++)
    for (let b = 0; b < c; b++) if (reach[a][b]) out.push({ kind: 'total', from: m.ids[a], to: m.ids[b] })
  for (const { i, c: owner } of items) out.push({ kind: 'weight', from: i, to: owner })
  for (const { i, c: owner } of items) out.push({ kind: 'loading', from: i, to: owner })
  for (let a = 0; a < m.measured; a++)
    for (let b = a + 1; b < m.measured; b++) out.push({ kind: 'htmt', from: m.ids[a], to: m.ids[b] })
  for (let k = 0; k < c; k++) if (antecedents[k].length) out.push({ kind: 'r2', from: m.ids[k], to: m.ids[k] })
  for (const kind of ['weight', 'loading'] as const)
    for (const d of spec.dimensions ?? []) for (const i of d.items) out.push({ kind, from: i, to: d.id })
  return out
}

/** Preenche `out` com os parâmetros da última amostra estimada, na ordem de `bootstrapLayout`. */
function collect(est: Estimator, m: Prepared, reach: boolean[][], H: Float64Array, out: Float64Array, at: number): boolean {
  const { c, antecedents, items } = m.full
  const std = est.full.paths()
  const paths = est.paths()
  if (!std || !paths) return false
  const total = totalEffects(paths, c)
  for (let a = 0; a < c; a++) for (let b = 0; b < c; b++) if (antecedents[b].includes(a)) out[at++] = paths[a * c + b]
  for (let a = 0; a < c; a++) for (let b = 0; b < c; b++) if (reach[a][b]) out[at++] = total[a * c + b]
  for (let i = 0; i < m.p; i++) out[at++] = est.full.weights[i]
  for (let i = 0; i < m.p; i++) out[at++] = est.full.loading(i)
  htmt(est.data.S, est.data.width, items, m.measured, H)
  for (let a = 0; a < m.measured; a++) for (let b = a + 1; b < m.measured; b++) out[at++] = H[a * m.measured + b]
  for (let k = 0; k < c; k++) if (antecedents[k].length) out[at++] = est.full.r2(k, std)
  if (m.lower && est.lower) {
    const { full } = est.lower
    const items = m.lower.spec.constructs.filter((x) => m.lower!.scores.some((s) => m.lower!.m.ids[s.construct] === x.id)).flatMap((x) => Array.from(m.lower!.m.full.items[m.lower!.m.ids.indexOf(x.id)]))
    for (const i of items) out[at++] = full.weights[i]
    for (const i of items) out[at++] = full.loading(i)
  }
  return true
}

export function bootstrapOriginal(spec: EngineSpec, data: EngineData): { layout: Parameter[]; original: Float64Array } {
  const m = prepare(spec, data)
  const layout = bootstrapLayout(spec, m)
  const original = new Float64Array(layout.length)
  collect(estimateOriginal(m), m, reachable(m), new Float64Array(m.measured ** 2), original, 0)
  return { layout, original }
}

/**
 * Subamostras `from`..`to` (a partir de 1), uma por linha. A subamostra i usa a
 * semente `seed + i`, como `bootstrap_model()`; por isso o resultado não depende
 * de quantos workers dividem o trabalho. Linha com NaN é subamostra sem solução.
 */
export function bootstrapChunk(
  spec: EngineSpec,
  data: EngineData,
  seed: number,
  from: number,
  to: number,
  onProgress?: (done: number) => void,
): Float64Array {
  const m = prepare(spec, data)
  const est = new Estimator(m)
  const reach = reachable(m)
  const width = bootstrapLayout(spec, m).length
  const out = new Float64Array((to - from + 1) * width)
  const H = new Float64Array(m.measured ** 2)
  const idx = new Int32Array(m.n)
  const rng = new RRandom(0)
  for (let i = from; i <= to; i++) {
    const at = (i - from) * width
    rng.seed(seed + i)
    rng.withReplacement(m.n, idx)
    if (!est.run(idx) || !collect(est, m, reach, H, out, at)) out.fill(NaN, at, at + width)
    if (onProgress && (i - from) % 50 === 49) onProgress(i - from + 1)
  }
  return out
}

/** Uma linha por caso retirado, na mesma ordem; mede a aceleração do intervalo BCa. */
export function jackknifeChunk(spec: EngineSpec, data: EngineData, from: number, to: number): Float64Array {
  const m = prepare(spec, data)
  const est = new Estimator(m)
  const reach = reachable(m)
  const width = bootstrapLayout(spec, m).length
  const last = Math.min(to, m.n)
  const out = new Float64Array(Math.max(0, last - from + 1) * width)
  const H = new Float64Array(m.measured ** 2)
  for (let i = from; i <= last; i++) {
    const at = (i - from) * width
    const idx = Int32Array.from({ length: m.n - 1 }, (_, k) => (k < i - 1 ? k : k + 1))
    if (!est.run(idx) || !collect(est, m, reach, H, out, at)) out.fill(NaN, at, at + width)
  }
  return out
}

/** Percentil, percentil com correção de viés ou, além dela, com aceleração. */
export type Interval = 'percentile' | 'bc' | 'bca'

/** Probabilidades corrigidas dos limites do intervalo, como em `infer()` do cSEM. */
export function correctedTail(sorted: Float64Array, original: number, tail: number, interval: Interval, jack?: Float64Array): number {
  if (interval === 'percentile') return tail
  let k = 0
  while (k < sorted.length && sorted[k] <= original) k++
  const z0 = normalQuantile(k / sorted.length)
  // Original fora da nuvem de subamostras: não há correção possível.
  if (!Number.isFinite(z0)) return tail
  let a = 0
  if (interval === 'bca' && jack?.length) {
    const good = jack.filter(Number.isFinite)
    const mean = good.reduce((s, v) => s + v, 0) / good.length
    let s2 = 0
    let s3 = 0
    for (const v of good) {
      s2 += (mean - v) ** 2
      s3 += (mean - v) ** 3
    }
    a = s2 > 0 ? s3 / s2 ** 1.5 / 6 : 0
  }
  const z = z0 + normalQuantile(tail)
  return normalCdf(z0 + z / (1 - a * z))
}

export interface BootstrapStat {
  original: number
  mean: number
  sd: number
  t: number | null
  /** Valor-p derivado de t, como nas tabelas do livro. */
  p: number | null
  /** Valor-p por proporção das subamostras, como o seminr calcula. */
  pProportion: number
  low: number
  high: number
}

/** Quantil tipo 7, padrão de `quantile()` no R. `v` deve estar ordenado. */
export function quantile(v: Float64Array, q: number): number {
  const h = (v.length - 1) * q
  const k = Math.floor(h)
  return v[k] + (h - k) * (v[Math.min(k + 1, v.length - 1)] - v[k])
}

export function summarize(samples: Float64Array, original: number, alpha: number, tails: 1 | 2, interval: Interval = 'percentile', jack?: Float64Array): BootstrapStat {
  const n = samples.length
  let mean = 0
  let below = 0
  for (const v of samples) {
    mean += v
    if (v <= 0) below++
  }
  mean /= n
  let ss = 0
  for (const v of samples) ss += (v - mean) ** 2
  const sd = Math.sqrt(ss / (n - 1))
  // Item único reflexivo não varia entre subamostras: t e p não se aplicam.
  const fixed = sd < 1e-10
  const t = fixed ? null : original / sd
  const two = t === null ? null : studentTwoTailed(Math.abs(t), n - 1)
  const sorted = Float64Array.from(samples).sort()
  const tail = tails === 2 ? alpha / 2 : alpha
  const share = Math.min(below / n, 1 - below / n)
  return {
    original,
    mean,
    sd,
    t,
    p: two === null ? null : tails === 2 ? two : two / 2,
    pProportion: tails === 2 ? 2 * share : share,
    low: quantile(sorted, fixed ? tail : correctedTail(sorted, original, tail, interval, jack)),
    high: quantile(sorted, fixed ? 1 - tail : correctedTail(sorted, original, 1 - tail, interval, jack)),
  }
}
