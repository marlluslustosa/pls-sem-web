import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { pos } from '../src/analyses/pos.ts'
import { ward } from '../src/analyses/rebus.ts'
import { tree } from '../src/analyses/tree.ts'
import type { EngineData, EngineSpec } from '../src/contract/engine.ts'

const x = (a: number, n: number) => Array.from({ length: n }, (_, i) => `x${a + i}`)
const spec: EngineSpec = {
  indicators: x(1, 10), interactions: [], scheme: 'path', missing: 'mean', maxIterations: 300, stopCriterion: 7,
  constructs: [{ id: 'c1', mode: 'A', items: x(1, 3) }, { id: 'c2', mode: 'A', items: x(4, 3) }, { id: 'c3', mode: 'A', items: x(7, 1) }, { id: 'c4', mode: 'A', items: x(8, 3) }],
  paths: [['c1', 'c3'], ['c2', 'c3'], ['c1', 'c4'], ['c2', 'c4'], ['c3', 'c4']],
}
interface Golden {
  data: EngineData; type: number[]; provider: number[]; letter: string[]
  candidates: { column: string; f: number; p: number; n: number[]; sides: string[] }[]
  arrows: { node1: number[] }
  rebus: { k: number; member: number[]; path: number[][] }[]
}
const g: Golden = JSON.parse(readFileSync(new URL('./golden/_arvore.json', import.meta.url), 'utf8'))
const near = (a: number, b: number, e = 1e-4) => expect(Math.abs(a - b)).toBeLessThan(e)
const column = (name: string, v: (string | number)[], names: string[]) => ({ column: name, names, member: v.map((q) => names.indexOf(String(q)) + 1) })
const columns = [column('tipo', g.type, ['1', '2']), column('operadora', g.provider, ['1', '2', '3', '4']), column('letra', g.letter, ['a', 'b', 'c'])]

describe('árvore de grupos', () => {
  const r = tree.finish(spec, g.data, { depth: 1, least: 31, columns })
  it('melhor divisão de cada coluna como no genpathmox', () => {
    r.candidates.forEach((c, i) => {
      const e = g.candidates[i]
      expect(c.column).toBe(e.column)
      expect([...c.n].sort()).toEqual([...e.n].sort())
      expect(c.sides.map((s) => s.join('/')).sort()).toEqual([...e.sides].sort())
      near(c.f, e.f, 2e-4); near(c.p, e.p, 2e-4)
    })
  })
  it('divide pela operadora e diz qual seta mais muda', () => {
    expect(r.splits).toHaveLength(1)
    expect(r.segments.map((s) => s.n)).toEqual([130, 214])
    expect(r.splits[0].adjusted).toBeCloseTo(r.splits[0].p * r.splits[0].tested, 10)
    expect(r.splits[0].arrow.index).toBe(1)
    near(r.splits[0].arrow.f, g.arrows.node1[1], 2e-4)
    const want = [[0.1793, 0.5764, 0.1939, 0.1946, 0.4795], [0.1985, 0.311, -0.0641, 0.4245, 0.5049]]
    want.forEach((w, s) => w.forEach((v, i) => near(r.segments[s].paths[i], v)))
  })
  it('sem diferença de verdade, não divide', () => {
    const only = tree.finish(spec, g.data, { depth: 2, least: 31, columns: [columns[0]] })
    expect(only.splits).toHaveLength(0)
    expect(only.segments).toHaveLength(1)
  })
})

it('Ward separa dois blocos', () => {
  expect(Array.from(ward([0, 0.1, 5, 5.2, 0.05].map((v) => Float64Array.of(v)), 2))).toEqual([0, 0, 1, 1, 0])
})
it.each(g.rebus.map((r) => [r.k, r] as const))('REBUS com %i segmentos como no plspm', (k, e) => {
  const o = { samples: 1, seed: 1, segments: k, method: 'rebus' as const }
  const r = pos.finish(spec, g.data, o, pos.chunk(spec, g.data, o, 1, 1))
  const member = r.runs.flatMap(([a, n]) => Array<number>(n).fill(a))
  // Os rótulos mudam de ordem; as pessoas de cada segmento, não.
  const pairs = new Set(member.map((m, i) => `${m}-${e.member[i]}`))
  expect(pairs.size).toBe(k)
  const label = new Map([...pairs].map((q) => q.split('-').map(Number) as [number, number]))
  const order = [0, 2, 1, 3, 4]
  r.segments.forEach((s, i) => e.path.forEach((row, j) => near(s.paths[order[j]], row[label.get(i)! - 1], 2e-3)))
})
