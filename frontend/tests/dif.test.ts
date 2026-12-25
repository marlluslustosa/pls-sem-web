import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { invariance } from '../src/analyses/invariance.ts'
import { align, dif, type Dif } from '../src/stats/dif.ts'

const g = JSON.parse(readFileSync(new URL('./golden/_itens.json', import.meta.url), 'utf8'))
const near = (a: number, b: number, tol: number, what: string) => expect(Math.abs(a - b) / Math.max(1, Math.abs(b)), `${what}: ${a} e ${b}`).toBeLessThan(tol)
const names = Object.keys(g.x)
const run = (keep: (k: number) => boolean, change = (v: number) => v): Dif => {
  const rows = (g.g as number[]).flatMap((k, i) => (keep(k) ? [i] : []))
  const levels = ['1', '2', '3', '4'].filter((l) => keep(Number(l)))
  const data = [...names.map((k) => rows.map((i) => change(g.x[k][i]))), rows.map((i) => levels.indexOf(String(g.g[i])))]
  return dif.finish(null as never, data, { roles: {}, variables: [...names.map((name) => ({ name, role: 'items' })), { name: 'grupo', role: 'group', levels }] } as never)
}
it('perguntas que mudam iguais a glm e polr', () => {
  for (const [r, ref] of [[run(() => true), g.ordem], [run(() => true, (v) => (v > 3 ? 1 : 0)), g.sim], [run((k) => k < 3), g.dois]] as const) {
    r.items.forEach((x, j) => { near(x.stat, ref.r[j][3], 1e-5, `${j} qui`); near(x.effect, ref.r[j][4], 1e-6, 'r2'); near(x.uniform, ref.r[j][1], 1e-6, 'u'); near(x.nonuniform, ref.r[j][2], 1e-6, 'nu'); near(x.holm, ref.holm[j], 1e-6, 'holm') })
    expect(r.items.flatMap((x, j) => (x.flagged ? [j + 1] : []))).toEqual([ref.fora].flat())
  }
})
it('alinhamento igual ao sirt', () => {
  const a = align(g.alinha.carga, g.alinha.inter, [150, 170, 140, 160])!
  a.mean.forEach((v, i) => near(v, g.alinha.media[i], 2e-4, 'média')); a.sd.forEach((v, i) => near(v, g.alinha.dp[i], 2e-4, 'dp'))
  const all = run(() => true).aligned!
  all.mean.forEach((v, i) => near(v, g.alinha.media[i], 1e-3, 'média pelos dados'))
  expect(run((k) => k < 3).aligned).toBeUndefined()
})
it('dMACS igual à integração sobre o lavaan', () => {
  const items = Object.keys(g.hs).slice(1)
  const spec = { indicators: items, constructs: [{ id: 'v', items: items.slice(0, 3), mode: 'A' }, { id: 't', items: items.slice(3), mode: 'A' }], paths: [['v', 't']], interactions: [], scheme: 'path', missing: 'casewise', maxIterations: 300, stopCriterion: 7 }
  const member = g.hs.school.map((s: string) => g.escolas.indexOf(s) + 1)
  const r = invariance.finish(spec as never, items.map((k) => g.hs[k]), { column: 'school', a: 'a', b: 'b', member } as never)
  r.shifts!.forEach((s, i) => near(s.value, g.dmacs[i], 1e-4, s.item))
})
