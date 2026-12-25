import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { shapiroWilk } from '../src/core/normality.ts'
import { fit, inference } from '../src/stats/fit.ts'
import type { Dataset } from '../src/model/types.ts'
import { projectSchema } from '../src/state/project.ts'
import { allData, dataKey, gather } from '../src/stats/columns.ts'
import type { DataRun } from '../src/stats/compute.ts'
import { dataDefinition, dataReport, dataScript } from '../src/stats/index.ts'
import { regression, type Regression, type RegressionOptions } from '../src/stats/regression.ts'
import type { Asked } from '../src/stats/types.ts'

const g = JSON.parse(readFileSync(new URL('./golden/_regression.json', import.meta.url), 'utf8'))
/** Monta o pedido como a tela faz: textos viram posições em uma lista em ordem alfabética. */
function ask(data: Record<string, (number | string)[]>, roles: Record<string, string[]>, extra: Partial<RegressionOptions> = {}) {
  const names = Object.values(roles).flat()
  const variables = Object.entries(roles).flatMap(([role, list]) => list.map((name) => {
    const text = typeof data[name][0] === 'string' || extra.categorical?.includes(name)
    return { name, role, ...(text ? { levels: [...new Set(data[name].map(String))].sort() } : {}) }
  }))
  const columns = names.map((k, i) => data[k].map((v) => (variables[i].levels ? variables[i].levels!.indexOf(String(v)) : (v as number))))
  const o: Asked<RegressionOptions> = { roles, type: 'auto', samples: 0, seed: 123, ...extra, variables }
  return { o, columns, run: () => regression.finish(null as never, columns, o, o.samples ? regression.chunk(null as never, columns, o, 1, o.samples) : new Float64Array()) }
}
const near = (a: number, b: number, e = 1e-7, what = '') => expect(Math.abs(a - b) / Math.max(1, Math.abs(b)), `${what} ${a} ${b}`).toBeLessThan(e)
const same = (terms: { b: number; se: number; stat: number; p: number }[], coef: number[][], e = 1e-7) => {
  expect(terms).toHaveLength(coef.length)
  terms.forEach((x, i) => [x.b, x.se, x.stat, x.p].slice(0, coef[i].length).forEach((v, k) => near(v, coef[i][k], e, `linha ${i} coluna ${k}`)))
}

