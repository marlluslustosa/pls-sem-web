import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { bootstrapChunk, bootstrapOriginal, summarize } from '../src/core/bootstrap.ts'
import { copula } from '../src/analyses/copula.ts'
import { cta } from '../src/analyses/cta.ts'
import { cbsem, fitsCbsem } from '../src/analyses/cbsem.ts'
import { invariance } from '../src/analyses/invariance.ts'
import { curves } from '../src/analyses/curves.ts'
import { simulation } from '../src/analyses/simulation.ts'
import { fimix } from '../src/analyses/fimix.ts'
import { groups } from '../src/analyses/groups.ts'
import { nca } from '../src/analyses/nca.ts'
import { pcm } from '../src/analyses/pcm.ts'
import { outcomesOf, qca } from '../src/analyses/qca.ts'
import { predict } from '../src/core/predict.ts'
import { estimate } from '../src/core/estimate.ts'
import { defaultSettings, type Dataset, type Model } from '../src/model/types.ts'
import { toEngine } from '../src/model/toEngine.ts'
import type { BootstrapSummary } from '../src/state/project.ts'
import { rData, rObjects, rScript, safeNames } from '../src/report/rcode.ts'

const file = JSON.parse(readFileSync(new URL('../public/examples/influencer_data.json', import.meta.url), 'utf8')) as { columns: { name: string; values: number[] }[] }
const rename = (n: string) => (n === 'pq_1' ? 'Qualidade percebida (1)' : n)
const dataset: Dataset = {
  revision: 'x', name: 'x', rows: 222, missingCodes: [],
  columns: file.columns.map((c) => ({ name: rename(c.name), kind: 'number', values: c.values })),
}
const seq = (p: string, n: number) => Array.from({ length: n }, (_, i) => rename(`${p}${i + 1}`))
const c = (id: string, name: string, mode: 'A' | 'B', items: string[]) => ({ id, name, mode, items, x: 0, y: 0, side: 'left' as const })
const model: Model = {
  id: 'm', name: 'Teste\nstop("quebrou o comentário")', notes: [],
  constructs: [c('s', 'SIC', 'B', seq('sic_', 7)), c('q', 'Satisfação "A" * x', 'A', seq('pq_', 4)), c('m', 'PIC', 'A', seq('pic_', 5)), c('p', 'PI', 'A', seq('pi_', 5)), c('w', 'wtp', 'A', ['wtp'])],
  paths: [['s', 'q'], ['s', 'p'], ['q', 'p'], ['m', 'p'], ['p', 'w']].map(([source, target], i) => ({ id: `r${i}`, source, target })),
  moderations: [{ id: 'z', path: 'r2', moderator: 'm' }],
}

/** Com ordem superior, um deles em modo B. */
const higher: Model = {
  id: 'h', name: 'Ordem superior', notes: [], moderations: [],
  constructs: [
    c('q', 'PQ', 'A', seq('pq_', 4)), c('l', 'PL', 'A', seq('pl_', 4)), { ...c('v', 'VALOR', 'B', []), dimensions: ['q', 'l'] },
    c('p', 'PI', 'A', seq('pi_', 5)), c('w', 'wtp', 'A', ['wtp']), c('m', 'PIC', 'A', seq('pic_', 5)),
  ],
  paths: [['v', 'p'], ['m', 'p'], ['p', 'w']].map(([source, target], i) => ({ id: `r${i}`, source, target })),
}

