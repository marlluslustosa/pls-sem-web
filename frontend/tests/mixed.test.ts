import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { nested } from '../src/analyses/nested.ts'
import { mixed } from '../src/core/mixed.ts'
import { multilevel } from '../src/stats/multilevel.ts'

const g = JSON.parse(readFileSync(new URL('./golden/_multinivel.json', import.meta.url), 'utf8'))
const codes = (v: number[]) => { const u = [...new Set(v)].sort((a, b) => a - b); return { at: Int32Array.from(v, (x) => u.indexOf(x)), count: u.length } }
const one = (n: number) => new Array(n).fill(1)
const near = (a: number, b: number, e: number, what: string) => expect(Math.abs(a - b) / Math.max(0.01, Math.abs(b)), `${what}: ${a} ${b}`).toBeLessThan(e)

describe('regressão multinível, contra lme4 e lmerTest', () => {
  const [d, s] = [g.dados, g.sono]
  const n = d.y.length
  it.each([
    ['vazio', [one(n)], d.y, [one(n)], d.turma], ['intercepto', [one(n), d.x, d.z, d.s], d.y, [one(n)], d.turma], ['inclinacao', [one(n), d.x, d.z, d.s], d.y, [one(n), d.x], d.turma],
    ['duas', [one(n), d.x, d.z, d.s], d.y, [one(n), d.x, d.z], d.turma], ['sono1', [one(180), s.Days], s.Reaction, [one(180), s.Days], s.Subject], ['liso', [one(n), d.x], d.liso, [one(n)], d.turma],
  ] as [string, number[][], number[], number[][], number[]][])('%s', (name, X, y, Z, group) => {
    const { at, count } = codes(group)
    const [r, e] = [mixed(X, y, Z, at, count)!, g[name]]
    const list = (v: unknown) => (Array.isArray(v) ? v : [v]) as number[]
    near(r.deviance, e.desvio, 1e-8, 'desvio'); near(r.sigma, e.sigma, 1e-5, 'sigma')
    near(mixed(X, y, Z, at, count, false)!.deviance, e.ml, 1e-7, 'ml')
    list(e.b).forEach((v, i) => { near(r.b[i], v, 1e-5, `b${i}`); near(r.se[i], list(e.ep)[i], 1e-5, `ep${i}`); near(r.df[i], list(e.gl)[i], 2e-3, `gl${i}`); near(r.p[i], list(e.p)[i], 2e-3, `p${i}`) })
    e.G.forEach((v: number[], i: number) => v.forEach((w, j) => near(r.G[i][j], w, 1e-3, `G${i}${j}`)))
    e.aleatorios.forEach((v: number[], i: number) => v.forEach((w, j) => near(r.effects[i][j], w, 2e-3, `u${i}${j}`)))
  })
})

it('regressão multinível e PLS em dois passos iguais ao R', () => {
  const d = g.dados
  const ask = (roles: Record<string, string[]>, split = 'no') => { const variables = Object.entries(roles).flatMap(([role, v]) => v.map((name) => ({ name, role }))); return multilevel.finish(null as never, variables.map((v) => d[v.name]), { roles, split, variables } as never) }
  const r = ask({ outcome: ['y'], group: ['turma'], predictors: ['z', 's'], slopes: ['x'] })
  near(r.cluster.icc, g.icc, 1e-5, 'icc'); near(r.cluster.p, g.p_grupo, 1e-5, 'p do grupo'); near(r.varying[0].p, g.p_inclinacao, 1e-4, 'p da inclinação')
  near(r.r2.fixed, g.inclinacao.r2[1], 1e-4, 'r2 fixo'); near(r.r2.all, g.inclinacao.r2[0], 1e-4, 'r2 total')
  const s = ask({ outcome: ['y'], group: ['turma'], predictors: ['x'], slopes: [] }, 'yes')
  expect(s.terms.map((t) => t.part)).toEqual([undefined, 'within', 'between'])
  s.terms.forEach((t, i) => { near(t.b, g.separado.b[i], 1e-5, `b${i}`); near(t.df, g.separado.gl[i], 2e-3, `gl${i}`) })
  const cols = Object.values(g.pls.dados) as number[][]
  const x = (a: number, n: number) => Array.from({ length: n }, (_, i) => `x${a + i}`)
  const spec = { indicators: x(1, 11), interactions: [], scheme: 'path', missing: 'casewise', maxIterations: 300, stopCriterion: 7, constructs: [{ id: 'c1', mode: 'A', items: x(1, 5) }, { id: 'c2', mode: 'A', items: x(6, 3) }, { id: 'c3', mode: 'A', items: x(9, 3) }], paths: [['c1', 'c2'], ['c1', 'c3'], ['c2', 'c3']] }
  const q = nested.finish(spec as never, cols, { column: 'escola', member: g.pls.escola })
  near(q.constructs[1].icc, g.pls.icc, 1e-4, 'icc de S')
  const e = [[g.pls.s, 1], [g.pls.l, 1], [g.pls.l, 2]] as const
  q.paths.forEach((p, i) => { const [m, k] = e[i]; near(p.b, m.b[k], 1e-4, `caminho ${i}`); near(p.se, m.ep[k], 1e-4, `ep ${i}`); near(p.p, m.p[k], 5e-3, `p ${i}`) })
})

it('setas ausentes iguais ao lmerTest e ao piecewiseSEM', () => {
  const s = JSON.parse(readFileSync(new URL('./golden/_setas.json', import.meta.url), 'utf8'))
  const x = (a: number, n: number) => Array.from({ length: n }, (_, i) => `x${a + i}`)
  const c = (id: string, items: string[]) => ({ id, mode: 'A', items })
  const spec = { indicators: x(1, 14), interactions: [], scheme: 'path', missing: 'casewise', maxIterations: 300, stopCriterion: 7, constructs: [c('c1', x(1, 5)), c('c2', x(6, 3)), c('c3', x(9, 3)), c('c4', x(12, 3))], paths: [['c1', 'c2'], ['c2', 'c3'], ['c3', 'c4']] }
  const m = nested.finish(spec as never, Object.values(s.dados) as number[][], { column: 'escola', member: s.escola }).missing!
  expect(m.claims.map((k) => `${k.from}${k.to}`)).toEqual(['c1c3', 'c1c4', 'c2c4'])
  m.claims.forEach((k, i) => { near(k.b, s.b[i], 1e-3, `b${i}`); expect(Math.abs(Math.log(k.p / s.p[i])), `p${i}`).toBeLessThan(5e-3) })
  near(m.stat!, s.C, 1e-4, 'C'); expect(m.df).toBe(6)
})
