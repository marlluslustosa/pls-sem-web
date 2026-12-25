import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { studentCritical } from '../core/distributions.ts'
import { estimateOriginal } from '../core/estimate.ts'
import { ModelError, prepare, type Prepared } from '../core/model.ts'
import { RRandom } from '../core/rng.ts'
import { Estimator } from '../core/solver.ts'
import { power, times } from './exactFit.ts'

export interface SimulationOptions {
  /** Pesquisas simuladas em cada tamanho. */
  samples: number
  seed: number
  /** Caminhos, em porcentagem do que os dados mostram. */
  strength: number
  /** Tamanho a incluir além dos automáticos; 0 não inclui. */
  extra: number
}
export interface Simulation {
  samples: number; seed: number; strength: number
  /** Casos válidos dos dados do usuário. */
  n: number
  sizes: number[]
  /** Pesquisas simuladas sem solução em cada tamanho. */
  failed: number[]
  paths: { from: string; to: string; /** Valor na população simulada. */ value: number; at: { power: number; mean: number; coverage: number }[] }[]
}
/** Subamostras do bootstrapping dentro de cada pesquisa simulada. */
export const INNER = 100

/** Enfraquecer os caminhos supõe compósitos simples: sem moderação, ordem superior nem PLSc. */
export const canWeaken = (spec: EngineSpec) => !spec.interactions.length && !spec.dimensions && !spec.consistent
/** A mesma mensuração, com os caminhos multiplicados por `share`: os casos são transformados para que isso seja exato neles. */
export function weakened(m: Prepared, share: number): Prepared {
  const est = estimateOriginal(m)
  const s = est.full
  const { c, antecedents } = s.s
  const paths = s.paths()!.map((v) => v * share)
  // Correlações que os caminhos implicam, com variância 1 em todos os constructos.
  const C = Float64Array.from(s.C)
  const done = antecedents.flatMap((a, k) => (a.length ? [] : [k]))
  while (done.length < c) {
    const k = antecedents.findIndex((a, i) => !done.includes(i) && a.every((v) => done.includes(v)))
    if (k < 0) throw new ModelError('singular', 'modelo com ciclo')
    for (const j of done) { let v = 0; for (const a of antecedents[k]) v += paths[a * c + k] * C[a * c + j]; C[k * c + j] = C[j * c + k] = v }
    done.push(k)
  }
  const { S, Z } = est.data
  const T = Float64Array.from(S)
  s.s.items.forEach((a, k) => s.s.items.forEach((b, l) => { if (k !== l) for (const i of a) for (const j of b) T[i * m.p + j] = s.loading(i) * s.loading(j) * C[k * c + l] }))
  return { ...m, X: times(Z, times(power(S, m.p, -0.5), power(T, m.p, 0.5), m.p, m.p), m.n, m.p) }
}

const tens = (v: number) => (v < 100 ? Math.round(v / 5) * 5 : Math.round(v / 10) * 10)
/**
 * Cinco tamanhos: o dos dados e outros em progressão, até onde o caminho mais
 * fraco que ainda importa (0,10 ou mais) deve aparecer pela raiz quadrada inversa.
 */
export function sizesFor(n: number, paths: number[], least: number, extra = 0): number[] {
  const matter = paths.map(Math.abs).filter((v) => v >= 0.1)
  const need = matter.length ? (2.8 / Math.min(...matter)) ** 2 : 2 * n
  const low = Math.max(least, Math.min(n / 2, need / 2))
  const high = Math.min(2000, Math.max(1.5 * n, 1.25 * need))
  const steps = Array.from({ length: 5 }, (_, i) => tens(low * (high / low) ** (i / 4)))
  // O tamanho dos dados toma o lugar do mais próximo.
  const near = steps.reduce((b, v, i) => (Math.abs(Math.log(v / n)) < Math.abs(Math.log(steps[b] / n)) ? i : b), 0)
  steps[near] = n
  return [...new Set([...steps, ...(extra >= least ? [extra] : [])])].filter((v) => v >= least).sort((a, b) => a - b)
}