describe('código R gerado', () => {
  it('gera nomes seguros e sem repetição', () => {
    expect(safeNames(['Satisfação "A"', 'satisfacao A', '1x', 'COMP'])).toEqual(['Satisfacao_A', 'satisfacao_A_2', 'v_1x', 'COMP'])
  })
  const hasR = spawnSync('Rscript', ['-e', 'library(seminr)']).status === 0
  it.skipIf(!hasR).each(['mean', 'casewise'] as const)('a comparação de grupos roda em R e dá os mesmos números (%s)', { timeout: 90_000 }, (missing) => {
    const input = toEngine(model, dataset, { ...defaultSettings, missing })
    const o = { samples: 30, seed: 7, column: 'g', a: '1', b: '2', member: input.data[0].map((_, i) => (i % 7 === 0 ? 0 : i % 2 ? 1 : 2)) }
    const g = groups.finish(input.spec, input.data, o, groups.chunk(input.spec, input.data, o, 1, 30))
    const dir = mkdtempSync(join(tmpdir(), 'plsweb-r-'))
    try {
      const t = (pt: string) => pt
      const script = rScript(input, { modelName: 'm', bootstrap: { samples: 10, seed: 7, alpha: 0.05, tails: 2 } as BootstrapSummary, analyses: { groups: g } }, t)
      writeFileSync(join(dir, 'dados.csv'), rData(input))
      writeFileSync(join(dir, 'm.R'), `${script}\nfor (i in seq_len(nrow(comparacao))) cat("G:", format(unlist(as.data.frame(unclass(comparacao))[i, c("group1_beta", "group2_beta", "pls_mga_p")]), digits = 12), "\\n")`)
      const r = spawnSync('Rscript', ['m.R'], { cwd: dir, encoding: 'utf8' })
      expect(r.status, r.stderr).toBe(0)
      const rows = [...r.stdout.matchAll(/^G: (.*)$/gm)].map((x) => x[1].trim().split(/\s+/).map(Number))
      expect(rows).toHaveLength(g.paths.length)
      for (const p of g.paths) {
        const row = rows.find((v) => Math.abs(v[0] - p.a) < 1e-6 && Math.abs(v[1] - p.b) < 1e-6)
        expect(row, `${p.from} ${p.to}`).toBeDefined()
        expect(2 * Math.min(row![2], 1 - row![2])).toBeCloseTo(p.mga, 6)
      }
    } finally {
      rmSync(dir, { recursive: true })
    }
  })
  const hasCsem = spawnSync('Rscript', ['-e', 'library(cSEM)']).status === 0
  it.skipIf(!hasCsem).each(['gsca', 'robust', 'ordinal'] as const)('o código para o cSEM dá os mesmos caminhos (%s)', { timeout: 60_000 }, (estimation) => {
    const plain: Model = { ...model, moderations: [], constructs: model.constructs.filter((k) => k.id !== 'm' && k.id !== 'w').map((k) => ({ ...k, mode: 'A' })), paths: model.paths.filter((k) => k.source !== 'm' && k.target !== 'w') }
    const input = toEngine(plain, dataset, { ...defaultSettings, estimation, stopCriterion: 9 })
    const e = estimate(input.spec, input.data)
    const dir = mkdtempSync(join(tmpdir(), 'plsweb-r-'))
    try {
      writeFileSync(join(dir, 'dados.csv'), rData(input))
      writeFileSync(join(dir, 'm.R'), `${rScript(input, { modelName: 'm', bootstrap: null }, (pt) => pt)}\ncat("P:", format(modelo$Estimates$Path_estimates[modelo$Estimates$Path_estimates != 0], digits = 12), "\\n")`)
      const r = spawnSync('Rscript', ['m.R'], { cwd: dir, encoding: 'utf8' })
      expect(r.status, r.stderr).toBe(0)
      const theirs = /^P: (.*)$/m.exec(r.stdout)![1].trim().split(/\s+/).map(Number).sort((a, b) => a - b)
      const mine = e.paths.flat().filter((v): v is number => !!v).sort((a, b) => a - b)
      expect(mine).toHaveLength(theirs.length)
      // As policóricas do cSEM são menos precisas; a conferência fina é com o lavaan, em estimation.test.ts.
      mine.forEach((v, i) => expect(Math.abs(v - theirs[i])).toBeLessThan(estimation === 'ordinal' ? 0.02 : 1e-5))
    } finally {
      rmSync(dir, { recursive: true })
    }
  })
  const hasLavaan = spawnSync('Rscript', ['-e', 'library(lavaan)']).status === 0
  it.skipIf(!hasLavaan).each([['simples', false], ['moderação', false], ['ordem superior', true]] as const)('o código para o lavaan dá o mesmo CB-SEM (%s)', { timeout: 90_000 }, (kind, top) => {
    const base = top ? higher : model
    const moderated = kind === 'moderação'
    const plain: Model = moderated
      ? { ...base, moderations: [...base.moderations, { id: 'y', path: 'r1', moderator: 'm' }], constructs: base.constructs.map((k) => ({ ...k, mode: 'A' })) }
      : { ...base, moderations: [], constructs: base.constructs.filter((k) => k.id !== 'm').map((k) => ({ ...k, mode: 'A' })), paths: base.paths.filter((k) => k.source !== 'm' && k.target !== 'm') }
    const input = toEngine(plain, dataset, defaultSettings)
    expect(fitsCbsem(input.spec)).toBe(true)
    const r = cbsem.finish(input.spec, input.data, { samples: 0, seed: 1 }, new Float64Array())
    const n = input.data[0].length
    const o = { column: 'g', a: '1', b: '2', member: Array.from({ length: n }, (_, i) => (i % 2 ? 2 : 1)) } as never
    const steps = kind !== 'simples' ? null : invariance.finish(input.spec, input.data, o)
    const dir = mkdtempSync(join(tmpdir(), 'plsweb-r-'))
    try {
      const code = rScript(input, { modelName: 'm', bootstrap: { samples: 10, seed: 7, alpha: 0.05, tails: 2 } as BootstrapSummary, analyses: { cbsem: r, ...(steps ? { invariance: steps } : {}) } }, (pt) => pt)
      // O trecho da invariância sai comentado, à espera da coluna de grupo; aqui ele roda como o usuário o rodaria.
      const ready = code.replace(/^# (niveis <- |print\(lapply\(niveis)/gm, (_all, x: string) => (x.startsWith('niveis') ? `dados$grupo <- rep(1:2, length.out = nrow(dados))\n${x}` : x))
      writeFileSync(join(dir, 'dados.csv'), rData(input))
      writeFileSync(join(dir, 'm.R'), `${ready}
cat("F:", format(as.numeric(fitMeasures(cb, c("cfi.robust", "rmsea.robust", "srmr_bentler_nomean"))), digits = 10), "\\n")
z <- ${moderated ? 'transform(parameterEstimates(cb), est.std = est)' : 'standardizedSolution(cb)'}; cat("C:", format(z$est.std[z$op == "~"], digits = 10), "\\n")
${steps ? 'for (e in niveis) cat("I:", format(as.numeric(fitMeasures(cfa(fatores, dados, estimator = "MLR", group = "grupo", group.equal = e), c("cfi.robust", "rmsea.robust"))), digits = 10), "\\n")' : ''}`)
      const run = spawnSync('Rscript', ['m.R'], { cwd: dir, encoding: 'utf8' })
      expect(run.status, run.stderr).toBe(0)
      const lines = (key: string) => [...run.stdout.matchAll(new RegExp(`^${key}: (.*)$`, 'gm'))].map((m) => m[1].trim().split(/\s+/).map(Number))
      const near = (mine: number[], theirs: number[]) => {
        expect(theirs).toHaveLength(mine.length)
        mine.forEach((v, i) => expect(Math.abs(v - theirs[i]), `${v} ${theirs[i]}`).toBeLessThan(kind === 'moderação' ? 5e-4 : 1e-4)) // o lavaan para antes em modelos maiores
      }
      near([r.full.fit.cfi, r.full.fit.rmsea, r.full.fit.srmr], lines('F')[0])
      const sorted = (v: number[]) => [...v].sort((x, y) => x - y)
      near(sorted(r.full.coefficients.filter((k) => k.kind === 'path').map((k) => (moderated ? k.value : k.standard))), sorted(lines('C')[0]))
      steps?.steps.forEach((k, i) => near([k.cfi, k.rmsea], lines('I')[i]))
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
  it.skipIf(!hasR)('as análises do relatório rodam em R e dão os mesmos números', { timeout: 120_000 }, () => {
    const plain: Model = { ...model, moderations: [], constructs: model.constructs.filter((k) => k.id !== 'm'), paths: model.paths.filter((k) => k.source !== 'm') }
    const input = toEngine(plain, dataset, defaultSettings)
    const e = estimate(input.spec, input.data)
    const o = { samples: 20, seed: 7 }
    const bent = curves.finish(input.spec, input.data, o, curves.chunk(input.spec, input.data, o, 1, 20))
    const required = nca.finish(input.spec, input.data, o, nca.chunk(input.spec, input.data, o, 1, 20))
    const cop = copula.finish(input.spec, input.data, o, copula.chunk(input.spec, input.data, o, 1, 20))
    const hidden = fimix.finish(input.spec, input.data, { samples: 2, seed: 7 }, fimix.chunk(input.spec, input.data, { samples: 2, seed: 7 }, 1, 8))
    const so = { samples: 12, seed: 7, strength: 100, extra: 0 }
    const power = simulation.finish(input.spec, input.data, so, simulation.chunk(input.spec, input.data, so, 1, 12))
    const tetrads = cta.finish(input.spec, input.data, o, cta.chunk(input.spec, input.data, o, 1, 20))
    const sets = qca.finish(input.spec, input.data, { outcome: outcomesOf(input.spec).at(-1)!, consistency: 80, pri: 50, cases: 3 })
    const via = pcm.finish(input.spec, input.data, { samples: 1, seed: 7 }, pcm.chunk(input.spec, input.data, { samples: 1, seed: 7 }, 1, 1))
    const prediction = predict(input.spec, input.data, { folds: 10, reps: 1, seed: 7, technique: 'direct' })
    const boot = { samples: 10, seed: 7, alpha: 0.05, tails: 2 } as BootstrapSummary
    const t = (pt: string) => pt
    const dir = mkdtempSync(join(tmpdir(), 'plsweb-r-'))
    try {
      // Na conferência, a NCA só precisa dos tamanhos de efeito: o teste completo leva minutos.
      const script = rScript(input, { modelName: 'm', bootstrap: boot, prediction, analyses: { curves: bent, nca: required, copula: cop, fimix: hidden, cta: tetrads, qca: sets, pcm: via, simulation: power } }, t).replace('test.rep = 1000), plots', 'test.rep = 0), plots')
      expect(script).toContain('test.rep = 0')
      writeFileSync(join(dir, 'dados.csv'), rData(input))
      writeFileSync(join(dir, 'm.R'), `${script}\np <- simula(60, 2, 5); stopifnot(all(p >= 0 & p <= 1))\ncat("I:", format(c(importancia, desempenho), digits = 12), "\\n")`)
      const r = spawnSync('Rscript', ['m.R'], { cwd: dir, encoding: 'utf8' })
      expect(r.status, r.stderr).toBe(0)
      const mine = [...e.ipma!.importance.flat(), ...e.ipma!.performance].filter((v): v is number => v !== null && v !== 0).sort((a, b) => a - b)
      const theirs = /^I: (.*)$/m.exec(r.stdout)![1].trim().split(/\s+/).map(Number).filter((v) => v !== 0).sort((a, b) => a - b)
      expect(theirs).toHaveLength(mine.length)
      theirs.forEach((v, i) => expect(v).toBeCloseTo(mine[i], 5))
      for (const p of bent.paths) {
        const row = [...r.stdout.matchAll(/^\S+ \S+ (-?[\d.e-]+) sd ([\d.e-]+)/gm)].map((x) => [Number(x[1]), Number(x[2])])
        expect(row.some((v) => Math.abs(v[0] - p.quadratic.original) < 1e-4 && Math.abs(v[1] - p.quadratic.sd) < 1e-4), `${p.from} ${p.to}`).toBe(true)
      }
      for (const p of cop.single) {
        const row = [...r.stdout.matchAll(/^copula: \S+ -> \S+ (\S+) (\S+) t = (\S+)/gm)].map((x) => x.slice(1).map(Number))
        expect(row.some((v) => Math.abs(v[0] - p.corrected.original) < 1e-4 && Math.abs(v[1] - p.term.original) < 1e-4 && Math.abs(v[2] - p.term.t!) < 1e-2), `${p.from} ${p.to}`).toBe(true)
      }
      // Receitas: a mesma consistência e cobertura do conjunto, para o resultado alto e o baixo.
      for (const v of [sets.high, sets.low].filter((x) => x.recipes.length)) expect(r.stdout).toMatch(new RegExp(`${v.consistency.toFixed(3)}\\s+\\S+\\s+${v.coverage.toFixed(3)}`))
      expect(sets.high.recipes.length).toBeGreaterThan(0)
      for (const h of cop.hausman ?? []) {
        const residual = [...r.stdout.matchAll(/^residuo_\S+\s+(\S+)\s+(\S+)$/gm)].map((x) => x.slice(1).map(Number))
        expect(residual.some((v) => Math.abs(v[0] - h.term.original) < 1e-4 && Math.abs(v[1] - h.term.t!) < 1e-2), `${h.from} ${h.to}`).toBe(true)
      }
      expect(cop.hausman?.length).toBeGreaterThan(0)
      expect(r.stdout).toMatch(/AIC3/)
      expect(r.stdout).toMatch(/[Tt]etrad/)
      expect(r.stdout).toMatch(/CVPAT_compare_LM/)
      expect(r.stdout.match(/ce_fdh/g)!.length).toBeGreaterThanOrEqual(required.pairs.filter((p) => p.direct).length)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
  // O script inteiro, como o usuário o baixa, nos dois idiomas.
  it.skipIf(!hasR).each([['pt', 0, model, 'pls'], ['en', 1, model, 'pls'], ['ordem superior', 0, higher, 'pls'], ['soma dos itens com moderação', 0, model, 'sum'], ['soma dos itens com ordem superior', 0, higher, 'sum']] as const)('roda com Rscript e repete os números da tela (%s)', { timeout: 90_000 }, (_, k, model, estimation) => {
    const t = (...text: [string, string]) => text[k]
    const o = rObjects(t)
    const input = toEngine(model, dataset, { ...defaultSettings, estimation })
    const e = estimate(input.spec, input.data)
    const B = 30
    const dir = mkdtempSync(join(tmpdir(), 'plsweb-r-'))
    try {
      const script = rScript(input, { modelName: model.name, bootstrap: { samples: B, seed: 7, alpha: 0.05, tails: 2 } as BootstrapSummary }, t)
      writeFileSync(join(dir, o.dataFile), rData(input))
      writeFileSync(join(dir, o.scriptFile), `${script}
cat("\\nR2:", format(${o.model}$rSquared["Rsq", ], digits = 12), "\\n")
x <- unclass(summary(bootstrap)$bootstrapped_paths)
for (i in seq_len(nrow(x))) cat("B:", format(x[i, 1:3], digits = 12), "\\n")`)
      const r = spawnSync('Rscript', [o.scriptFile], { cwd: dir, encoding: 'utf8' })
      expect(r.status, r.stderr).toBe(0)
      const lines = (key: string) => [...r.stdout.matchAll(new RegExp(`^${key}: (.*)$`, 'gm'))].map((m) => m[1].trim().split(/\s+/).map(Number))
      const [r2] = lines('R2')
      const mine = e.r2.filter((v): v is number => v !== null)
      expect(r2).toHaveLength(mine.length)
      for (const v of mine) expect(Math.min(...r2.map((w) => Math.abs(w - v)))).toBeLessThan(1e-7)
      // Original, média e desvio-padrão de cada caminho, com a mesma semente.
      const { layout, original } = bootstrapOriginal(input.spec, input.data)
      const all = bootstrapChunk(input.spec, input.data, 7, 1, B)
      const rows = lines('B')
      const paths = layout.flatMap((p, i) => (p.kind === 'path' ? [i] : []))
      expect(rows).toHaveLength(paths.length)
      for (const i of paths) {
        const s = summarize(Float64Array.from({ length: B }, (_, b) => all[b * layout.length + i]), original[i], 0.05, 2)
        expect(Math.min(...rows.map((w) => Math.max(Math.abs(w[0] - s.original!), Math.abs(w[1] - s.mean!), Math.abs(w[2] - s.sd!))))).toBeLessThan(1e-6)
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
