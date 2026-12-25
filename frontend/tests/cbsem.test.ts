import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { EngineSpec } from '../src/contract/engine.ts'
import { chiSquareUpper, chiSquareUpperNoncentral } from '../src/core/distributions.ts'
import { cbsem } from '../src/analyses/cbsem.ts'
import { invarianceSection } from '../src/analyses/cbsem.report.ts'
import { invariance } from '../src/analyses/invariance.ts'
import { instruments } from '../src/core/semChecks.ts'
import { fitSem } from '../src/core/sem.ts'

interface One {
  fit: Record<string, number>
  est: { lhs: string; op: string; rhs: string; est: number; se: number; std: number; stdse: number; p?: number }[]
  mi: { lhs: string; op: string; rhs: string; mi: number; epc: number }[]
}
const g = JSON.parse(readFileSync(new URL('./golden/_cbsem.json', import.meta.url), 'utf8')) as { data: number[][]; sem: One; cfa: One; higher: One; group: number[]; bollenStine: number; bootstrap: number[]; own: { b: number[]; sargan: number }; nested: { chi2: number; df: number; p: number }; sam: Record<string, number>; miiv: { b: Record<string, number>; se: Record<string, number> }; sargan: { stat: number; df: number; p: number }[]; product: Record<string, { fit: Record<string, number>; b: Record<string, number>; se: Record<string, number>; v: Record<string, number> }>; invariance: { fit: Record<string, number>[]; diff: number[]; ddf: number[]; p: number[]; means: number[]; pmeans: number[] } }
const x = (a: number, n: number) => Array.from({ length: n }, (_, i) => `x${a + i}`)
const A = (id: string, items: string[]) => ({ id, mode: 'A' as const, items })
const spec: EngineSpec = {
  indicators: x(1, 13), interactions: [], scheme: 'path', missing: 'mean', maxIterations: 300, stopCriterion: 7,
  constructs: [A('c1', x(1, 3)), A('c2', x(4, 3)), A('c3', x(7, 1)), A('c4', x(8, 3)), A('c5', x(11, 3))],
  paths: [['c1', 'c3'], ['c2', 'c3'], ['c5', 'c3'], ['c1', 'c4'], ['c2', 'c4'], ['c3', 'c4']],
}
const higher: EngineSpec = {
  ...spec, dimensions: [A('c1', x(1, 3)), A('c2', x(4, 3)), A('c5', x(11, 3))],
  constructs: [A('c3', x(7, 1)), A('c4', x(8, 3)), A('c6', ['c1', 'c2', 'c5'])], paths: [['c6', 'c3'], ['c6', 'c4'], ['c3', 'c4']],
}
const near = (a: number, b: number, e: number, what = '') => expect(Math.abs(a - b) / Math.max(1, Math.abs(b)), what).toBeLessThan(e)

