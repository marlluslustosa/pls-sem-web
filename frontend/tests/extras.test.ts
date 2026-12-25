import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { copula } from '../src/analyses/copula.ts'
import { pcm } from '../src/analyses/pcm.ts'
import { congruence } from '../src/analyses/scores.ts'
import type { EngineData, EngineSpec } from '../src/contract/engine.ts'
import { estimate } from '../src/core/estimate.ts'

const x = (a: number, n: number) => Array.from({ length: n }, (_, i) => `x${a + i}`)
const spec: EngineSpec = {
  indicators: x(1, 10), interactions: [], scheme: 'path', missing: 'mean', maxIterations: 300, stopCriterion: 7,
  constructs: [{ id: 'c1', mode: 'A', items: x(1, 3) }, { id: 'c2', mode: 'A', items: x(4, 3) }, { id: 'c3', mode: 'A', items: x(7, 1) }, { id: 'c4', mode: 'A', items: x(8, 3) }],
  paths: [['c1', 'c3'], ['c2', 'c3'], ['c3', 'c4']],
}
const g: { data: EngineData; hausman: { value: number[]; sd: number[]; f: number }; congruence: number[][]; pcm: { without: number[]; using: number[] } } =
  JSON.parse(readFileSync(new URL('./golden/_extras.json', import.meta.url), 'utf8'))
const near = (a: number, b: number, e = 1e-4) => expect(Math.abs(a - b)).toBeLessThan(e)

it('teste de Hausman com os antecedentes indiretos como instrumentos', () => {
  const o = { samples: 200, seed: 123 }
  const h = copula.finish(spec, g.data, o, copula.chunk(spec, g.data, o, 1, 200)).hausman!
  expect(h).toHaveLength(1)
  expect(h[0]).toMatchObject({ from: 'c3', to: 'c4', instruments: ['c1', 'c2'] })
  near(h[0].corrected.original, g.hausman.value[0]); near(h[0].term.original, g.hausman.value[1])
  near(h[0].corrected.sd!, g.hausman.sd[0]); near(h[0].term.sd!, g.hausman.sd[1]); near(h[0].strength, g.hausman.f, 1e-2)
  // Com as setas diretas não sobra instrumento.
  const s: EngineSpec = { ...spec, paths: [...spec.paths, ['c1', 'c4'], ['c2', 'c4']] }
  expect(copula.finish(s, g.data, o, copula.chunk(s, g.data, o, 1, 20)).hausman).toBeUndefined()
})
it('congruência entre as redes de correlações, como no seminrExtras', () => {
  const e = estimate(spec, g.data)
  const p = e.ids.map((_, i) => e.constructCorrelations[i].map((v, j) => (i === j ? (e.rhoA[i] ?? 1) : v!)))
  p.forEach((a, i) => p.forEach((b, j) => near(congruence(a, b), g.congruence[i][j])))
})
it('contribuição do mediador, com a mesma divisão do seminr', () => {
  const o = { samples: 1, seed: 123 }
  const r = pcm.finish(spec, g.data, o, pcm.chunk(spec, g.data, o, 1, 1))
  expect(r.routes.map((q) => [q.from, q.via, q.to].join())).toEqual(['c1,c3,c4', 'c2,c3,c4'])
  r.routes[0].items.forEach((i, k) => { near(i.without, g.pcm.without[k]); near(i.using, g.pcm.using[k]) })
})
