import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { causal, did, type Effect } from '../src/stats/causal.ts'

const g = JSON.parse(readFileSync(new URL('./golden/_causal.json', import.meta.url), 'utf8'))
const near = (a: number, b: number, tol: number, what: string) => expect(Math.abs(a - b) / Math.max(1, Math.abs(b)), `${what}: ${a} e ${b}`).toBeLessThan(tol)
const same = (e: Effect, r: { b: number; ep: number; p: number; gl: number }, what: string) => { near(e.b, r.b, 1e-6, what); near(e.se, r.ep, 1e-6, `ep ${what}`); expect(e.df).toBe(r.gl); near(e.p, r.p, 1e-6, `p ${what}`) }
const ask = (roles: Record<string, string[]>, from: Record<string, (number | string)[]>) => {
  const variables = Object.entries(roles).flatMap(([role, v]) => v.map((name) => ({ name, role, ...(typeof from[name][0] === 'string' ? { levels: [...new Set(from[name])].sort() } : {}) })))
  return [variables.map((v) => from[v.name].map((x) => ('levels' in v ? (v.levels as string[]).indexOf(x as string) : x))), { roles, variables, target: 'last' }] as never as [(number | null)[][], never]
}
it('pessoas parecidas: pares, equilíbrio e sensibilidade iguais ao R', () => {
  const r = causal.finish(null as never, ...ask({ outcome: ['re78'], treatment: ['treat'], covariates: ['age', 'educ', 'race', 'married', 'nodegree', 're74', 're75'] }, g.dados))
  expect(r.pairs).toBe(g.pares)
  for (const b of r.balance) { const k = b.level ? `race${b.level}` : b.name; near(b.gapBefore, g.antes[k], 1e-6, k) }
  // O MatchIt divide pelo desvio de quem participou em todos os dados, como aqui.
  for (const b of r.balance) { const k = b.level ? `race${b.level}` : b.name; near(b.gapAfter, g.depois[k], 1e-6, `${k} depois`) }
  same(r.raw, g.bruto, 'bruto'); same(r.adjusted, g.ajustado, 'ajustado'); same(r.matched, g.pareado, 'pareado')
  near(r.hidden.value, g.rv, 1e-6, 'rv'); near(r.hidden.significant, g.rva, 1e-6, 'rva')
  for (const m of r.hidden.benchmarks) { const i = g.marcas.bound_label.indexOf(`1x ${m.name}`); if (i >= 0) { near(m.treatment, g.marcas['r2dz.x'][i], 1e-6, m.name); near(m.outcome, g.marcas['r2yz.dx'][i], 1e-6, m.name); near(m.left, g.marcas.adjusted_estimate[i], 1e-6, m.name) } }
})
it('diferenças em diferenças iguais ao fixest e ao sandwich', () => {
  const r = did.finish(null as never, ...ask({ before: ['m1', 'm2'], after: ['m3', 'm4'], treatment: ['grupo'], covariates: [] }, g.dd_dados))
  same(r.effect, g.dd, 'efeito'); near(r.effect.b, g.dd_b, 1e-6, 'fixest'); expect(r.path[1].b).toBe(0)
  ;[0, 2, 3].forEach((k, i) => near(r.path[k].b, g.dd_passos[i], 1e-6, `momento ${k}`))
  near(r.parallel!.stat, g.dd_w, 1e-6, 'tendência')
  same(did.finish(null as never, ...ask({ before: ['m1', 'm2'], after: ['m3', 'm4'], treatment: ['grupo'], covariates: ['idade'] }, g.dd_dados)).effect, g.dd_x, 'com idade')
})
