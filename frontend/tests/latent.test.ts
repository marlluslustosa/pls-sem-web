import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { itemsModel, types, type Items, type Types } from '../src/stats/latent.ts'

const g = JSON.parse(readFileSync(new URL('./golden/_latente.json', import.meta.url), 'utf8'))
const near = (a: number, b: number, tol: number, what: string) => expect(Math.abs(a - b) / Math.max(1, Math.abs(b)), `${what}: ${a} e ${b}`).toBeLessThan(tol)
const cluster = (from: Record<string, number[]>, more: object, levels?: string[]): Types => {
  const names = Object.keys(from)
  const o = { roles: { items: names }, variables: names.map((name) => ({ name, role: 'items', ...(levels ? { levels } : {}) })), samples: 40, seed: 1, spread: 'same', classes: 'auto', ...more } as never
  const data = names.map((k) => from[k])
  return types.finish(null as never, data, o, types.chunk(null as never, data, o, 1, types.total(o)))
}
it('perfis iguais ao mclust', () => {
  for (const [spread, code] of [['same', 'EEI'], ['own', 'VVI']] as const) for (const k of [2, 3, 4]) {
    const r = cluster(g.perfil_dados, { spread, classes: String(k) })
    const ref = g.perfil[`${code}${k}`]
    near(r.fits.find((f) => f.k === k)!.logLik, ref.ll, 1e-6, `${code}${k}`)
    r.types.forEach((t, i) => { near(t.share, ref.pro[i], 1e-4, 'parte'); t.means!.forEach((m, j) => near(m, ref.medias[i][j], 1e-4, 'média')) })
  }
  expect(cluster(g.perfil_dados, {}).fits[0].logLik).toBeCloseTo(g.perfil.EEI1.ll, 6)
})
it('classes iguais ao poLCA', () => {
  const r = cluster(g.classe_dados, {}, ['não', 'sim'])
  for (const f of r.fits.slice(1, 4)) { const ref = g.classe[f.k - 2]; near(f.logLik, ref.ll, 1e-7, `${f.k} classes`); near(f.bic, ref.bic, 1e-6, 'bic'); near(f.aic, ref.aic, 1e-6, 'aic'); expect(f.parameters).toBe(ref.par) }
  expect(r.chosen).toBe(3)
  const ref = g.classe[1]
  r.types.forEach((t, i) => { near(t.share, ref.P[i], 1e-5, 'parte'); t.answers!.forEach((a, j) => a.forEach((p, c) => near(p, (Object.values(ref.prob)[j] as number[][])[i][c], 1e-4, 'resposta'))) })
})
const irt = (from: Record<string, number[]>, model: string): Items => { const names = Object.keys(from); return itemsModel.finish(null as never, names.map((k) => from[k]), { roles: { items: names }, variables: names.map((name) => ({ name, role: 'items' })), model } as never) }
it('TRI igual ao ltm', () => {
  const two = irt(g.lsat, 'own')
  near(two.logLik, g.dois.ll, 1e-7, 'll')
  two.items.forEach((x, j) => { near(x.a, g.dois.a[j], 1e-3, 'a'); near(x.b[0], g.dois.b[j], 1e-3, 'b'); near(x.se, g.dois.ep_a[j], 5e-3, 'ep a'); near(x.bSe[0], g.dois.ep_b[j], 5e-3, 'ep b') })
  const one = irt(g.lsat, 'same')
  near(one.logLik, g.um.ll, 1e-7, 'll igual'); near(one.items[0].a, g.um.a, 1e-4, 'a comum'); one.items.forEach((x, j) => near(x.b[0], g.um.b[j], 1e-3, 'b'))
  expect(irt(g.lsat, 'auto').same).toBe(true)
  const step = 8 / 60
  near(two.information.filter(([z]) => Math.abs(z) < 1.01).reduce((s, [z, v]) => s + v * step * (Math.abs(z) > 0.94 ? 0.5 : 1), 0), g.info, 0.1, 'informação')
  const many = irt(g.tri_dados, 'own')
  near(many.logLik, g.grm.ll, 1e-6, 'grm'); near(many.aic, g.grm.aic, 1e-6, 'aic')
  const flat = many.items
  flat.forEach((x, j) => { near(x.a, g.grm.coef[12 + j], 2e-3, 'a'); x.b.forEach((b, c) => near(b, g.grm.coef[c * 4 + j], 2e-3, 'b')) })
  near(irt(g.tri_dados, 'same').logLik, g.grm_igual.ll, 1e-6, 'grm igual')
  many.linked.map((l) => l.value).sort((a, b) => a - b).forEach((v, i) => near(v, [...g.margem.v].sort((a: number, b: number) => a - b)[i], 2e-3, 'par'))
})
