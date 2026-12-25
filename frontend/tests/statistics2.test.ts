import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { powerOf, sampleFor } from '../src/core/power.ts'
import { bayesR2 } from '../src/stats/bayes.ts'
import { roc, survival } from '../src/stats/clinic.ts'
import { canonical, discriminant } from '../src/stats/discriminant.ts'
import { correlations, factor, reliability } from '../src/stats/factor.ts'
import { dominance } from '../src/stats/importance.ts'
import { meta as synthesis } from '../src/stats/meta.ts'
import { autocorrelation, holtWinters, series } from '../src/stats/series.ts'

const g = JSON.parse(readFileSync(new URL('./golden/_estatistica2.json', import.meta.url), 'utf8'))
type Col = (number | null)[]
type F<R> = { total(o: never): number; chunk(s: never, d: never, o: never, a: number, b: number): Float64Array; finish(s: never, d: never, o: never, r: never): R }
function ask<R>(f: F<R>, roles: Record<string, string[]>, data: Record<string, Col>, more: object = {}, levels: Record<string, string[]> = {}): R {
  const variables = Object.entries(roles).flatMap(([role, names]) => names.map((name) => ({ name, role, ...(levels[name] ? { levels: levels[name] } : {}) })))
  const [d, o] = [variables.map((v) => data[v.name]) as never, { roles, ...more, variables } as never]
  return f.finish(null as never, d, o, f.chunk(null as never, d, o, 1, f.total(o)) as never)
}
const near = (a: number | undefined | null, b: number, e = 1e-6, what = '') => expect(Math.abs(a! - b) / Math.max(1e-3, Math.abs(b)), `${what} ${a} ${b}`).toBeLessThan(e)
const all = (a: (number | undefined | null)[], b: number[], e?: number, what = '') => { expect(a).toHaveLength(b.length); a.forEach((v, i) => near(v, b[i], e, `${what}[${i}]`)) }
/** Colunas de cargas iguais, a menos da ordem e do sinal. */
const same = (A: number[][], B: number[][], e = 1e-4) => { for (const j of B[0].keys()) expect(Math.min(...A[0].flatMap((_, k) => [1, -1].map((s) => Math.max(...A.map((x, i) => Math.abs(s * x[k] - B[i][j]))))))).toBeLessThan(e) }
const items = Object.keys(g.fa.data)

