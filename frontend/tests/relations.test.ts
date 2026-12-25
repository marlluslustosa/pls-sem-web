import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { curves } from '../src/analyses/curves.ts'
import { curvesSection } from '../src/analyses/curves.report.ts'
import type { EngineData, EngineSpec } from '../src/contract/engine.ts'
import { bootstrapChunk, bootstrapOriginal } from '../src/core/bootstrap.ts'
import { estimate } from '../src/core/estimate.ts'
import { detectable, requiredSample } from '../src/core/power.ts'
import { buildSummary } from '../src/core/summary.ts'
import { translator } from '../src/i18n.ts'
import { conditionalParts, significantRanges } from '../src/report/conditional.ts'

const x = (a: number, n: number) => Array.from({ length: n }, (_, i) => `x${a + i}`)
const measured = [{ id: 'c1', mode: 'A' as const, items: x(1, 3) }, { id: 'c2', mode: 'A' as const, items: x(4, 3) }, { id: 'c3', mode: 'A' as const, items: x(7, 1) }, { id: 'c4', mode: 'A' as const, items: x(8, 3) }]
const simple: EngineSpec = {
  indicators: x(1, 10), interactions: [], scheme: 'path', missing: 'mean', maxIterations: 300, stopCriterion: 7, constructs: measured,
  paths: [['c1', 'c3'], ['c2', 'c3'], ['c1', 'c4'], ['c2', 'c4'], ['c3', 'c4']],
}
const moderated: EngineSpec = {
  ...simple, indicators: x(1, 14), constructs: [...measured, { id: 'c5', mode: 'A', items: x(11, 4) }], interactions: [{ id: 'i1', iv: 'c3', moderator: 'c5' }], paths: [...simple.paths, ['c5', 'c4'], ['i1', 'c4']],
}
const g: { data: EngineData; cond: { levels: number[][]; index: number[] }; quad: number[]; q2: number[] } = JSON.parse(readFileSync(new URL('./golden/_relacoes.json', import.meta.url), 'utf8'))
const ten = g.data.slice(0, 10)
const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-4)

describe('efeitos que dependem do moderador', () => {
  const { layout, original } = bootstrapOriginal(moderated, g.data)
  const s = buildSummary('core', moderated, layout, original, bootstrapChunk(moderated, g.data, 123, 1, 200), { samples: 200, seed: 123, alpha: 0.05, tails: 2 })
  const c = s.conditional!
  it('efeito por nível, efeito indireto condicional e índice, do bootstrap do seminr', () => {
    const route = c.indirect.find((r) => r.route.join() === 'c1,c3,c4')!
    ;[0, 1, 2].forEach((i) => {
      const [v, lo, hi, w, wlo, whi] = g.cond.levels[i]
      const a = c.slopes[0].levels[i]
      near(a.original, v); near(a.low, lo); near(a.high, hi)
      near(route.levels[i].original, w); near(route.levels[i].low, wlo); near(route.levels[i].high, whi)
    })
    const two = c.slopes[0].curve.find((k) => Math.abs(k.level - 2) < 1e-9)!
    near(two.value, g.cond.levels[3][0]); near(two.low, g.cond.levels[3][1]); near(two.high, g.cond.levels[3][2])
    near(route.index!.original, g.cond.index[0]); near(route.index!.low, g.cond.index[1]); near(route.index!.high, g.cond.index[2])
    // Trajeto que não passa pelo trecho moderado não entra.
    expect(c.indirect.every((r) => r.route.includes('c3') && r.route.at(-1) === 'c4')).toBe(true)
    expect(JSON.stringify(conditionalParts(c, {}, translator('pt'), (id) => id))).not.toMatch(/NaN|undefined|Infinity/)
  })
  it('acha a faixa de Johnson-Neyman', () => {
    // Efeito = nível, intervalo de ±1: significativo abaixo de −1 e acima de 1.
    const curve = Array.from({ length: 81 }, (_, i) => (i - 40) / 10).map((level) => ({ level, value: level, low: level - 1.05, high: level + 1.05 }))
    const r = significantRanges(curve, [-2, 3])
    expect(r).toHaveLength(2)
    expect(r[0][0]).toBe(-2); expect(r[0][1]).toBeCloseTo(-1.05, 9)
    expect(r[1][0]).toBeCloseTo(1.05, 9); expect(r[1][1]).toBe(3)
    expect(significantRanges(curve.map((k) => ({ ...k, low: 0.1, high: 1 })), [-2, 2])).toEqual([[-2, 2]])
    expect(significantRanges(curve.map((k) => ({ ...k, low: -1, high: 1 })), [-2, 2])).toEqual([])
  })
})

it('termo quadrático como quadratic_term() do seminr', () => {
  const o = { samples: 200, seed: 123 }
  const r = curves.finish(simple, ten, o, curves.chunk(simple, ten, o, 1, 200))
  const p = r.paths.find((q) => q.from === 'c2' && q.to === 'c4')!
  near(p.linear, g.quad[0]); near(p.quadratic.original, g.quad[1]); near(p.quadratic.mean, g.quad[2]); near(p.quadratic.sd, g.quad[3])
  expect(r.paths).toHaveLength(5)
  expect(JSON.stringify(curvesSection(r, translator('pt'), (id) => id))).not.toMatch(/NaN|undefined|Infinity/)
})

it('Q² por blindfolding igual à segunda implementação, feita com o seminr', () => {
  const e = estimate(simple, ten)
  expect(e.q2!.distance).toBe(7)
  expect(e.q2!.q2.slice(0, 2)).toEqual([null, null])
  near(e.q2!.q2[2]!, g.q2[0]); near(e.q2!.q2[3]!, g.q2[1])
})

it('tamanho da amostra como em Kock e Hadaya (2018)', () => {
  // Referência do método: caminho de 0,197 pede 160 casos pela raiz inversa e 146 pela gama-exponencial.
  expect(requiredSample(0.197)).toEqual({ inverse: 160, gamma: 146 })
  expect(requiredSample(0.2).inverse).toBe(155)
  // Caminhos grandes: a gama-exponencial deixa de se aplicar, em vez de pedir 2 casos.
  for (const beta of [0.5, 0.6, 0.9]) for (const alpha of [0.01, 0.05, 0.1]) for (const power of [0.8, 0.9, 0.95]) {
    const { inverse, gamma } = requiredSample(beta, alpha, power)
    if (gamma !== null) { expect(gamma).toBeGreaterThan(0.5 * inverse - 1e-9); expect(gamma).toBeLessThanOrEqual(inverse) }
  }
  expect(requiredSample(0.6).gamma).toBeNull()
  expect(requiredSample(0.9).gamma).toBeNull()
  expect(detectable(155)).toBeLessThan(0.2)
})
