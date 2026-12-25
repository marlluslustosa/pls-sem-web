import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { copula, copulaTerm, powerOf, shape } from '../src/analyses/copula.ts'
import { choose, em, fimix, fimixSetup } from '../src/analyses/fimix.ts'
import { climb, pos, posSetup } from '../src/analyses/pos.ts'
import { innerModel } from '../src/analyses/scores.ts'
import type { EngineData, EngineSpec } from '../src/contract/engine.ts'
import { RRandom } from '../src/core/rng.ts'

const x = (a: number, n: number) => Array.from({ length: n }, (_, i) => `x${a + i}`)
const spec: EngineSpec = {
  indicators: x(1, 10), interactions: [], scheme: 'path', missing: 'mean', maxIterations: 300, stopCriterion: 7,
  constructs: [{ id: 'c1', mode: 'A', items: x(1, 3) }, { id: 'c2', mode: 'A', items: x(4, 3) }, { id: 'c3', mode: 'A', items: x(7, 1) }, { id: 'c4', mode: 'A', items: x(8, 3) }],
  paths: [['c1', 'c3'], ['c2', 'c3'], ['c1', 'c4'], ['c2', 'c4'], ['c3', 'c4']],
}
interface Golden {
  data: EngineData; small: EngineData; rexp: number[]; shape: Record<string, number[]>
  copula: { to: string; with: string[]; value: number[]; sd: number[] }[]
  fimix: { k: number; seed: number; lnL: number; share: number[]; q: number; ic: Record<string, number>; paths: number[][]; variance: number[][] }[]
  pos: { seed: number; objective: number; member: number[]; r2: number[][] }[]
}
const g: Golden = JSON.parse(readFileSync(new URL('./golden/_segmentos.json', import.meta.url), 'utf8'))
const near = (a: number, b: number, e = 1e-4) => expect(Math.abs(a - b)).toBeLessThan(e)

it('sorteio exponencial do R', () => {
  const r = new RRandom(1)
  g.rexp.forEach((v) => expect(r.exponential()).toBeCloseTo(v, 12))
})

describe('endogeneidade por cópula', () => {
  const o = { samples: 100, seed: 123 }
  const r = copula.finish(spec, g.data, o, copula.chunk(spec, g.data, o, 1, 100))
  it('coeficientes e erros como lm() no R', () => {
    for (const c of g.copula) {
      const w = [c.with].flat()
      const list = (w.length > 1 ? r.joint : r.single).filter((k) => k.to === c.to && w.includes(k.from))
      expect(list).toHaveLength(w.length)
      list.forEach((k, i) => {
        near(k.corrected.original, c.value[i]); near(k.term.original, c.value[w.length + i])
        near(k.corrected.sd!, c.sd[i], 1e-3); near(k.term.sd!, c.sd[w.length + i], 1e-3)
      })
    }
  })
  it('forma da distribuição e força do teste', () => {
    const { score } = innerModel(spec, g.data)
    for (const [id, [skew, ad]] of Object.entries(g.shape)) {
      near(shape(score.get(id)!).skewness, skew); near(shape(score.get(id)!).andersonDarling, ad, 1e-3)
    }
    expect(r.sources.find((s) => s.id === 'c3')!.power).toBe('categories')
    expect(r.sources.find((s) => s.id === 'c1')!.power).toBe('weak')
    expect(powerOf(1500, { skewness: -0.9, andersonDarling: 30, values: 400 })).toBe('enough')
    expect(powerOf(5000, { skewness: 0, andersonDarling: 0.3, values: 400 })).toBe('weak')
  })
  it('o maior valor não vai ao infinito e os empates ficam juntos', () => {
    const v = copulaTerm(Float64Array.from([1, 2, 2, 5]))
    expect([...v].every(Number.isFinite)).toBe(true)
    expect(v[1]).toBe(v[2])
    expect(v[3]).toBeCloseTo(1.1503493803760079, 10)
  })
})

