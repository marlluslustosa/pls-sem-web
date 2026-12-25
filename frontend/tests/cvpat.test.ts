import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import type { EngineData, EngineSpec } from '../src/contract/engine.ts'
import { predict } from '../src/core/predict.ts'

const x = (a: number, n: number) => Array.from({ length: n }, (_, i) => `x${a + i}`)
const spec: EngineSpec = {
  indicators: x(1, 10), interactions: [], scheme: 'path', missing: 'mean', maxIterations: 300, stopCriterion: 7,
  constructs: [{ id: 'c1', mode: 'A', items: x(1, 3) }, { id: 'c2', mode: 'A', items: x(4, 3) }, { id: 'c3', mode: 'A', items: x(7, 1) }, { id: 'c4', mode: 'A', items: x(8, 3) }],
  paths: [['c1', 'c3'], ['c2', 'c3'], ['c1', 'c4'], ['c2', 'c4'], ['c3', 'c4']],
}
// Colunas do pacote: perda do PLS, perda da alternativa, diferença, t e valor-p.
const g: { data: EngineData; lm: number[][]; ia: number[][] } = JSON.parse(readFileSync(new URL('./golden/_cvpat.json', import.meta.url), 'utf8'))

it('CVPAT como em assess_cvpat() do seminrExtras', () => {
  const r = predict(spec, g.data, { folds: 10, reps: 1, seed: 123, technique: 'direct' }).cvpat!
  expect(r.map((c) => c.construct)).toEqual(['c3', 'c4', null])
  r.forEach((c, i) => {
    expect(c.pls).toBeCloseTo(g.lm[i][0], 6)
    expect(c.lm).toBeCloseTo(g.lm[i][1], 6)
    // O pacote usa a média da amostra inteira; aqui, a dos casos de treino, como no Q²predict.
    expect(Math.abs(c.mean / g.ia[i][1] - 1)).toBeLessThan(0.02)
    // Lá, o erro-padrão vem de sorteio e o sinal é o oposto.
    expect(Math.abs(Math.abs(c.tLm!) - Math.abs(g.lm[i][3]))).toBeLessThan(0.05 * Math.abs(g.lm[i][3]) + 0.05)
    expect(Math.abs(Math.abs(c.tMean!) - Math.abs(g.ia[i][3]))).toBeLessThan(0.08 * Math.abs(g.ia[i][3]))
    expect(Math.abs(c.pLm! - g.lm[i][4])).toBeLessThan(0.03)
  })
})
