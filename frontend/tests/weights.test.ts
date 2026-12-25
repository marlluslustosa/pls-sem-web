import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { redundancy } from '../src/analyses/redundancy.ts'
import type { EngineData, EngineSpec } from '../src/contract/engine.ts'
import { bootstrapChunk } from '../src/core/bootstrap.ts'
import { estimate } from '../src/core/estimate.ts'

const x = (a: number, n: number) => Array.from({ length: n }, (_, i) => `x${a + i}`)
const spec: EngineSpec = {
  indicators: x(1, 14), scheme: 'path', missing: 'mean', maxIterations: 300, stopCriterion: 7,
  constructs: [{ id: 'c1', mode: 'A', items: x(1, 3) }, { id: 'c2', mode: 'A', items: x(4, 3) }, { id: 'c3', mode: 'A', items: x(7, 1) }, { id: 'c4', mode: 'A', items: x(8, 3) }, { id: 'c5', mode: 'B', items: x(11, 4) }],
  interactions: [{ id: 'i1', iv: 'c3', moderator: 'c5' }],
  paths: [['c1', 'c3'], ['c2', 'c3'], ['c1', 'c4'], ['c2', 'c4'], ['c3', 'c4'], ['c5', 'c4'], ['i1', 'c4']],
}
const weighted: EngineSpec = { ...spec, weighted: true }
const g: { data: EngineData; w: number[]; paths: number[]; loadings: number[]; r2: number[]; redundancy: { data: EngineData; path: number; sd: number; low: number } } =
  JSON.parse(readFileSync(new URL('./golden/_pesos.json', import.meta.url), 'utf8'))
const near = (a: number | null, b: number, e = 1e-4) => expect(Math.abs(a! - b)).toBeLessThan(e)
const repeated = g.data.map((c) => c.flatMap((v, i) => Array<number | null>(g.w[i]).fill(v)))

describe('PLS ponderado', () => {
  const e = estimate(weighted, [...g.data, g.w])
  it('peso inteiro equivale a repetir o caso, como no seminr', () => {
    spec.paths.forEach(([a, b], i) => near(e.paths[e.ids.indexOf(a)][e.ids.indexOf(b)], g.paths[i], 2e-3 * (a === 'i1' ? 1 : 0.05)))
    e.loadings.forEach((v, i) => near(v, g.loadings[i]))
    near(e.r2[2], g.r2[0]); near(e.r2[3], g.r2[1])
    expect(e.n).toBe(344)
  })
  it('ajuste, f², HTMT, desempenho e viés do método também', () => {
    const plain = { ...spec, interactions: [], paths: spec.paths.slice(0, 6) }
    const [a, b] = [estimate({ ...plain, weighted: true }, [...g.data, g.w]), estimate(plain, repeated)]
    near(a.fit!.saturated.srmr, b.fit!.saturated.srmr!, 1e-8)
    a.f2.forEach((row, i) => row.forEach((v, j) => { if (v !== null) near(v, b.f2[i][j]!, 1e-6) }))
    a.ipma!.performance.forEach((v, i) => near(v, b.ipma!.performance[i]!, 1e-6))
    near(a.bias!.harman, b.bias!.harman!, 1e-8)
  })
  it('pesos iguais não mudam nada; peso zero ou vazio tira o caso', () => {
    const [a, b] = [estimate(weighted, [...g.data, g.w.map(() => 5)]), estimate(spec, g.data)]
    a.paths.flat().forEach((v, i) => { if (v !== null) near(v, b.paths.flat()[i]!, 1e-9) })
    const some = estimate(weighted, [...g.data, g.w.map((_, i) => (i % 3 ? 1 : i % 2 ? 0 : null)) as (number | null)[]])
    const without = estimate(spec, g.data.map((c) => c.filter((_, i) => i % 3)))
    expect(some.n).toBe(without.n)
    some.paths.flat().forEach((v, i) => { if (v !== null) near(v, without.paths.flat()[i]!, 1e-9) })
  })
  it('bootstrapping leva o peso de cada caso', () => {
    const same = bootstrapChunk(weighted, [...g.data, g.w.map(() => 2)], 123, 1, 3)
    bootstrapChunk(spec, g.data, 123, 1, 3).forEach((v, i) => { if (Number.isFinite(v)) near(same[i], v, 1e-8) })
    expect(bootstrapChunk(weighted, [...g.data, g.w], 123, 1, 3)).not.toEqual(same)
  })
})

it('análise de redundância como no seminr', () => {
  const s: EngineSpec = { ...spec, indicators: x(1, 4), interactions: [], constructs: [{ id: 'c1', mode: 'B', items: x(1, 3) }, { id: 'c2', mode: 'A', items: ['x4'] }], paths: [['c1', 'c2']] }
  const o = { samples: 100, seed: 123, construct: 'c1', column: 'global', values: g.redundancy.data[3] }
  const r = redundancy.finish(s, g.redundancy.data, o, redundancy.chunk(s, g.redundancy.data, o, 1, 100))
  near(r.path.original, g.redundancy.path); near(r.path.sd, g.redundancy.sd); near(r.path.low, g.redundancy.low)
})
