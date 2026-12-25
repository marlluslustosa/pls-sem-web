import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { EngineData, EngineSpec, Estimate } from '../src/contract/engine.ts'
import { bootstrapChunk, bootstrapOriginal, jackknifeChunk, summarize, type Interval } from '../src/core/bootstrap.ts'
import { normalCdf, normalQuantile } from '../src/core/distributions.ts'
import { estimate } from '../src/core/estimate.ts'
import type { FitMeasures } from '../src/core/fit.ts'
import { correctP } from '../src/report/build.ts'
import { close } from './close.ts'

const load = (f: string) => JSON.parse(readFileSync(new URL(`./golden/${f}.json`, import.meta.url), 'utf8'))
const base = (name: string) => load(name) as { spec: EngineSpec; data: EngineData }

interface Variant { name: string; change: Partial<EngineSpec>; estimate: Estimate; rows: (number | null)[][] }
describe('PLS consistente e esquema centroide iguais ao seminr', () => {
  const all: Variant[] = load('_variantes')
  it.each(all.map((v) => [`${v.name}, ${v.change.consistent ? 'consistente' : v.change.scheme}`, v] as const))('%s', (_, v) => {
    const { spec, data } = base(v.name)
    const s = { ...spec, ...v.change } as EngineSpec
    const { engine: _e, engineVersion: _v, ...expected } = v.estimate
    close(estimate(s, data), expected, 1e-7)
    const { layout } = bootstrapOriginal(s, data)
    const got = bootstrapChunk(s, data, 123, 1, v.rows.length)
    v.rows.forEach((row, i) => close(Array.from(got.subarray(i * layout.length, (i + 1) * layout.length), (x) => (Number.isFinite(x) ? x : null)), row, 1e-7, `subamostra ${i + 1}`))
  })
})

interface Fit { name: string; consistent: boolean; saturated: FitMeasures; estimated: FitMeasures; nfi: number; rmsTheta: number; gof: number; htmt2: [string, string, number][] }
describe('ajuste e HTMT2 iguais ao cSEM', () => {
  const all: Fit[] = load('_ajuste').cases
  it.each(all.map((v) => [`${v.name}${v.consistent ? ', consistente' : ''}`, v] as const))('%s', (_, v) => {
    const { spec, data } = base(v.name)
    const run = () => estimate({ ...spec, stopCriterion: 12, maxIterations: 5000, consistent: v.consistent || undefined }, data)
    // Confiabilidade não positiva: o PLS consistente não tem solução, e a tela explica.
    if (v.name === 'sorteado-10' && v.consistent) return expect(run).toThrow('ρA')
    const e = run()
    for (const k of ['saturated', 'estimated'] as const)
      for (const [m, x] of Object.entries(v[k])) if (x !== null) close(e.fit![k][m as keyof FitMeasures], x, 1e-6, `${k}.${m}`)
    if (v.nfi !== null) close(e.fit!.estimated.nfi, v.nfi, 1e-6, 'nfi')
    close(e.fit!.rmsTheta, v.rmsTheta, 1e-6, 'rmsTheta')
    close(e.fit!.gof, v.gof, 1e-6, 'gof')
    for (const [a, b, x] of v.htmt2.filter((h) => h[2] !== null)) {
      const [i, j] = [e.ids.indexOf(a), e.ids.indexOf(b)].sort((p, q) => p - q)
      close(e.htmt2![i][j], x, 1e-6, `htmt2 ${a} ${b}`)
    }
    expect(all.length).toBeGreaterThan(20)
  })
})

describe('intervalos e valores-p iguais aos do R', () => {
  const g = load('_intervalos')
  it('normal padrão', () => {
    g.z.forEach((z: number, i: number) => close(normalCdf(z), g.cdf[i], 1e-14))
    ;[1e-8, 0.001, 0.2, 0.5, 0.8, 0.999].forEach((p, i) => close(normalQuantile(p), g.q[i], 1e-12))
  })
  it('correção de viés e BCa', () => {
    for (const c of g.cases) {
      const of = (interval: Interval) => {
        const s = summarize(Float64Array.from(c.x), c.original, 0.05, 2, interval, Float64Array.from(c.jack))
        return [s.low, s.high]
      }
      close(of('bc'), c.bc, 1e-10)
      close(of('bca'), c.bca, 1e-10)
    }
  })
  it('Holm e Bonferroni', () => {
    const { holm, bonferroni } = correctP(g.p)
    close(holm, g.holm, 1e-12)
    close(bonferroni, g.bonferroni, 1e-12)
  })
  it('o jackknife reestima sem um caso por vez', () => {
    const { spec, data } = base('ecsi')
    const { layout } = bootstrapOriginal(spec, data)
    const rows = jackknifeChunk(spec, data, 3, 4)
    const without = data.map((c) => c.filter((_, i) => i !== 3))
    close(Array.from(rows.subarray(layout.length)), Array.from(bootstrapOriginal(spec, without).original), 1e-9)
  })
})