describe('regressões como no R', () => {
  it('linear, com controles e diagnóstico', () => {
    const r = ask(g.linear.data, { outcome: ['Ozone'], controls: ['Wind'], predictors: ['Temp', 'quente'] }).run()
    const w = g.linear
    expect(r.family).toBe('linear')
    same(r.equations[0].terms, w.coef, 1e-9)
    r.equations[0].terms.forEach((x, i) => { near(x.low, w.ci[i][0], 1e-9); near(x.high, w.ci[i][1], 1e-9); near(x.robust!.se, w.hc3[i], 1e-9); if (i) near(x.vif!, w.vif[i - 1], 1e-9) })
    for (const [a, b] of [[r.fit.r2, w.r2], [r.fit.adjusted, w.adj], [r.fit.sigma, w.sigma], [r.fit.stat, w.f[0]], [r.fit.aic, w.aic], [r.fit.bic, w.bic], [r.checks.spread!.stat, w.bp[0]], [r.checks.spread!.p, w.bp[1]], [r.checks.normal!.w, w.sw[0]], [r.checks.normal!.p, w.sw[1]], [r.checks.durbinWatson, w.dw], [r.checks.cook!.max, w.cook[0]], [r.checks.cook!.row, w.cook[1]], [r.added!.before, w.added[0]], [r.added!.stat, w.added[1]], [r.added!.p, w.added[2]]]) near(a!, b!)
  })
  it('logística, com categorias, acertos e área sob a curva', () => {
    const r = ask(g.logistic.data, { outcome: ['low'], predictors: ['age', 'lwt', 'race', 'smoke'] }, { categorical: ['race'] }).run()
    expect(r.family).toBe('logistic')
    same(r.equations[0].terms, g.logistic.coef)
    near(r.fit.logLik, g.logistic.logLik); near(r.fit.stat, 2 * (g.logistic.logLik - g.logistic.null)); near(r.fit.aic, g.logistic.aic); near(r.fit.bic, g.logistic.bic)
    near(r.checks.hits!.auc, g.logistic.auc)
    expect(r.checks.hits!.counts).toEqual(g.logistic.hits)
  })
  it('contagem: Poisson, e binomial negativa quando sobra variação', () => {
    const p = ask(g.poisson.data, { outcome: ['ftv'], predictors: ['age', 'lwt', 'smoke'] }, { type: 'count' }).run()
    near(p.checks.dispersion!.ratio, g.poisson.dispersion)
    expect(p.family).toBe('negbin')
    const { ftv, age, lwt, smoke } = g.poisson.data
    const alone = fit('poisson', [ftv.map(() => 1), age, lwt, smoke].map((v) => Float64Array.from(v)), Float64Array.from(ftv))!
    same([...alone.b].map((b, i) => ({ b, ...inference(b, Math.sqrt(alone.V[i * 5])) })), g.poisson.coef)
    near(alone.logLik, g.poisson.logLik)
    const n = ask(g.negbin.data, { outcome: ['Days'], predictors: ['Sex', 'Age'] }, { type: 'count' }).run()
    expect(n.family).toBe('negbin')
    same(n.equations[0].terms, g.negbin.coef, 1e-6)
    near(n.fit.theta!, g.negbin.theta, 1e-6); near(n.fit.logLik, g.negbin.logLik); near(n.fit.aic, g.negbin.aic)
  })
  it('multinomial e ordinal', () => {
    const m = ask(g.multinomial.data, { outcome: ['grupo'], predictors: ['sl', 'sw'] }).run()
    expect(m.family).toBe('multinomial')
    m.equations.forEach((e, c) => e.terms.forEach((x, i) => { near(x.b, g.multinomial.b[c][i], 1e-4); near(x.se, g.multinomial.se[c][i], 1e-4) }))
    near(m.fit.logLik, g.multinomial.logLik); near(m.fit.stat, 2 * (g.multinomial.logLik - g.multinomial.null)); near(m.fit.aic, g.multinomial.aic)
    const o = ask(g.ordinal.data, { outcome: ['ordem'], predictors: ['sl', 'sw'] }, { type: 'ordinal' }).run()
    expect(o.family).toBe('ordinal')
    same([...o.equations[0].terms, ...o.cuts!], g.ordinal.coef, 1e-4)
    near(o.fit.logLik, g.ordinal.logLik); near(o.fit.aic, g.ordinal.aic)
  })
  it('bootstrapping: faixas perto das fórmulas e repetidas com a mesma semente', () => {
    const roles = { outcome: ['Ozone'], predictors: ['Wind', 'Temp'] }
    const one = ask(g.linear.data, roles, { samples: 500 }).run()
    expect(ask(g.linear.data, roles, { samples: 500 }).run()).toEqual(one)
    for (const x of one.equations[0].terms) near((x.boot!.high - x.boot!.low) / (x.robust!.high - x.robust!.low), 1, 0.25)
  })
  it('separação completa e coluna repetida viram erro claro', () => {
    const y = [0, 0, 0, 0, 0, 1, 1, 1, 1, 1]
    expect(() => ask({ y, x: y.map((_, i) => i) }, { outcome: ['y'], predictors: ['x'] }).run()).toThrow()
    const z = y.map((_, i) => (i * 7) % 5)
    expect(() => ask({ y: y.map((v, i) => v + i / 3), x: z, w: z }, { outcome: ['y'], predictors: ['x', 'w'] }).run()).toThrow()
  })
  it('Shapiro-Wilk, de 3 a 4.000 casos', () => {
    for (const s of g.shapiro) { const r = shapiroWilk(s.x)!; near(r.w, s.w, 1e-8, `n=${s.x.length}`); near(r.p, s.p, 1e-6, `n=${s.x.length}`) }
  })
})

