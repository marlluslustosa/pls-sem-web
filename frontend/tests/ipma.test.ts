import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import type { EngineData, EngineSpec } from '../src/contract/engine.ts'
import { estimate } from '../src/core/estimate.ts'
import { translator } from '../src/i18n.ts'
import { ipmaSection } from '../src/report/ipma.ts'

const g: { data: EngineData; importance: number[][]; performance: number[]; items: number[]; itemsOnC4: number[] } = JSON.parse(readFileSync(new URL('./golden/_ipma.json', import.meta.url), 'utf8'))
const x = (a: number, n: number) => Array.from({ length: n }, (_, i) => `x${a + i}`)
const spec: EngineSpec = {
  indicators: x(1, 10), interactions: [], scheme: 'path', missing: 'mean', maxIterations: 1000, stopCriterion: 10,
  constructs: [{ id: 'c1', mode: 'A', items: x(1, 3) }, { id: 'c2', mode: 'A', items: x(4, 3) }, { id: 'c3', mode: 'A', items: x(7, 1) }, { id: 'c4', mode: 'A', items: x(8, 3) }],
  paths: [['c1', 'c3'], ['c2', 'c3'], ['c1', 'c4'], ['c2', 'c4'], ['c3', 'c4']],
}

it('importância e desempenho iguais a doIPMA() do cSEM', () => {
  const m = estimate(spec, g.data).ipma!
  // No cSEM, a linha é o destino e a coluna é a origem.
  g.importance.forEach((row, to) => row.forEach((v, from) => expect(m.importance[from][to] ?? 0).toBeCloseTo(v, 7)))
  g.performance.forEach((v, k) => expect(m.performance[k]).toBeCloseTo(v, 7))
  g.items.forEach((v, j) => expect(m.items[j]).toBeCloseTo(v, 7))
  const owner = spec.constructs.flatMap((c, k) => c.items.map(() => k))
  g.itemsOnC4.slice(0, 7).forEach((v, j) => expect(m.importance[owner[j]][3]! * m.itemWeights[j]!).toBeCloseTo(v, 7))
})

it('com ordem superior, o desempenho vem das dimensões', () => {
  const higher: EngineSpec = {
    ...spec, constructs: [{ id: 'c1', mode: 'A', items: ['c4', 'c5'] }, { id: 'c2', mode: 'A', items: x(7, 1) }, { id: 'c3', mode: 'A', items: x(8, 3) }],
    dimensions: [{ id: 'c4', mode: 'A', items: x(1, 3) }, { id: 'c5', mode: 'A', items: x(4, 3) }], paths: [['c1', 'c2'], ['c1', 'c3'], ['c2', 'c3']],
  }
  const e = estimate(higher, g.data)
  const [a, b] = ['c4', 'c5'].map((id) => e.lower!.ipma!.performance[e.lower!.ids.indexOf(id)]!)
  const v = e.ipma!.performance[0]!
  expect(v).toBeGreaterThan(Math.min(a, b))
  expect(v).toBeLessThan(Math.max(a, b))
  const s = ipmaSection(e, higher, translator('pt'), (id) => id)!
  expect(JSON.stringify(s)).not.toMatch(/NaN|undefined/)
  expect(s.tables[0].rows).toHaveLength(2)
})