describe('CB-SEM como no lavaan (MLR)', () => {
  it.each([['sem', spec, false], ['cfa', spec, true], ['higher', higher, false]] as const)('%s', (name, s, measurement) => {
    const r = fitSem(s, g.data, measurement)
    const w = g[name]
    for (const [a, b] of [['chi2', 'chisq'], ['df', 'df'], ['scaling', 'chisq.scaling.factor'], ['p', 'pvalue.scaled'], ['cfi', 'cfi.robust'], ['tli', 'tli.robust'], ['rmsea', 'rmsea.robust'], ['rmseaLow', 'rmsea.ci.lower.robust'], ['rmseaHigh', 'rmsea.ci.upper.robust'], ['srmr', 'srmr_bentler_nomean'], ['aic', 'aic'], ['bic', 'bic'], ['parameters', 'npar']] as const)
      near(r.fit[a], w.fit[b], 1e-4, a)
    let seen = 0
    for (const e of w.est) {
      const [from, to] = e.op === '~' ? [e.rhs, e.lhs] : [e.lhs, e.rhs]
      const m = r.coefficients.find((c) => (c.from === from && c.to === to) || (e.op === '~~' && c.from === to && c.to === from && c.kind === 'covariance'))
      if (!m) continue
      seen++
      near(m.value, e.est, 1e-4, `${from} ${to}`); near(m.standard, e.std, 1e-4, `${from} ${to} padronizado`)
      if (m.se) near(m.se, e.se, 1e-4, `${from} ${to} ep`)
      if (m.standardSe) near(m.standardSe, e.stdse, 1e-4, `${from} ${to} ep padronizado`)
    }
    expect(seen).toBe(r.coefficients.length)
    w.mi.forEach((v, i) => near(r.suggestions[i].index, v.mi, 1e-3, `${v.lhs} ${v.op} ${v.rhs}`))
    w.mi.forEach((v, i) => near(r.suggestions[i].change, v.epc, 1e-3, `epc ${v.lhs} ${v.op} ${v.rhs}`))
  })
  it('invariância entre grupos', () => {
    const r = invariance.finish(spec, g.data, { column: 'g', a: '1', b: '2', member: g.group })
    const w = g.invariance
    expect(r.steps).toHaveLength(4)
    r.steps.forEach((s, i) => {
      for (const [a, b] of [['chi2', 'chisq'], ['df', 'df'], ['scaling', 'chisq.scaling.factor'], ['cfi', 'cfi.robust'], ['rmsea', 'rmsea.robust']] as const) near(s[a], w.fit[i][b], 1e-4, `${s.level} ${a}`)
      if (i) { near(s.change!.chi2, w.diff[i - 1], 1e-3); near(s.change!.p, w.p[i - 1], 1e-3) }
    })
    r.means.forEach((m, i) => { near(m.value, w.means[i], 1e-4); near(m.p, w.pmeans[i], 1e-3) })
  })
  it('conferências: diferença para a mensuração, duas etapas (SAM) e instrumentos (MIIVsem)', () => {
    const r = cbsem.finish(spec, g.data, { samples: 0, seed: 1 }, new Float64Array(1))
    near(r.difference!.chi2, g.nested.chi2, 1e-3); near(r.difference!.p, g.nested.p, 1e-3); expect(r.difference!.df).toBe(g.nested.df)
    r.full.coefficients.forEach((c, i) => { if (c.kind === 'path') near(r.checks.steps[i]!, g.sam[`${c.from}>${c.to}`], 1e-4, `${c.from} ${c.to} SAM`) })
    for (const [i, e] of instruments(spec, g.data, r.full, true).entries()) {
      const w = g.sargan[i]
      near(e.sargan!.stat, w.stat, 1e-6, `Sargan ${e.to}`); expect(e.sargan!.df).toBe(w.df); near(e.sargan!.p, w.p, 1e-6)
      for (const x of e.paths) { near(x.value, g.miiv.b[`${x.from}>${e.to}`], 1e-6, `${x.from} ${e.to}`); near(x.se, g.miiv.se[`${x.from}>${e.to}`], 1e-6, `${x.from} ${e.to} ep`) }
    }
    // O item único não tem erro no modelo e serve de instrumento para si mesmo.
    const own = r.checks.equations.find((e) => e.to === 'c4')!
    own.paths.forEach((x, i) => near(x.value, g.own.b[i], 1e-8, x.from)); near(own.sargan!.stat, g.own.sargan, 1e-8)
  })
  it.each([
    ['one', [['c1', 'c5', 'i1']], ['c5']], ['two', [['c1', 'c5', 'i1'], ['c2', 'c5', 'i2']], ['c5']], ['single', [['c1', 'c3', 'i1']], []],
  ] as const)('moderação por produto de itens (%s)', (name, terms, extra) => {
    const s: EngineSpec = { ...spec, interactions: terms.map(([iv, moderator, id]) => ({ id, iv, moderator })), paths: [...spec.paths, ...extra.map((x): [string, string] => [x, 'c4']), ...terms.map(([, , id]): [string, string] => [id, 'c4'])] }
    const r = cbsem.finish(s, g.data, { samples: 0, seed: 1 }, new Float64Array(1))
    const w = g.product[name]
    // Todos os caminhos retos estão no desenho: nada a acusar.
    expect(r.difference).toBeUndefined()
    for (const [a, b] of [['chi2', 'chisq'], ['df', 'df'], ['scaling', 'chisq.scaling.factor'], ['cfi', 'cfi.robust'], ['srmr', 'srmr_bentler_nomean']] as const) near(r.full.fit[a], w.fit[b], 1e-3, a)
    const sd = (id: string) => Math.sqrt(w.v[id])
    r.full.coefficients.forEach((c, i) => {
      if (c.kind !== 'path') return
      const k = `${c.from}>${c.to}`
      near(c.value, w.b[k], 1e-3, k); near(c.se!, w.se[k], 1e-3, `${k} ep`)
      const term = terms.find((x) => x[2] === c.from)
      near(c.standard, (w.b[k] * (term ? sd(term[0]) * sd(term[1]) : sd(c.from))) / sd(c.to), 1e-3, `${k} padronizado`)
      expect(r.pls[i]).not.toBeNull()
      // Com dois produtos quase iguais, as correlações da primeira etapa passam de 1 e a segunda não existe.
      if (name === 'two') expect(r.checks.steps[i]).toBeNull()
      else expect(r.checks.steps[i], k).not.toBeNull()
    })
  })
  it('Bollen-Stine e percentis', () => {
    const o = { samples: 200, seed: 1 }
    const r = cbsem.finish(spec, g.data, o, cbsem.chunk(spec, g.data, o, 1, 200))
    expect(r.bootstrap!.failed).toBeLessThan(5)
    near(r.bootstrap!.bollenStine, g.bollenStine, 0.03)
    // Sorteios diferentes: a largura das faixas precisa ser parecida com a do lavaan.
    spec.paths.forEach(([a, b], i) => { const [l, h] = r.bootstrap!.limits[r.full.coefficients.findIndex((c) => c.from === a && c.to === b)]; expect(Math.abs(h - l - g.bootstrap[i]) / g.bootstrap[i], `${a} ${b}`).toBeLessThan(0.25) })
  })
  it('qui-quadrado', () => {
    near(chiSquareUpper(18.307, 10), 0.05000059, 1e-7); near(chiSquareUpper(3, 7), 0.8850022, 1e-6); near(chiSquareUpperNoncentral(30, 10, 12), 0.161808678, 1e-8)
  })
})