describe('regressão como o usuário a vê', () => {
  const text = (name: string, values: string[]) => ({ name, kind: 'text' as const, values })
  const number = (name: string, values: (number | null)[]) => ({ name, kind: 'number' as const, values })
  const { Ozone, Wind, Temp, quente } = g.linear.data
  const dataset: Dataset = {
    revision: 'r1', name: 'ar', rows: Ozone.length, missingCodes: [-99],
    columns: [number('Ozônio (ppb)', Ozone.map((v: number, i: number) => (i === 3 ? -99 : v))), number('Vento', Wind), number('Temperatura "°F"', Temp), text('quente`', quente.map((v: string) => ` ${v}`)), number('região', Ozone.map((_: number, i: number) => 1 + (i % 3)))],
  }
  const make = (id: string, o: Partial<RegressionOptions> & { roles: Record<string, string[]> }): DataRun => {
    const options = { ...dataDefinition('regression', (pt) => pt).defaults, ...o }
    const { variables, data } = gather(dataset, options)
    const full = { ...options, variables } as never
    const samples = Number(options.samples)
    return { uid: id, id: 'regression', key: dataKey(dataset, 'regression', options), options, value: regression.finish(null as never, data, full, samples ? regression.chunk(null as never, data, full, 1, samples) : new Float64Array()) }
  }
  const runs = [
    make('a', { roles: { outcome: ['Ozônio (ppb)'], predictors: ['Vento', 'quente`', 'região'], controls: ['Temperatura "°F"'] }, categorical: ['região'], samples: 40 }),
    make('b', { roles: { outcome: ['quente`'], predictors: ['Vento'], controls: [] } }),
    make('c', { roles: { outcome: ['região'], predictors: ['Vento'], controls: [] }, type: 'ordinal' }),
    make('d', { roles: { outcome: ['região'], predictors: ['Vento'], controls: [] }, type: 'multinomial' }),
    make('e', { roles: { outcome: ['Temperatura "°F"'], predictors: ['Vento'], controls: [] }, type: 'count' }),
  ]
  it('código de ausente e texto em branco ficam de fora; corrigir os dados pede novo cálculo', () => {
    const r = runs[0].value as Regression
    expect([r.n, r.excluded]).toEqual([Ozone.length - 1, 1])
    expect(dataReport(runs, dataset, (pt) => pt).sections.map((s) => s.id)).toEqual(['data:a', 'data:b', 'data:c', 'data:d', 'data:e'])
    const after = dataReport(runs, { ...dataset, revision: 'r1~x' }, (pt) => pt)
    expect(after.sections).toHaveLength(0)
    expect(after.missing.map((m) => m.run)).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(dataReport([{ ...runs[0], id: 'do-futuro' }, { ...runs[1], value: {} }], dataset, (pt) => pt)).toMatchObject({ sections: [], missing: [{ run: 'b' }] })
  })
  it('nenhum texto sai com valor indefinido, nos dois idiomas', () => {
    for (const t of [(pt: string) => pt, (_: string, en: string) => en]) expect(JSON.stringify(dataReport(runs, dataset, t).sections)).not.toMatch(/undefined|NaN/)
  })
  it('todo resultado resiste a salvar e abrir', () => {
    expect(JSON.parse(JSON.stringify(runs))).toEqual(JSON.parse(JSON.stringify(projectSchema.shape.dataRuns.parse(JSON.parse(JSON.stringify(runs))))))
  })
  const hasR = spawnSync('Rscript', ['-e', 'library(MASS);library(nnet);library(sandwich);library(lmtest)']).status === 0
  it.skipIf(!hasR)('o script R roda e dá os mesmos coeficientes', { timeout: 60_000 }, () => {
    const dir = mkdtempSync(join(tmpdir(), 'plsweb-r-'))
    try {
      const script = dataScript(runs, dataset, (pt) => pt)
      writeFileSync(join(dir, 'dados_completos.csv'), allData(dataset))
      writeFileSync(join(dir, 'm.R'), script.replace(/^print\(summary\(m\)\)$/gm, 'cat("B:", format(c(t(coef(m))), digits = 14), "\\n"); print(summary(m))'))
      const r = spawnSync('Rscript', ['m.R'], { cwd: dir, encoding: 'utf8' })
      expect(r.status, r.stderr).toBe(0)
      const rows = [...r.stdout.matchAll(/^B: (.*)$/gm)].map((x) => x[1].trim().split(/\s+/).map(Number))
      expect(rows).toHaveLength(runs.length)
      runs.forEach((run, i) => {
        const mine = (run.value as Regression).equations.flatMap((e) => e.terms.map((x) => x.b))
        expect(rows[i]).toHaveLength(mine.length)
        mine.forEach((v, k) => near(v, rows[i][k], 2e-4, `${run.uid} ${k}`))
      })
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
