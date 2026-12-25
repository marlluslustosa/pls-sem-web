import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { groups, type Groups } from '../src/analyses/groups.ts'
import type { EngineData, EngineSpec } from '../src/contract/engine.ts'

type Named = Record<string, number>
const g: {
  data: EngineData; complete: EngineData; member: number[]; nboot: number
  seminr: { source: string; target: string; group1_beta: number; group2_beta: number; diff: number; pls_mga_p: number }[]
  micom: Record<'c' | 'pc' | 'mean' | 'pmean' | 'var' | 'pvar', Named>; mgd: Record<'diff' | 'chin' | 'nitzl', Named>
} = JSON.parse(readFileSync(new URL('./golden/_grupos.json', import.meta.url), 'utf8'))
const x = (a: number, n: number) => Array.from({ length: n }, (_, i) => `x${a + i}`)
const spec: EngineSpec = {
  indicators: x(1, 10), interactions: [], scheme: 'path', missing: 'mean', maxIterations: 300, stopCriterion: 7,
  constructs: [{ id: 'c1', mode: 'A', items: x(1, 3) }, { id: 'c2', mode: 'A', items: x(4, 3) }, { id: 'c3', mode: 'A', items: x(7, 1) }, { id: 'c4', mode: 'A', items: x(8, 3) }],
  paths: [['c1', 'c3'], ['c2', 'c3'], ['c1', 'c4'], ['c2', 'c4'], ['c3', 'c4']],
}
const run = (data: EngineData, samples: number, s = spec): Groups => {
  const o = { samples, seed: 123, column: 'g', a: '1', b: '2', member: g.member }
  // Em duas partes, como nos Web Workers: o resultado não pode depender da divisão.
  const [p, q] = [groups.chunk(s, data, o, 1, 70), groups.chunk(s, data, o, 71, samples)]
  return groups.finish(s, data, o, Float64Array.from([...p, ...q]))
}

describe('comparação de grupos', () => {
  it('coeficientes e valor-p do PLS-MGA iguais a estimate_pls_mga(), com a mesma semente', () => {
    const r = run(g.data, g.nboot)
    for (const k of g.seminr) {
      const p = r.paths.find((v) => v.from === k.source && v.to === k.target)!
      expect(p.a).toBeCloseTo(k.group1_beta, 6)
      expect(p.b).toBeCloseTo(k.group2_beta, 6)
      expect(p.diff).toBeCloseTo(k.diff, 6)
      expect(p.mga).toBeCloseTo(2 * Math.min(k.pls_mga_p, 1 - k.pls_mga_p), 6)
    }
  })
  it('MICOM, permutação e Welch como no cSEM', () => {
    const r = run(g.complete, 1000)
    for (const c of r.constructs) {
      if (!c.single) expect(c.c).toBeCloseTo(g.micom.c[c.id], 6)
      expect(c.mean.value).toBeCloseTo(g.micom.mean[c.id], 6)
      expect(c.variance.value).toBeCloseTo(g.micom.var[c.id], 6)
      // Sorteios diferentes: a comparação dos valores-p é aproximada.
      if (!c.single) expect(Math.abs(c.p - g.micom.pc[c.id])).toBeLessThan(0.08)
      expect(Math.abs(c.mean.p - g.micom.pmean[c.id])).toBeLessThan(0.08)
      expect(Math.abs(c.variance.p - g.micom.pvar[c.id])).toBeLessThan(0.08)
    }
    for (const p of r.paths) {
      const k = `${p.to} ~ ${p.from}`
      expect(p.diff).toBeCloseTo(g.mgd.diff[k], 6)
      expect(Math.abs(p.permutation - g.mgd.chin[k])).toBeLessThan(0.08)
      expect(Math.abs(p.welch - g.mgd.nitzl[k])).toBeLessThan(0.05)
    }
  })
  it('com PLS consistente, como testMGD() do cSEM', () => {
    const k: Record<'diff' | 'chin', Named> = JSON.parse(readFileSync(new URL('./golden/_grupos_plsc.json', import.meta.url), 'utf8'))
    for (const p of run(g.complete, 1000, { ...spec, consistent: true }).paths) {
      expect(p.diff).toBeCloseTo(k.diff[`${p.to} ~ ${p.from}`], 5)
      expect(Math.abs(p.permutation - k.chin[`${p.to} ~ ${p.from}`])).toBeLessThan(0.08)
    }
  })
  it('funciona com PLS consistente, moderação e exclusão por casos', () => {
    for (const s of [
      { ...spec, consistent: true as const },
      { ...spec, missing: 'casewise' as const, interactions: [{ id: 'i1', iv: 'c1', moderator: 'c2' }], paths: [...spec.paths, ['i1', 'c4'] as [string, string]] },
    ]) {
      const r = run(g.data, 100, s)
      expect(JSON.stringify(r)).not.toContain('null')
      expect(r.paths).toHaveLength(s.paths.length)
    }
  })
  it('grupo pequeno demais avisa', () => {
    expect(() => groups.chunk(spec, g.data, { samples: 100, seed: 1, column: 'g', a: '1', b: '2', member: g.member.map((_, i) => (i < 2 ? 1 : 2)) }, 1, 1)).toThrow('grupo')
  })
})
