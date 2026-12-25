import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { models } from '../src/analyses/models.ts'
import { modelsSection } from '../src/analyses/models.report.ts'
import { rivalsOf, stillCompared } from '../src/analyses/rivals.ts'
import type { EngineData, EngineSpec } from '../src/contract/engine.ts'
import { translator } from '../src/i18n.ts'
import { defaultSettings, type Dataset, type Model } from '../src/model/types.ts'

const x = (a: number, n: number) => Array.from({ length: n }, (_, i) => `x${a + i}`)
const spec: EngineSpec = {
  indicators: x(1, 10), interactions: [], scheme: 'path', missing: 'mean', maxIterations: 300, stopCriterion: 7,
  constructs: [{ id: 'c1', mode: 'A', items: x(1, 3) }, { id: 'c2', mode: 'A', items: x(4, 3) }, { id: 'c3', mode: 'A', items: x(7, 1) }, { id: 'c4', mode: 'A', items: x(8, 3) }],
  paths: [['c1', 'c3'], ['c2', 'c3'], ['c1', 'c4'], ['c2', 'c4'], ['c3', 'c4']],
}
const g: { data: EngineData; criteria: number[][]; weights: number[][]; cvpat: number[] } = JSON.parse(readFileSync(new URL('./golden/_modelos.json', import.meta.url), 'utf8'))

describe('comparar modelos', () => {
  const o = { samples: 1, seed: 123, name: 'a', rivals: [{ id: 'm2', name: 'b', design: '', shared: { c3: 'c3', c4: 'c4' }, spec: { ...spec, paths: [['c1', 'c3'], ['c2', 'c3'], ['c3', 'c4']] as [string, string][] }, data: g.data }] }
  const r = models.finish(spec, g.data, o, models.chunk(spec, g.data, o, 1, 1))
  it('BIC, AIC, pesos e CVPAT como no seminr e no seminrExtras', () => {
    const c4 = r.outcomes.find((c) => c.construct === 'c4')!.models
    c4.forEach((m, i) => {
      expect(m.bic).toBeCloseTo(g.criteria[i][0], 5)
      expect(m.aic).toBeCloseTo(g.criteria[i][1], 5)
      expect(m.bicWeight).toBeCloseTo(g.weights[i][0], 6)
      expect(m.aicWeight).toBeCloseTo(g.weights[i][1], 6)
      // O pacote sorteia outra divisão para o segundo modelo; aqui, os dois usam a mesma.
      expect(Math.abs(m.loss! / g.cvpat[i] - 1)).toBeLessThan(i ? 0.005 : 1e-6)
    })
    expect(Math.abs(Math.abs(c4[1].t!) - Math.abs(g.cvpat[3]))).toBeLessThan(0.1 * Math.abs(g.cvpat[3]) + 0.05)
    expect(Math.abs(c4[1].p! - g.cvpat[4])).toBeLessThan(0.03)
    expect(JSON.stringify(modelsSection(r, translator('pt'), (id) => id))).not.toMatch(/NaN|undefined|Infinity/)
  })
  it('acha sozinho os modelos comparáveis e percebe quando um deles muda', () => {
    const columns = g.data.map((values, i) => ({ name: `v${i + 1}`, kind: 'number' as const, values }))
    const dataset: Dataset = { revision: 'd', name: 'd', rows: columns[0].values.length, missingCodes: [], columns }
    const make = (id: string, pairs: [string, string][], last = ['v8', 'v9', 'v10']): Model => ({
      id, name: id, notes: [], moderations: [],
      constructs: ([['A', ['v1', 'v2', 'v3']], ['B', ['v7']], ['C', last]] as const).map(([name, items], i) => ({ id: `${id}${name}`, name, mode: 'A', items: [...items], x: 200 * i, y: 0, side: 'left' })),
      paths: pairs.map(([a, b]) => ({ id: `${id}${a}${b}`, source: id + a, target: id + b })),
    })
    const all = [make('m1', [['A', 'B'], ['B', 'C']]), make('m2', [['A', 'C'], ['B', 'C']]), make('m3', [['A', 'B'], ['B', 'C']]), make('m4', [['A', 'C'], ['B', 'C']], ['v8', 'v9'])]
    const found = rivalsOf(all[0], all, dataset, defaultSettings)
    // m3 é igual ao atual e m4 mede o resultado de outro jeito.
    expect(found.map((f) => f.id)).toEqual(['m2'])
    const kept = { ...r, rivals: found.map(({ id, name, design }) => ({ id, name, design })) }
    expect(stillCompared(kept, all)).toBe(true)
    expect(stillCompared(kept, [all[0], make('m2', [['A', 'C']])])).toBe(false)
  })
})