describe('FIMIX-PLS', () => {
  const s = fimixSetup(spec, g.data)
  it('cada partida chega à mesma solução do seminrExtras', () => {
    for (const w of g.fimix) {
      const r = em(s, w.k, w.seed)!
      near(r.lnL, w.lnL, 1e-2)
      w.share.forEach((v, i) => near(r.share[i], v, 1e-3))
      w.paths.forEach((row, i) => [1, 2, 5, 6, 7].forEach((at, j) => near(r.theta[i * s.per + at], row[j], 5e-3)))
      expect(r.odd).toBe(Math.min(...w.variance.flat()) < 0.01)
    }
  })
  const o = { samples: 3, seed: 123, columns: [{ column: 'a', names: ['x', 'y'], member: g.data[0].map((_, i) => 1 + (i % 2)) }] }
  const r = fimix.finish(spec, g.data, o, fimix.chunk(spec, g.data, o, 1, 12))
  it('critérios, com o MDL5 de fator cinco, e um só segmento como comparação', () => {
    const w = g.fimix[0]
    const f = r.fits.find((k) => k.k === 2)!
    expect(f.parameters).toBe(w.q)
    ;([['aic3', 'AIC3'], ['aic4', 'AIC4'], ['bic', 'BIC'], ['caic', 'CAIC'], ['entropy', 'EN']] as const).forEach(([a, b]) => near(f[a]!, w.ic[b], 2e-2))
    expect(f.mdl5).toBeCloseTo(-2 * f.lnL + 5 * f.parameters * Math.log(344), 8)
    expect(r.fits[0].k).toBe(1)
    expect(r.failed).toBeGreaterThan(0)
    expect(r.segments.reduce((a, k) => a + k.n, 0)).toBe(344)
    expect(r.segments[0].share).toBeGreaterThan(r.segments[1].share)
    expect(r.profiles[0].v).toBeLessThan(0.3)
    expect(r.runs.reduce((a, [, n]) => a + n, 0)).toBe(344)
  })
  it('sugere o número em que AIC3 e CAIC concordam; se não, o do BIC', () => {
    const f = (k: number, aic3: number, caic: number, bic: number) => ({ k, aic3, caic, bic, aic4: 0, mdl5: 0, lnL: 0, parameters: 0, entropy: null })
    expect(choose([f(1, 9, 9, 9), f(2, 5, 5, 6), f(3, 7, 8, 1)])).toEqual({ chosen: 2, agree: true })
    expect(choose([f(1, 9, 2, 3), f(2, 5, 5, 2), f(3, 1, 8, 5)])).toEqual({ chosen: 2, agree: false })
  })
})

describe('PLS-POS', () => {
  it('mesma busca do seminrExtras, a partir da mesma divisão', () => {
    const s = posSetup(spec, g.small, 2)
    for (const w of g.pos) {
      const r = climb(s, 2, w.seed)!
      near(r.value, w.objective, 1e-5)
      expect(Array.from(r.member, (v) => v + 1)).toEqual(w.member)
    }
  })
  it('resumo: maior segmento primeiro e R² maior que o do modelo único', () => {
    const o = { samples: 2, seed: 123, segments: 2 }
    const r = pos.finish(spec, g.small, o, pos.chunk(spec, g.small, o, 1, 2))
    near(r.objective, Math.max(...g.pos.map((w) => w.objective)), 1e-5)
    expect(r.segments[0].n).toBeGreaterThanOrEqual(r.segments[1].n)
    expect(r.segments.reduce((a, k) => a + k.r2.reduce((p, q) => p + q, 0), 0)).toBeCloseTo(r.objective, 6)
    expect(r.objective / 2).toBeGreaterThan(r.whole.r2.reduce((p, q) => p + q, 0))
  })
  it('tempo com a amostra inteira', () => {
    const t = Date.now()
    const r = climb(posSetup(spec, g.data, 2), 2, 124)!
    expect(r.value).toBeGreaterThan(1.5)
    expect(Date.now() - t).toBeLessThan(20000)
  })
})
