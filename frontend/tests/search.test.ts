import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { models } from '../src/analyses/models.ts'
import { modelsSection } from '../src/analyses/models.report.ts'
import { translator } from '../src/i18n.ts'
import { neighbours, reversible, search } from '../src/analyses/search.ts'
import type { EngineSpec } from '../src/contract/engine.ts'
import { maximize } from '../src/core/covariance.ts'
import { drawSem, moments } from '../src/core/sem.ts'
import { penalized, sparse } from '../src/core/sparse.ts'

const read = (n: string) => JSON.parse(readFileSync(new URL(`./golden/${n}.json`, import.meta.url), 'utf8'))
const x = (a: number, n: number) => Array.from({ length: n }, (_, i) => `x${a + i}`)
const base = { interactions: [], scheme: 'path', missing: 'mean', maxIterations: 300, stopCriterion: 7 } as const
const A = (id: string, items: string[]) => ({ id, mode: 'A' as const, items })
it('uma seta a menos dá o BIC do seminr e a busca não cria volta', () => {
  const g = read('_modelos')
  const spec: EngineSpec = { ...base, interactions: [], indicators: x(1, 10), constructs: [A('c1', x(1, 3)), A('c2', x(4, 3)), A('c3', x(7, 1)), A('c4', x(8, 3))], paths: [['c1', 'c3'], ['c2', 'c3'], ['c1', 'c4'], ['c2', 'c4'], ['c3', 'c4']] }
  expect(neighbours(spec).map((n) => `${n.kind} ${n.path.join('>')}`)).toEqual(['drop c1>c3', 'drop c2>c3', 'drop c1>c4', 'drop c2>c4', 'drop c3>c4'])
  const less = { ...spec, paths: [['c1', 'c3'], ['c2', 'c3'], ['c3', 'c4']] as EngineSpec['paths'] }
  const [a, b] = [search(spec, g.data), search(less, g.data)]
  expect(a.tried).toBe(5)
  expect(b.changes.every((c) => c.kind === 'add' && c.to === 'c4')).toBe(true)
  const one = search({ ...spec, paths: spec.paths.filter(([p, q]) => p !== 'c2' || q !== 'c4') }, g.data).changes.find((c) => c.from === 'c2' && c.to === 'c4')
  expect(one?.kind).toBe('add')
  // O mesmo número que a comparação entre dois modelos, já conferida com o seminr.
  const o = { samples: 1, seed: 1, name: 'a', rivals: [{ id: 'm', name: 'b', design: '', shared: { c4: 'c4' }, spec, data: g.data }] }
  const without = { ...spec, paths: spec.paths.filter(([p, q]) => p !== 'c2' || q !== 'c4') }
  const [p, q] = models.finish(without, g.data, o, models.chunk(without, g.data, o, 1, 1)).outcomes[0].models
  expect(one!.gain).toBeCloseTo(q.bic! - p.bic!, 8)
  // Sem rival, a análise ainda responde.
  const alone = models.finish(spec, g.data, { ...o, rivals: [] }, models.chunk(spec, g.data, { ...o, rivals: [] }, 1, 1))
  const text = JSON.stringify(modelsSection(alone, translator('pt'), (id) => id))
  expect(text).toContain('Alguma seta a mais'); expect(text).not.toMatch(/NaN|undefined|Infinity/)
})
it('setas invertíveis', () => {
  // Cadeia: a primeira seta pode virar; a segunda, não, porque criaria outro desenho.
  expect(reversible(['a', 'b', 'c'], [['a', 'b'], ['b', 'c']])).toEqual([['a', 'b']])
  expect(reversible(['a', 'b', 'c'], [['a', 'b'], ['a', 'c'], ['b', 'c']])).toEqual([['a', 'b'], ['b', 'c']])
  // Duas origens: só vira se o destino recebe todas elas.
  expect(reversible(['a', 'b', 'c'], [['a', 'c'], ['b', 'c']])).toEqual([['a', 'c'], ['b', 'c']])
  expect(reversible(['a', 'b', 'c', 'd'], [['a', 'c'], ['b', 'c'], ['a', 'd']])).toEqual([['a', 'c'], ['b', 'c']])
})
it('lasso adaptativo igual à minimização direta sobre o lavaan', () => {
  const [g, w] = [read('_cbsem'), read('_enxuto')]
  const spec: EngineSpec = { ...base, interactions: [], indicators: x(1, 13), constructs: [A('c1', x(1, 3)), A('c2', x(4, 3)), A('c3', x(7, 1)), A('c4', x(8, 3)), A('c5', x(11, 3))], paths: [['c1', 'c3'], ['c2', 'c3'], ['c5', 'c3'], ['c1', 'c4'], ['c2', 'c4'], ['c3', 'c4']] }
  const { group } = moments(g.data.map((c: number[]) => Float64Array.from(c)), g.data[0].map((_: number, i: number) => i))
  const d = drawSem(spec, group.S)
  const f = maximize(d.structure, [group], d.start)!
  const at = spec.paths.map(([a, b]) => d.structure.cells.find((c) => c.kind === 'beta' && c.r === d.factors.indexOf(b) && c.c === d.factors.indexOf(a))!.par)
  const weight = new Float64Array(d.structure.free)
  at.forEach((p, i) => { expect(Math.abs(f.x[p] - w.ml[i])).toBeLessThan(1e-4); weight[p] = 1 / Math.abs(f.x[p]) })
  w.lambda.forEach((l: number, k: number) => { const r = penalized(d.structure, [group], f.x, weight, l)!; at.forEach((p, i) => expect(Math.abs(r[p] - w.b[k][i]), `${l} ${i}: ${r[p]} e ${w.b[k][i]}`).toBeLessThan(2e-4)) })
  const s = sparse(spec, g.data)!
  expect(s.paths.filter((p) => p.kept).map((p) => `${p.from}>${p.to}`)).toEqual(['c2>c3', 'c2>c4', 'c3>c4'])
  expect(Math.abs(s.bic.full - w.bic[0])).toBeLessThan(0.01); expect(Math.abs(s.bic.best - w.bic[2])).toBeLessThan(0.01)
})
