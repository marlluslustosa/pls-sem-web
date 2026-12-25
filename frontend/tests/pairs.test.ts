import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { absent } from '../src/analyses/nested.ts'
import { compare } from '../src/stats/compare.ts'
import { dyads, surface } from '../src/stats/pairs.ts'

const g = JSON.parse(readFileSync(new URL('./golden/_pares.json', import.meta.url), 'utf8'))
const near = (a: number, b: number, tol: number, what: string) => expect(Math.abs(a - b) / Math.max(1, Math.abs(b)), `${what}: ${a} e ${b}`).toBeLessThan(tol)
const ask = (from: Record<string, number[]>, roles: [string, string][], more = {}) => [null as never, roles.map(([, name]) => from[name]), { roles: {}, variables: roles.map(([role, name]) => ({ role, name })), ...more } as never] as const
it('acordo igual a lm e ao pacote RSA', () => {
  const r = surface.finish(...ask(g.dados, [['outcome', 'w'], ['first', 'x'], ['second', 'y'], ['covariates', 'k']]))
  r.terms.forEach((x, i) => { near(x.b, g.rsa.b[i], 1e-8, 'b'); near(x.se, g.rsa.ep[i], 1e-8, 'ep') })
  r.shape.forEach((x, i) => { near(x.b, g.rsa.a[i], 1e-6, 'a'); near(x.se, g.rsa.ep_a[i], 1e-6, 'ep a') })
  near(r.gain.stat, g.rsa.F, 1e-7, 'F'); near(r.full, g.rsa.r2[1], 1e-8, 'r2'); expect(r.verdict).toBe('match')
})
it('duplas iguais ao lavaan', () => {
  const roles: [string, string][] = [['outcomeA', 'y1'], ['outcomeB', 'y2'], ['predictorA', 'x1'], ['predictorB', 'x2']]
  const r = dyads.finish(...ask(g.dupla_dados, roles, { roles2: 'distinct' }))
  r.effects.forEach((x, i) => { near(x.b, g.dupla.b[i], 1e-5, 'b'); near(x.se, g.dupla.ep[i], 1e-5, 'ep'); near(x.standard, g.dupla.std[i], 1e-5, 'padronizado') })
  near(r.equality.chi2, g.dupla.wald, 1e-4, 'wald'); near(r.r2[0], g.dupla.r2[0], 1e-5, 'r2')
  const s = dyads.finish(...ask(g.dupla_dados, roles, { roles2: 'same' }))
  s.effects.forEach((x, i) => { near(x.b, g.igual.b[i], 1e-5, 'b igual'); near(x.se, g.igual.ep[i], 1e-5, 'ep igual') })
  near(s.equality.chi2, g.igual.qui, 1e-4, 'qui'); expect(s.equality.df).toBe(g.igual.gl)
})
it('ordem esperada igual ao restriktor', () => {
  for (const order of ['up', 'down'] as const) {
    const o = compare.finish(...ask(g.ordem_dados, [['outcomes', 'o'], ['group', 'g']], { order })).outcomes[0].ordered!
    for (const k of ['a', 'b'] as const) { near(o[k].stat, g.ordem[order][k].stat, 1e-6, `${order} ${k}`); near(o[k].p, g.ordem[order][k].p, 4e-3, `${order} ${k} p`) }
  }
})
it('setas ausentes levam os antecedentes dos dois', () => {
  expect(absent(['a', 'b', 'c', 'd'], [['a', 'b'], ['b', 'c'], ['c', 'd']])).toEqual([{ from: 'a', to: 'c', given: ['b'] }, { from: 'a', to: 'd', given: ['c'] }, { from: 'b', to: 'd', given: ['c', 'a'] }])
  expect(absent(['a', 'b'], [['a', 'b'], ['b', 'a']])).toEqual([])
})
