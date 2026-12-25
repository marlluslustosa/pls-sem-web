import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { growth, panel, stability, timesOf, type TimeFit } from '../src/stats/longitudinal.ts'

const g = JSON.parse(readFileSync(new URL('./golden/_longitudinal.json', import.meta.url), 'utf8'))
interface R { nome: string[]; b: number[]; ep: number[]; p: number[]; [k: string]: unknown }
const near = (a: number, b: number, tol: number, what: string) => expect(Math.abs(a - b) / Math.max(1, Math.abs(b)), `${what}: ${a} e ${b}`).toBeLessThan(tol)
const fit = (f: TimeFit, r: Record<string, number>, what: string) => {
  expect(f.df).toBe(r.df)
  near(f.scaling, r['chisq.scaling.factor'], 1e-5, `${what} correção`); near(f.chi2, r['chisq.scaled'], 1e-4, `${what} qui-quadrado`)
  near(f.p, r['pvalue.scaled'], 1e-5, `${what} p`); near(f.cfi, r['cfi.robust'], 1e-5, `${what} cfi`); near(f.rmsea, r['rmsea.robust'], 1e-4, `${what} rmsea`)
}
const is = (e: { b: number; se: number; p: number }, r: R, name: string) => { const i = r.nome.indexOf(name); expect(i, name).toBeGreaterThan(-1); near(e.b, r.b[i], 1e-5, name); near(e.se, r.ep[i], 1e-5, `ep ${name}`); near(e.p, r.p[i], 1e-4, `p ${name}`) }
const ask = (roles: Record<string, string[]>, data: Record<string, number[]>, more = {}) => { const variables = Object.entries(roles).flatMap(([role, v]) => v.map((name) => ({ name, role }))); return [variables.map((v) => data[v.name]), { roles, variables, ...more }] as never as [(number | null)[][], never] }

it('curva de crescimento igual ao lavaan', () => {
  const waves = ['t1', 't2', 't3', 't4']
  const line = growth.finish(null as never, ...ask({ waves }, g.cresce_dados, { shape: 'line' }))
  fit(line.fit, g.reta, 'reta')
  for (const [i, k] of ['i', 's'].entries()) { is(line.parts[i].mean, g.reta, `${k}~1`); is(line.parts[i].variance, g.reta, `${k}~~${k}`) }
  is(line.link, g.reta, 'i~~s')
  const curve = growth.finish(null as never, ...ask({ waves }, g.cresce_dados, { shape: 'curve' }))
  fit(curve.fit, g.curva, 'curva'); is(curve.parts[2].mean, g.curva, 'q~1')
  near(curve.bend!.chi2, g.dobra['Chisq diff'], 1e-4, 'dobra'); near(curve.bend!.p, g.dobra['Pr(>Chisq)'], 1e-5, 'p da dobra')
  expect(growth.finish(null as never, ...ask({ waves }, g.cresce_dados, { shape: 'auto' })).shape).toBe('line')
  const x = growth.finish(null as never, ...ask({ waves, covariates: ['x1', 'x2'] }, g.cresce_dados, { shape: 'line' }))
  fit(x.fit, g.reta_x, 'reta com x')
  x.covariates.forEach((c) => c.effects.forEach((e, k) => is(e, g.reta_x, `${'is'[k]}~${c.name}`)))
  expect(timesOf(['nota_1', 'nota_3', 'nota_6'])).toEqual([0, 2, 5]); expect(timesOf(['a', 'b'])).toBeNull()
})
it('painel cruzado igual ao lavaan', () => {
  for (const T of [2, 3, 4]) {
    const r = panel.finish(null as never, ...ask({ x: Array.from({ length: T }, (_, i) => `x${i + 1}`), y: Array.from({ length: T }, (_, i) => `y${i + 1}`) }, g.painel_dados))
    for (const [k, m] of [['ri', r.within], ['cl', r.classic]] as const) if (m) {
      const w = k === 'ri' ? 'w' : ''
      const ref = g[`${k}${T}${m.same ? 'i' : ''}`]
      if (T > 2) { fit(m.fit, ref, `${k}${T}`); near(m.equality!.chi2, g[`${k}${T}d`]['Chisq diff'], 1e-3, 'igualdade') } else expect(m.fit.df).toBe(0)
      m.effects.forEach((e) => is(e, ref, `${w}${e.to}${e.wave + 1}~${w}${e.from}${e.wave}`))
    }
  }
})
it('mesma medida no tempo igual ao lavaan', () => {
  const r = stability.finish(null as never, ...ask({ first: ['y1', 'y2', 'y3', 'y4'], second: ['y5', 'y6', 'y7', 'y8'] }, g.tempo_dados))
  r.steps.forEach((s, i) => { const l = g.tempo[i]; expect(s.df).toBe(l.df); near(s.chi2, l.chisq, 1e-5, `qui ${i}`); near(s.scaling, l['chisq.scaling.factor'], 1e-5, `corr ${i}`); near(s.cfi, l['cfi.robust'], 1e-5, `cfi ${i}`); if (i) near(s.change!.chi2, g.tempo_d[i - 1]['Chisq diff'], 1e-3, `dif ${i}`) })
  near(r.means[0].b, g.tempo_lv.alpha[1] / Math.sqrt(g.tempo_lv.psi[0][0]), 1e-4, 'média'); near(r.correlations[0], g.tempo_lv.psi[0][1] / Math.sqrt(g.tempo_lv.psi[0][0] * g.tempo_lv.psi[1][1]), 1e-4, 'correlação')
})
