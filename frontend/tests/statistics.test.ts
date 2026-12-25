import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { compare, repeated } from '../src/stats/compare.ts'
import { agreement, crosstab, fisher, relate } from '../src/stats/relate.ts'

const g = JSON.parse(readFileSync(new URL('./golden/_estatistica.json', import.meta.url), 'utf8'))
type O = { variables: { name: string; role: string; levels?: string[] }[] }
/** Monta o pedido a partir dos papéis, como `gather`. */
function ask<R>(f: { finish(s: never, d: never, o: never, r: never): R }, roles: Record<string, string[]>, more: object = {}, levels: string[] = [], extra: Record<string, unknown> = {}): R {
  const variables = Object.entries(roles).flatMap(([role, names]) => names.map((name) => ({ name, role, ...(levels.includes(name) ? { levels: ['0', '1', '2', '3', '4', '5', '6', '7'] } : {}) })))
  return f.finish(null as never, variables.map((v) => extra[v.name] ?? g.data[v.name]) as never, { roles, ...more, variables } as O as never, null as never)
}
const near = (a: number | undefined, b: number, e = 1e-7, what = '') => { const d = Math.abs(a! - b) / Math.max(1e-12, Math.abs(b), e === 1e-7 ? 1e-3 : 0); expect(d, `${what} ${a} ${b}`).toBeLessThan(e) }
const all = (a: (number | undefined)[], b: number[], e?: number) => { expect(a).toHaveLength(b.length); a.forEach((v, i) => near(v, b[i], e, `[${i}]`)) }

describe('comparar médias', () => {
  it('dois grupos: Welch, Mann-Whitney, Levene e fator de Bayes', () => {
    const r = ask(compare, { outcomes: ['cusa'], group: ['servicetype'] }).outcomes[0]
    const m = r.main!
    all([-m.stat, m.df2, m.p, -r.pairs[0].high, -r.pairs[0].low].map((v, i) => (i === 0 ? -v : v)), g.two.t)
    all([r.ranks!.stat, r.ranks!.p], g.two.w); near(m.bayes, g.two.bf, 1e-6); all([r.spread.stat, r.spread.p], g.two.levene)
  })
  it('vários grupos: Welch, F, Kruskal-Wallis e pares', () => {
    const r = ask(compare, { outcomes: ['cusa'], group: ['serviceprovider'] }).outcomes[0]
    all([r.main!.stat, r.main!.df1, r.main!.df2, r.main!.p], g.many.welch); all([r.classic!.stat, r.classic!.p], g.many.f); near(r.classic!.effect, g.many.eta)
    all([r.ranks!.stat, r.ranks!.p], g.many.kw); near(r.main!.bayes, g.many.bf, 1e-5); all([r.spread.stat, r.spread.p], g.many.levene)
    all(r.pairs.map((p) => p.p).sort(), [...g.many.pares].sort())
  })
  it('dois fatores, controles e vários resultados de uma vez', () => {
    const r = ask(compare, { outcomes: ['cusa'], group: ['serviceprovider'], second: ['servicetype'], covariates: ['comp_1'] }).outcomes[0]
    all(r.terms!.map((x) => x.stat), g.ancova.f); all(r.terms!.map((x) => x.p), g.ancova.p); near(r.r2, g.ancova.r2)
    all(ask(compare, { outcomes: ['cusa'], group: ['serviceprovider'], covariates: ['comp_1'] }).outcomes[0].groups.map((x) => x.adjusted), g.adj)
    const m = ask(compare, { outcomes: ['cusa', 'cusl_1', 'like_1'], group: ['serviceprovider'] }).manova!
    all([m.stat, m.f, m.df1, m.df2, m.p], g.manova)
  })
  it('as mesmas pessoas, com e sem grupos', () => {
    const measures = ['comp_1', 'comp_2', 'comp_3']
    const r = ask(repeated, { measures, group: ['servicetype'] })
    const [time, inter, between] = r.tests
    all([between.stat, between.p, time.stat, time.p, inter.stat, inter.p], g.repeated.uni.flat())
    all([r.epsilon, time.corrected, r.epsilon, inter.corrected], g.repeated.gg.flat())
    const s = ask(repeated, { measures: measures })
    all([s.tests[0].stat, s.tests[0].p], g.single.f); all([s.epsilon, s.tests[0].corrected], g.single.gg); all([s.ranks.stat, s.ranks.p], g.single.friedman)
    const two = g.data.comp_1.map((v: number | null, i: number) => (g.data.comp_1[i] === null || g.data.comp_2[i] === null || g.data.comp_3[i] === null || g.data.servicetype[i] === null ? null : v))
    const p = ask(repeated, { measures: ['a', 'comp_2'] }, {}, [], { a: two })
    all([p.pairs[0].stat, p.pairs[0].df, p.pairs[0].p, p.pairs[0].low, p.pairs[0].high], g.paired.t); all([p.ranks.stat, p.ranks.p], g.paired.w); near(p.bayes, g.paired.bf, 1e-5)
  })
})
describe('correlação, tabelas cruzadas e concordância', () => {
  it('Pearson, Spearman, Kendall, parcial e fator de Bayes', () => {
    const f = (method: string, controls: string[] = []) => ask(relate, { columns: ['cusa', 'comp_1'], controls }, { method }).links[0]
    const p = f('pearson')
    all([p.r, p.p, p.low, p.high], g.cor.pearson); near(p.bayes, g.cor.bf, 1e-4)
    all([f('spearman').r, f('spearman').p], g.cor.spearman); all([f('kendall').r, f('kendall').p], g.cor.kendall)
    const c = ['like_1', 'cusl_1']
    all([f('pearson', c).r, f('pearson', c).p], g.cor.partial); all([f('spearman', c).r, f('spearman', c).p], g.cor.partialS)
  })
  it('qui-quadrado, resíduos, V, Fisher e a versão por sorteio', () => {
    const r = ask(crosstab, { row: ['serviceprovider'], column: ['servicetype'] }, { seed: 1 })
    all([r.stat, r.p], g.cross.chi); all(r.residuals.flat(), g.cross.res.flat()); near(r.v, g.cross.v); near(fisher(g.cross.t2), g.cross.fisher)
    const big = ask(crosstab, { row: ['cusa'], column: ['serviceprovider'] }, { seed: 1 })
    expect(Math.abs(big.exact!.p - g.cross.sim)).toBeLessThan(0.02)
  })
  it('ICC, kappa simples, com pesos e de Fleiss', () => {
    const three = { raters: ['comp_1', 'comp_2', 'comp_3'] }
    const i = ask(agreement, three, { scale: 'number' }).icc!
    all(i.map((x) => x.value), g.icc.value); all(i.map((x) => x.low), g.icc.low); all(i.map((x) => x.high), g.icc.high); all(i.map((x) => x.f), g.icc.f)
    const two = { raters: ['comp_1', 'comp_2'] }
    for (const [scale, ref] of [['category', g.kappa.plain], ['order', g.kappa.weighted]]) { const k = ask(agreement, two, { scale }).kappa!; all([k.low, k.value, k.high], ref, 1e-4) }
    near(ask(agreement, three, { scale: 'category' }).kappa!.value, g.kappa.fleiss[0])
  })
})
