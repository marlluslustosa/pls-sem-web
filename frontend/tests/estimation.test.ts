import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { EngineData, EngineSpec } from '../src/contract/engine.ts'
import { bootstrapChunk } from '../src/core/bootstrap.ts'
import { estimate } from '../src/core/estimate.ts'
import { prepare } from '../src/core/model.ts'
import { Estimator } from '../src/core/solver.ts'

const x = (a: number, n: number) => Array.from({ length: n }, (_, i) => `x${a + i}`)
const spec: EngineSpec = {
  indicators: x(1, 13), interactions: [], scheme: 'path', missing: 'mean', maxIterations: 3000, stopCriterion: 10,
  constructs: [{ id: 'c1', mode: 'A', items: x(1, 3) }, { id: 'c2', mode: 'A', items: x(4, 3) }, { id: 'c3', mode: 'A', items: x(7, 1) }, { id: 'c4', mode: 'A', items: x(8, 3) }, { id: 'c5', mode: 'B', items: x(11, 3) }],
  paths: [['c1', 'c3'], ['c2', 'c3'], ['c5', 'c3'], ['c1', 'c4'], ['c2', 'c4'], ['c3', 'c4']],
}
interface One { weights: number[]; loadings: number[]; paths: number[]; r2: number[] }
const g: { data: EngineData; polychoric: number[][] } & Record<'gsca' | 'gsca_formative' | 'pca' | 'sum' | 'robust' | 'ordinal', One> =
  JSON.parse(readFileSync(new URL('./golden/_estimacao.json', import.meta.url), 'utf8'))
const near = (a: number | null, b: number, e: number) => expect(Math.abs(a! - b)).toBeLessThan(e)
const kinds: [keyof typeof g & string, Partial<EngineSpec>, number][] = [
  // Formativo na origem: referência direta em R, porque o cSEM troca as cargas nesse caso.
  ['gsca_formative', { method: 'gsca' }, 1e-7],
  ['gsca', { method: 'gsca', paths: [['c1', 'c3'], ['c2', 'c3'], ['c1', 'c4'], ['c2', 'c4'], ['c3', 'c4'], ['c4', 'c5']] }, 1e-7], ['pca', { method: 'pca' }, 1e-7], ['sum', { method: 'sum' }, 1e-9],
  ['robust', { correlations: 'spearman' }, 1e-7], ['ordinal', { correlations: 'polychoric', consistent: true }, 2e-3],
]

describe('outros tipos de estimação, como no cSEM', () => {
  it.each(kinds)('%s', (name, extra, tol) => {
    const e = estimate({ ...spec, ...extra }, g.data)
    const want = g[name] as One
    want.weights.forEach((v, i) => near(e.weights[i], v, tol))
    want.loadings.forEach((v, i) => near(e.loadings[i], v, tol))
    ;(extra.paths ?? spec.paths).forEach(([a, b], i) => near(e.paths[e.ids.indexOf(a)][e.ids.indexOf(b)], want.paths[i], tol))
    near(e.r2[2], want.r2[0], tol); near(e.r2[3], want.r2[1], tol)
    expect(e.converged).toBe(true)
    bootstrapChunk({ ...spec, ...extra }, g.data, 123, 1, 3).slice(0, 5).forEach((v) => expect(Number.isFinite(v)).toBe(true))
  })
  it('correlações policóricas como no lavaan', () => {
    const m = prepare({ ...spec, correlations: 'polychoric' }, g.data)
    const est = new Estimator(m)
    est.run(Int32Array.from({ length: m.n }, (_, i) => i))
    g.polychoric.forEach((row, i) => row.forEach((v, j) => near(est.data.S[i * m.p + j], v, 1e-6)))
  })
})