describe('leitura da invariância', () => {
  const t = (pt: string) => pt
  const step = (level: string, cfi: number, rmsea: number, change: object | null) => ({ level, cfi, rmsea, change })
  const result = (first: [number, number], metric: number, scalar: number, n = 400) => ({
    column: 'g', a: { name: 'a', n: n / 2 }, b: { name: 'b', n: n / 2 }, worst: [{ level: 'metric', item: 'x1', factor: 'c1', index: 9 }], means: [{ id: 'c1', value: 0.2, p: 0.01 }],
    steps: [step('configural', ...first, null), step('metric', 0.95, 0.05, { cfi: metric, rmsea: 0, p: 0.3 }), step('scalar', 0.95, 0.05, { cfi: scalar, rmsea: 0, p: 0.3 }), step('strict', 0.95, 0.05, { cfi: 0, rmsea: 0, p: 0.3 })],
  }) as never
  const read = (r: never) => {
    const s = invarianceSection(r, t, (x) => x)
    return { marks: s.tables[0].rows.map((x) => x.cells.at(-1)!.status), means: s.tables.some((x) => x.title === 'As médias mudam?'), items: s.tables.some((x) => x.title?.startsWith('Itens')), advice: s.advice[0] }
  }
  it('ajuste inicial ruim: nada é liberado', () => {
    const r = read(result([0.9, 0.09], 0, 0))
    expect(r.marks).toEqual(['warn', undefined, undefined, undefined])
    expect([r.means, r.items]).toEqual([false, false])
    expect(r.advice).toMatch(/ajuste fica abaixo/)
  })
  it('falha no passo métrico: não compara e aponta os itens', () => {
    const r = read(result([0.97, 0.04], -0.02, 0))
    expect(r.marks).toEqual(['ok', 'warn', undefined, undefined])
    expect([r.means, r.items]).toEqual([false, true])
    expect(r.advice).toMatch(/Não compare/)
  })
  it('tudo sustentado: libera caminhos e médias', () => {
    const r = read(result([0.97, 0.04], -0.008, -0.008))
    expect(r.marks).toEqual(['ok', 'ok', 'ok', 'ok'])
    expect([r.means, r.items]).toEqual([true, false])
    expect(r.advice).toMatch(/caminhos e médias/)
  })
  it('com poucos casos, o limite é mais rígido', () => {
    expect(read(result([0.97, 0.04], -0.008, 0, 200)).marks[1]).toBe('warn')
  })
})