describe('fatorial exploratória e confiabilidade', () => {
  it('KMO, Bartlett, minres, varimax e oblimin', () => {
    const f = (rotation: string) => ask(factor, { items }, g.fa.data, { factors: 3, rotation, samples: 20, seed: 1 })
    const [v, o] = [f('varimax'), f('oblimin')]
    near(v.kmo, g.fa.kmo); all(v.msa, g.fa.msa); all([v.bartlett.stat, v.bartlett.df, v.bartlett.p], g.fa.bart); all(v.eigen, g.fa.eigen)
    all(v.communality, g.fa.h, 1e-3); 
    // Quando recebe a matriz em vez dos dados, o psych divide o RMSR por raiz de dois; com os dados, dá o mesmo daqui.
    near(v.rmsr, g.fa.rmsr * Math.SQRT2, 1e-4)
    same(v.loadings, g.fa.varimax); same(o.loadings, g.fa.oblimin, 1e-3)
    const phi = (m: number[][]) => [m[0][1], m[0][2], m[1][2]].map(Math.abs).sort()
    all(phi(o.phi!), phi(g.fa.phi), 5e-3)
    expect(v.random[0]).toBeGreaterThan(1); expect(v.suggested).toBeGreaterThan(0)
  })
  it('alfa, ômega e itens', () => {
    const r = ask(reliability, { items: items.slice(0, 6) }, Object.fromEntries(items.slice(0, 6).map((k) => [k, g.fa.data[k].map((v: number, i: number) => (items.some((q) => g.fa.data[q][i] === null) ? null : v))])))
    all([r.alpha, r.standardized], g.rel.alpha); all([r.low, r.high], g.rel.ci, 1e-4); all(r.each.map((e) => e.rest), g.rel.rest); all(r.each.map((e) => e.dropped), g.rel.drop); near(r.omega, g.rel.omega, 1e-5)
  })
})
describe('meta-análise', () => {
  it('efeito e erro-padrão; correlação e amostra', () => {
    for (const [k, r] of [[g.meta, false], [g.metar, true]]) {
      const m = r ? ask(synthesis, { effect: ['r'], precision: ['n'] }, k, { kind: 'r' }) : ask(synthesis, { effect: ['y'], precision: ['se'] }, { y: k.y, se: k.v.map(Math.sqrt) }, { kind: 'effect' })
      const b = (v: number) => (r ? Math.tanh(v) : v)
      const p = (x: number[]) => [b(x[0]), x[1], b(x[2]), b(x[3]), x[4]]
      const q = (x: typeof m.random) => [x.value, x.se, x.low, x.high, x.p]
      all(q(m.random), p(k.random), 1e-5, 'aleatório'); all(q(m.fixed), p(k.fixed), 1e-6, 'fixo'); near(m.tau2, k.tau2, 1e-5); near(m.i2, k.i2, 1e-5); all([m.q.stat, m.q.p], k.q)
      all([m.egger!.intercept, m.egger!.t, m.egger!.p], k.egger); all(m.without.map((x) => x.value), k.loo.map(b), 1e-4); all(m.prediction!, k.pi.map(b), 1e-4, 'novo')
    }
  })
})
describe('ROC e sobrevivência', () => {
  it('área, intervalo de DeLong, corte e diferença', () => {
    const r = ask(roc, { outcome: ['out'], tests: ['a', 'b'] }, g.roc)
    all(r.curves.flatMap((c) => [c.low, c.auc, c.high]), g.roc.auc); near(r.difference!.p, g.roc.diff)
    const { value, sensitivity, specificity, ppv, npv } = r.curves[0].cut
    all([value, sensitivity, specificity, ppv, npv], g.roc.best)
    near(ask(roc, { outcome: ['out'], tests: ['a'] }, { ...g.roc, a: g.roc.a.map((v: number) => -v) }).curves[0].auc, g.roc.auc[1])
  })
  it('Kaplan-Meier, log-rank e Cox', () => {
    const r = ask(survival, { time: ['time'], event: ['status'], group: ['sex'], covariates: ['age', 'ph.ecog'] }, g.surv.data)
    r.curves.forEach((c, i) => { all([c.median, c.low, c.high], g.surv.med[i]); const at = c.steps.filter((s) => s.time <= 300).at(-1)!; all([at.s, at.low], [g.surv.s[i], g.surv.lo[i]]) })
    all([r.logrank!.stat, r.logrank!.p], g.surv.lr); all(r.cox!.terms.map((x) => x.b), g.surv.b); all(r.cox!.terms.map((x) => x.se), g.surv.se); all([r.cox!.stat, r.cox!.p], g.surv.lrt); near(r.cox!.concordance, g.surv.conc)
  })
})
describe('séries, discriminante, canônica, importância e poder', () => {
  it('Holt-Winters com e sem estação', () => {
    for (const [k, period] of [[g.air, 12], [g.nile, 0]]) {
      near(holtWinters(k.x, period, k.par).sse, k.sse)
      const r = ask(series, { value: ['x'] }, k, { period, ahead: 14 })
      const s = r.smoothing
      expect(holtWinters(k.x, period, [s.alpha, s.beta, s.gamma ?? 0]).sse).toBeLessThan(k.sse * (1 + 1e-7))
      all(autocorrelation(k.x, 6), k.acf)
      if (period) { all(r.forecast.map((x) => x.value), k.f.map((x: number[]) => x[0]), 1e-3); all(r.forecast.map((x) => x.high), k.f.map((x: number[]) => x[1]), 1e-3); all([r.left.stat], [k.box[0]], 1e-2) }
      else all([r.trend.tau, r.trend.p], k.mk)
    }
  })
  it('discriminante e validação caso a caso', () => {
    const x = { ...g.lda.x, g: g.lda.g }
    const r = ask(discriminant, { group: ['g'], predictors: Object.keys(g.lda.x) }, x)
    all(r.functions.map((f) => f.eigen), g.lda.eigen); same(g.lda.coef[0].map((_: number, i: number) => r.functions.map((f) => f.coefficients[i])).length ? r.functions[0].coefficients.map((_, i) => r.functions.map((f) => f.coefficients[i])) : [], g.lda.coef, 1e-6)
    expect(r.hits).toEqual(g.lda.cv)
    const cut = Object.fromEntries(Object.entries(x).map(([k, v]) => [k, (v as number[]).slice(20)]))
    expect(ask(discriminant, { group: ['g'], predictors: Object.keys(g.lda.x).slice(0, 2) }, cut).hits).toEqual(g.lda.cv2)
  })
  const whole = items.map((k) => (g.fa.data[k] as Col).filter((_, i) => items.every((q) => g.fa.data[q][i] !== null)) as number[])
  const col = (n: string) => whole[items.indexOf(n)]
  const named = Object.fromEntries(items.map((k, i) => [k, whole[i]]))
  it('correlação canônica', () => {
    const r = ask(canonical, { first: ['csor_1', 'csor_2', 'csor_3'], second: ['qual_1', 'qual_2', 'qual_3', 'qual_4'] }, named)
    all(r.pairs.map((p) => p.r), g.cca.r); const p = r.pairs[0]; all([p.wilks, p.f, p.df1, p.df2, p.p], g.cca.wilks)
    r.pairs.forEach((q, j) => { all(q.first.map(Math.abs), g.cca.sx.map((v: number[]) => v[j]), 1e-5); all(q.second.map(Math.abs), g.cca.sy.map((v: number[]) => v[j]), 1e-5) })
  })
  it('importância relativa, fator de Bayes do R² e poder', () => {
    const X = ['csor_1', 'csor_2', 'csor_3', 'attr_1'].map(col)
    const d = dominance(X, col('qual_1'), [[0], [1], [2], [3]])!
    all(d, g.lmg)
    const r2 = d.reduce((a, b) => a + b, 0)
    near(bayesR2(r2, X[0].length, 4), g.bfr, 1e-4)
    expect(correlations(X.map((x) => Float64Array.from(x))).R).toHaveLength(16)
    const up = (n: number) => Math.ceil(n - 1e-6)
    expect([sampleFor('two', 0.5), sampleFor('paired', 0.3, 2, 0.05, 0.9), sampleFor('groups', 0.25, 4), sampleFor('correlation', 0.3), sampleFor('regression', 0.15, 3)]).toEqual([g.pwr.two, g.pwr.paired, g.pwr.groups, g.pwr.cor, g.pwr.reg].map(up))
    expect(powerOf('two', 0, 20)).toBeCloseTo(0.05, 8)
  })
})
