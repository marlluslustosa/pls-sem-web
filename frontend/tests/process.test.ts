import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Dataset } from '../src/model/types.ts'
import { allData, dataKey, gather } from '../src/stats/columns.ts'
import type { DataRun } from '../src/stats/compute.ts'
import { dataDefinition, dataReport, dataScript } from '../src/stats/index.ts'
import { process as mediation, type Process, type ProcessOptions } from '../src/stats/process.ts'
import type { Asked } from '../src/stats/types.ts'

const g = JSON.parse(readFileSync(new URL('./golden/_process.json', import.meta.url), 'utf8'))
const run = (roles: Record<string, string[]>, extra: Partial<ProcessOptions> = {}) => {
  const variables = Object.entries(roles).flatMap(([role, list]) => list.map((name) => ({ name, role })))
  const o: Asked<ProcessOptions> = { roles, order: 'parallel', where: 'direct', samples: 200, seed: 123, ...extra, variables }
  const data = variables.map((v) => g.data[v.name])
  return mediation.finish(null as never, data, o, mediation.chunk(null as never, data, o, 1, mediation.total(o)))
}
const near = (a: number, b: number, what = '') => expect(Math.abs(a - b) / Math.max(1, Math.abs(b)), `${what} ${a} ${b}`).toBeLessThan(1e-8)
const effects = (list: { value: number; low: number; high: number }[], want: number[][]) => {
  expect(list).toHaveLength(want.length)
  list.forEach((e, i) => [e.value, e.low, e.high].forEach((v, k) => near(v, want[i][k], `efeito ${i}`)))
}
const base = { outcome: ['y'], predictor: ['x'] }

describe('mediação e moderação com variáveis observadas', () => {
  it('dois mediadores ao mesmo tempo, com controle: equações, total e faixas', () => {
    const r = run({ ...base, mediators: ['m1', 'm2'], controls: ['g'] })
    r.equations.forEach((e, i) => e.terms.forEach((t, k) => [t.b, t.se, t.stat, t.p].forEach((v, j) => near(v, g.paralelo.eq[i][k][j]))))
    near(r.total!.b, g.paralelo.total[0]); near(r.total!.se, g.paralelo.total[1])
    effects([...r.routes.flatMap((x) => x.effects), ...r.indirect!], g.paralelo.ind)
    // Direto e indireto somam o total.
    near(r.direct[0].b + r.indirect![0].value, r.total!.b)
  })
  it('mediadores em sequência', () => {
    const r = run({ ...base, mediators: ['m1', 'm2'] }, { order: 'serial' })
    expect(r.routes.map((x) => x.via)).toEqual([['m1'], ['m2'], ['m1', 'm2']])
    effects([...r.routes.flatMap((x) => x.effects), ...r.indirect!], g.serie)
  })
  it.each([['first', 'primeiro'], ['second', 'segundo']] as const)('mediação moderada (%s)', (where, key) => {
    const r = run({ ...base, mediators: ['m1'], moderator: ['w'] }, { where })
    effects([...r.routes[0].effects, r.routes[0].index!], g[key])
  })
  it('moderação simples: efeitos condicionais e Johnson-Neyman', () => {
    const r = run({ ...base, mediators: [], moderator: ['w'] }, { where: 'first' })
    r.equations[0].terms.forEach((t, k) => [t.b, t.se, t.stat, t.p].forEach((v, j) => near(v, g.moderacao.eq[k][j])))
    r.direct.forEach((e, i) => [e.b, e.se, e.p].forEach((v, k) => near(v, g.moderacao.ef[i][k])))
    const jn = [g.moderacao.jn].flat()
    expect(r.region!.limits).toHaveLength(jn.length)
    r.region!.limits.forEach((v, i) => near(v, jn[i]))
    near(r.region!.share, g.moderacao.sig)
    r.lines![0].lines.forEach((l, i) => expect(Math.sign(l.high - l.low)).toBe(Math.sign(r.direct[i].b)))
  })
  it('moderador de duas categorias é lido em cada uma', () => {
    const r = run({ ...base, mediators: [], moderator: ['g'] })
    expect(r.probes.map((p) => p.name)).toEqual(['1', '2'])
    r.direct.forEach((e, i) => near(e.b, g.binario[i]))
  })
})