function setup(spec: EngineSpec, data: EngineData, o: SimulationOptions) {
  const own = prepare(spec, data)
  const m = o.strength < 100 && canWeaken(spec) ? weakened(own, o.strength / 100) : own
  const est = estimateOriginal(m)
  const truth = est.paths()
  if (!truth) throw new ModelError('singular', '')
  const c = m.full.c
  const cells = m.full.antecedents.flatMap((from, k) => Array.from(from, (a) => ({ from: m.ids[a], to: m.ids[k], at: a * c + k })))
  const most = Math.max(...m.full.antecedents.map((a) => a.length), ...m.full.items.map((v, k) => (m.full.modeB[k] ? v.length : 0)))
  return { m, truth, cells, sizes: sizesFor(m.n, cells.map((v) => truth[v.at]), Math.max(20, 2 * most + 10), o.extra) }
}

/**
 * Simulação de Monte Carlo (Muthén e Muthén, 2002): sorteia pesquisas inteiras de
 * uma população igual aos dados, com vários tamanhos, e testa cada uma como o
 * usuário testaria, com bootstrapping.
 */
export const simulation = {
  total: (o: SimulationOptions) => o.samples,
  chunk(spec: EngineSpec, data: EngineData, o: SimulationOptions, from: number, to: number): Float64Array {
    const { m, truth, cells, sizes } = setup(spec, data, o)
    const est = new Estimator(m)
    const rng = new RRandom(0)
    const width = sizes.length * cells.length * 3
    const out = new Float64Array((to - from + 1) * width).fill(NaN)
    const q = cells.length
    for (let i = from; i <= to; i++) sizes.forEach((n, k) => {
      // A semente depende do tamanho, e não da posição dele na lista.
      rng.seed(o.seed + i * 7919 + n)
      const cases = new Int32Array(n)
      for (let r = 0; r < n; r++) cases[r] = rng.index(m.n)
      const first = est.run(cases) ? est.paths() : null
      if (!first) return
      const idx = new Int32Array(n)
      const sum = new Float64Array(q)
      const square = new Float64Array(q)
      let good = 0
      for (let b = 0; b < INNER; b++) {
        for (let r = 0; r < n; r++) idx[r] = cases[rng.index(n)]
        const v = est.run(idx) ? est.paths() : null
        if (!v) continue
        good++
        cells.forEach((c, j) => { const d = v[c.at] - first[c.at]; sum[j] += d; square[j] += d * d })
      }
      if (good < INNER / 2) return
      const critical = studentCritical(0.05, n - 1)
      cells.forEach((c, j) => {
        const se = Math.sqrt((square[j] - sum[j] ** 2 / good) / (good - 1))
        const at = (i - from) * width + (k * q + j) * 3
        out[at] = first[c.at]
        out[at + 1] = Math.abs(first[c.at]) > critical * se ? 1 : 0
        out[at + 2] = Math.abs(first[c.at] - truth[c.at]) <= critical * se ? 1 : 0
      })
    })
    return out
  },
  finish(spec: EngineSpec, data: EngineData, o: SimulationOptions, rows: Float64Array): Simulation {
    const { m, truth, cells, sizes } = setup(spec, data, o)
    const q = cells.length
    const width = sizes.length * q * 3
    const good = sizes.map((_, k) => Array.from({ length: rows.length / width }, (_v, i) => i).filter((i) => Number.isFinite(rows[i * width + k * q * 3])))
    if (good.every((g) => g.length < 10)) throw new Error('nenhuma pesquisa simulada teve solução')
    const mean = (k: number, j: number, what: number) => good[k].reduce((s, i) => s + rows[i * width + (k * q + j) * 3 + what], 0) / (good[k].length || NaN)
    return {
      samples: o.samples, seed: o.seed, strength: canWeaken(spec) ? o.strength : 100, n: m.n, sizes, failed: good.map((g) => o.samples - g.length),
      paths: cells.map((c, j) => ({ from: c.from, to: c.to, value: truth[c.at], at: sizes.map((_, k) => ({ mean: mean(k, j, 0), power: mean(k, j, 1), coverage: mean(k, j, 2) })) })),
    }
  },
}
