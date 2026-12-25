import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { benjaminiHochberg, cta } from '../src/analyses/cta.ts'
import { ctaSection } from '../src/analyses/cta.report.ts'
import type { EngineData, EngineSpec } from '../src/contract/engine.ts'
import { estimate } from '../src/core/estimate.ts'
import { translator } from '../src/i18n.ts'

const x = (a: number, n: number) => Array.from({ length: n }, (_, i) => `x${a + i}`)
const spec: EngineSpec = {
  indicators: x(1, 14), interactions: [], scheme: 'path', missing: 'mean', maxIterations: 300, stopCriterion: 7,
  constructs: [{ id: 'c1', mode: 'A', items: x(1, 3) }, { id: 'c2', mode: 'A', items: x(4, 3) }, { id: 'c3', mode: 'A', items: x(7, 1) }, { id: 'c4', mode: 'A', items: x(8, 3) }, { id: 'c5', mode: 'B', items: x(11, 4) }],
  paths: [['c1', 'c3'], ['c2', 'c3'], ['c1', 'c4'], ['c2', 'c4'], ['c3', 'c4'], ['c5', 'c4']],
}
interface Golden { construct: string; donor?: string; value: number | number[]; low: number | number[]; high: number | number[]; p: number | number[]; adjusted: number | number[]; package: number | number[] }
const g: { data: EngineData; cta: Golden[]; bias: { harman: number; vif: number[] } } = JSON.parse(readFileSync(new URL('./golden/_cta.json', import.meta.url), 'utf8'))

describe('CTA-PLS', () => {
  const o = { samples: 300, seed: 123 }
  const r = cta.finish(spec, g.data, o, Float64Array.from([...cta.chunk(spec, g.data, o, 1, 120), ...cta.chunk(spec, g.data, o, 121, 300)]))
  it('mesmos constructos, doadores e tétrades do seminrExtras', () => {
    expect(r.constructs.map((c) => [c.construct, c.donor ?? null])).toEqual(g.cta.map((c) => [c.construct, c.donor ?? null]))
    expect(r.skipped).toEqual(['c3'])
    g.cta.forEach((w, k) => (['value', 'low', 'high', 'p', 'adjusted'] as const).forEach((f) =>
      [w[f]].flat().forEach((v, i) => expect(r.constructs[k].tetrads[i][f], `${w.construct} ${f}`).toBeCloseTo(v, 8))))
    // O pacote sorteia de outro modo; os valores-p só podem diferir pelo acaso.
    const many = cta.finish(spec, g.data, { samples: 3000, seed: 123 }, cta.chunk(spec, g.data, { samples: 3000, seed: 123 }, 1, 3000))
    g.cta.forEach((w, k) => [w.package].flat().forEach((v, i) => expect(Math.abs(many.constructs[k].tetrads[i].p - v)).toBeLessThan(0.06)))
  })
  it('correção de Benjamini e Hochberg', () => {
    benjaminiHochberg([0.01, 0.04, 0.03, 0.5]).forEach((v, i) => expect(v).toBeCloseTo([0.04, 0.16 / 3, 0.16 / 3, 0.5][i], 12))
  })
  it('moderação fica fora e o relatório nomeia o doador', () => {
    const moderated: EngineSpec = { ...spec, interactions: [{ id: 'i1', iv: 'c3', moderator: 'c5' }], paths: [...spec.paths, ['i1', 'c4']] }
    expect(cta.chunk(moderated, g.data, o, 1, 1)).toEqual(cta.chunk(spec, g.data, o, 1, 1))
    for (const lang of ['pt', 'en'] as const) {
      const s = ctaSection(r, translator(lang), (id) => id.toUpperCase())
      expect(s.tables[0].rows).toHaveLength(4)
      expect(s.advice.join(' ')).toContain('C3')
    }
  })
})

it('viés do método: Harman e VIF de colinearidade completa', () => {
  const e = estimate(spec, g.data)
  expect(e.bias!.harman).toBeCloseTo(g.bias.harman, 8)
  g.bias.vif.forEach((v, i) => expect(Math.abs(e.bias!.vif[i]! - v)).toBeLessThan(1e-5))
  // Com o PLS consistente, o VIF continua o dos escores.
  estimate({ ...spec, consistent: true }, g.data).bias!.vif.forEach((v, i) => expect(v).toBeCloseTo(e.bias!.vif[i]!, 8))
})
