import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { calibrate, cover, primes, qca } from '../src/analyses/qca.ts'
import { innerModel } from '../src/analyses/scores.ts'
import type { EngineSpec } from '../src/contract/engine.ts'

interface Fit { terms: string | string[]; incl: Record<string, unknown>[]; all: { inclS: number; PRI: number; covS: number }[]; n: number }
interface Side { rows: { bits: number; n: number; incl: number; pri: number; out: number }[]; full: Fit; lean: Fit }
const g = JSON.parse(readFileSync(new URL('./golden/_qca.json', import.meta.url), 'utf8')) as { data: number[][]; fuzzy: number[][]; sparse: { cut: [number, number, number]; high: Side; low: Side | Record<string, never> }[]; high: Side; low: Side; necessity: number[][] }
const x = (a: number, n: number) => Array.from({ length: n }, (_, i) => `x${a + i}`)
const spec: EngineSpec = {
  indicators: x(1, 13), interactions: [], scheme: 'path', missing: 'mean', maxIterations: 300, stopCriterion: 7,
  constructs: [{ id: 'C1', mode: 'A', items: x(1, 3) }, { id: 'C2', mode: 'A', items: x(4, 3) }, { id: 'C3', mode: 'A', items: x(7, 1) }, { id: 'C4', mode: 'A', items: x(8, 3) }, { id: 'C5', mode: 'A', items: x(11, 3) }],
  paths: [['C1', 'C4'], ['C2', 'C4'], ['C3', 'C4'], ['C5', 'C4']],
}
const list = (v: string | string[]) => (Array.isArray(v) ? v : [v])
const near = (a: number, b: number, e = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(e)

describe('fsQCA como no pacote QCA', () => {
  const r = qca.finish(spec, g.data, { outcome: 'C4', consistency: 80, pri: 50, cases: 3 })
  it('calibração', () => {
    const { score } = innerModel(spec, g.data)
    for (const [j, id] of ['C1', 'C2', 'C3', 'C4', 'C5'].entries()) calibrate(score.get(id)!).member.forEach((v, i) => near(v, g.fuzzy[j][i], 1e-5))
  })
  it('tabela-verdade', () => {
    expect(r.rows).toHaveLength(g.high.rows.length)
    for (const w of g.high.rows) {
      const m = r.rows.find((v) => v.bits === w.bits)!
      expect([m.n, Number(m.out)]).toEqual([w.n, w.out])
      near(m.consistency, w.incl, 1e-5); near(m.pri, w.pri, 1e-5)
    }
  })
  it.each(['high', 'low'] as const)('soluções (%s)', (side) => {
    const [mine, want] = [r[side], g[side].full]
    const text = (t: (0 | 1 | null)[]) => t.map((v, j) => (v === null ? '' : `${v ? '' : '~'}${r.conditions[j]}`)).filter(Boolean).join('*')
    expect(mine.recipes.map((k) => text(k.terms)).sort()).toEqual([...list(want.terms)].sort())
    near(mine.consistency, want.all[0].inclS, 1e-5); near(mine.coverage, want.all[0].covS, 1e-5)
    list(want.terms).forEach((term, i) => {
      const m = mine.recipes.find((k) => text(k.terms) === term)!
      near(m.consistency, want.incl[i].inclS as number, 1e-5); near(m.pri, want.incl[i].PRI as number, 1e-5); near(m.coverage, want.incl[i].covS as number, 1e-5)
      if (typeof want.incl[i].covU === 'number') near(m.unique, want.incl[i].covU as number, 1e-5)
    })
  })
  // Com linhas sem casos, a solução enxuta difere da completa, e as condições centrais também.
  it.each(g.sparse.map((s) => [s.cut.join(' / '), s] as const))('condições centrais (%s)', (_, s) => {
    const m = qca.finish(spec, g.data, { outcome: 'C4', consistency: s.cut[0] * 100, pri: s.cut[1] * 100, cases: s.cut[2] })
    const parse = (term: string) => m.conditions.map((c) => { const v = term.split('*').find((x) => x.replace('~', '') === c); return v ? Number(!v.startsWith('~')) : null })
    let ties = 0
    for (const side of ['high', 'low'] as const) {
      const want = s[side]
      if (!want.full) { expect(m[side].recipes).toHaveLength(0); continue }
      const lean = list(want.lean.terms).map(parse)
      expect(m[side].recipes.map((r) => JSON.stringify(r.terms)).sort()).toEqual(list(want.full.terms).map((v) => JSON.stringify(parse(v))).sort())
      if (want.lean.n > 1) { ties++; continue }
      for (const r of m[side].recipes) {
        const around = lean.filter((l) => l.every((v, j) => v === null || v === r.terms[j]))
        expect(r.core).toEqual(r.terms.map((_, j) => around.some((l) => l[j] !== null)))
      }
    }
    expect(m.tied).toBe(ties > 0)
  })
  it('condições necessárias', () => r.necessity.forEach((v, i) => [...v.present, ...v.absent].forEach((k, j) => near(k, g.necessity[i][j], 1e-5))))
})

describe('minimização', () => {
  it('cobre todas as linhas e nenhuma proibida, com o menor número de termos', () => {
    let seed = 5
    const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
    for (let k = 2; k <= 4; k++) for (let round = 0; round < 40; round++) {
      const yes = Array.from({ length: 2 ** k }, (_, b) => b).filter(() => next() < 0.5)
      if (!yes.length) continue
      const list = primes(yes, k)
      const { chosen } = cover(list, yes, k)
      const on = new Set(chosen.flatMap((p) => Array.from({ length: 2 ** k }, (_, b) => b).filter((b) => (b & ~p.free) === p.value)))
      expect([...on].sort((a, b) => a - b)).toEqual(yes)
      // Força bruta: nenhum subconjunto menor cobre tudo.
      const smaller = Array.from({ length: 2 ** list.length }, (_, m) => list.filter((_, i) => m & (1 << i))).some((s) => s.length < chosen.length && yes.every((y) => s.some((p) => (y & ~p.free) === p.value)))
      expect(smaller).toBe(false)
    }
  })
  it('oito condições em tempo curto', () => {
    const yes = Array.from({ length: 256 }, (_, b) => b).filter((b) => (b * 37) % 7 < 2).slice(0, 40)
    const no = Array.from({ length: 256 }, (_, b) => b).filter((b) => (b * 37) % 7 === 3)
    const t = performance.now()
    cover(primes(yes, 8), yes, 8)
    cover(primes(Array.from({ length: 256 }, (_, b) => b).filter((b) => !no.includes(b)), 8), yes, 8)
    expect(performance.now() - t).toBeLessThan(4000)
  })
})