describe('mediação e moderação como o usuário as vê', () => {
  const d = g.data
  const dataset: Dataset = {
    revision: 'r1', name: 'corp', rows: d.x.length, missingCodes: [],
    columns: [
      ...(['x', 'm1', 'm2', 'y', 'w'] as const).map((k) => ({ name: `${k} (nota)`, kind: 'number' as const, values: d[k] })),
      { name: 'tipo', kind: 'text', values: d.g.map((v: number) => (v === 1 ? 'pré' : 'pós')) },
      { name: 'região', kind: 'number', values: d.g.map((_: number, i: number) => (i * 7) % 3) },
    ],
  }
  const [X, M1, M2, Y, W] = ['x', 'm1', 'm2', 'y', 'w'].map((k) => `${k} (nota)`)
  const make = (uid: string, roles: Record<string, string[]>, extra = {}): DataRun => {
    const options = { ...dataDefinition('process', (pt) => pt).defaults, samples: 60, ...extra, roles: { predictor: [X], outcome: [Y], mediators: [], moderator: [], controls: [], ...roles } }
    const { variables, data } = gather(dataset, options)
    const o = { ...options, variables } as never
    return { uid, id: 'process', key: dataKey(dataset, 'process', options), options, value: mediation.finish(null as never, data, o, mediation.chunk(null as never, data, o, 1, mediation.total(o))) }
  }
  const runs = [
    make('a', { mediators: [M1, M2], controls: ['tipo', 'região'] }, { categorical: ['região'] }),
    make('b', { mediators: [M1, M2] }, { order: 'serial' }),
    make('c', { moderator: [W] }),
    make('d', { moderator: ['tipo'], mediators: [M1] }, { where: 'direct' }),
    make('e', { moderator: [W], mediators: [M1, M2] }, { where: 'first' }),
    make('f', { moderator: ['tipo'], mediators: [M1, M2] }, { where: 'second', order: 'serial' }),
    make('g', { predictor: ['tipo'], moderator: [W], mediators: [M1] }, { where: 'second' }),
  ]
  it('os textos saem inteiros nos dois idiomas e nas combinações', () => {
    for (const t of [(pt: string) => pt, (_: string, en: string) => en]) {
      const { sections, missing } = dataReport(runs, dataset, t)
      expect(missing).toEqual([])
      expect(sections).toHaveLength(runs.length)
      expect(JSON.stringify(sections)).not.toMatch(/undefined|NaN/)
    }
  })
  it('a janela explica o que falta em vez de deixar errar', () => {
    const plan = dataDefinition('process', (pt) => pt).plan!
    const ask = (roles: Record<string, string[]>) => plan({ roles: { predictor: [X], outcome: [Y], mediators: [], moderator: [], ...roles }, order: 'serial', where: 'first' }, dataset)
    expect(ask({})).toMatchObject({ blocked: true })
    expect(ask({ mediators: [M1, M2] })!.text).toBe(`Mediação: ${X} → ${M1} → ${M2} → ${Y}.`)
    expect(ask({ mediators: [M1], moderator: ['tipo'] })!.text).toContain(`tipo pode mudar o efeito de ${X} em ${M1}`)
  })
  it('o script R roda e repete os efeitos indiretos, inclusive as faixas', { timeout: 60_000 }, () => {
    const dir = mkdtempSync(join(tmpdir(), 'plsweb-r-'))
    try {
      writeFileSync(join(dir, 'dados_completos.csv'), allData(dataset))
      writeFileSync(join(dir, 'm.R'), dataScript(runs, dataset, (pt) => pt).replace(/^print\(efeitos\)$/gm, 'cat("E:", format(c(t(efeitos)), digits = 14), "\\n")'))
      const out = spawnSync('Rscript', ['m.R'], { cwd: dir, encoding: 'utf8' })
      expect(out.status, out.stderr).toBe(0)
      const rows = [...out.stdout.matchAll(/^E: (.*)$/gm)].map((x) => x[1].trim().split(/\s+/).map(Number))
      const mediated = runs.map((r) => r.value as Process).filter((r) => r.routes.length)
      expect(rows).toHaveLength(mediated.length)
      mediated.forEach((r, i) => {
        const mine = r.routes.flatMap((k) => [...k.effects, ...(k.index ? [k.index] : [])]).flatMap((e) => [e.value, e.low, e.high])
        expect(rows[i], String(i)).toHaveLength(mine.length)
        mine.forEach((v, k) => near(v, rows[i][k], `${i} ${k}`))
      })
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
