import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Dataset } from '../src/model/types.ts'
import { projectSchema } from '../src/state/project.ts'
import { allData, dataKey, gather } from '../src/stats/columns.ts'
import { anyCompute, dataAnalysisIds, type DataAnalysisId, type DataRun } from '../src/stats/compute.ts'
import { dataDefinition, dataReport, dataScript } from '../src/stats/index.ts'

const read = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'))
const [one, two] = [read('./golden/_estatistica.json'), read('./golden/_estatistica2.json')]
const long = read('./golden/_longitudinal.json')
const N = 180
type V = (string | number | null)[]
const fit = (v: V): V => Array.from({ length: N }, (_, i) => v[i] ?? null)
const number = (name: string, values: V) => ({ name, kind: 'number' as const, values: fit(values) as (number | null)[] })
const text = (name: string, values: V) => ({ name, kind: 'text' as const, values: fit(values) as (string | null)[] })
const d: Record<string, V> = one.data
const dataset: Dataset = {
  revision: 'r1', name: 'geral', rows: N, missingCodes: [-99],
  columns: [
    ...Object.entries(d).map(([k, v]) => number(k, v)),
    text('cidade "A"', d.serviceprovider.map((v) => ['Belém', 'Recife', 'São Paulo', 'Rio'][Number(v) - 1])), text('sexo', d.servicetype.map((v) => (v === 1 ? 'não' : 'sim'))),
    ...['qual_1', 'qual_2', 'qual_3', 'csor_1', 'csor_2', 'csor_3', 'attr_1', 'attr_2'].map((k) => number(k, two.fa.data[k])),
    ...[1, 2, 3, 4].map((k) => number(`sim ${k}`, [...two.fa.data[['qual_1', 'qual_2', 'csor_1', 'csor_2'][k - 1]]].map((v: number) => (v > 4 ? 1 : 0)))),
    ...[1, 2, 3, 4].map((k) => number(`par ${[1, 2, 4, 7][k - 1]} r`, long.painel_dados[`y${k}`].slice(0, 180).map((v: number, i: number) => Math.min(6, Math.max(0, Math.round(v + (k === 2 && i % 3 === 1 ? 2 : 0))))))),
    text('trio', Array.from({ length: 180 }, (_, i) => ['Norte', 'Sul', 'Leste'][i % 3])),
    number('turma', Array.from({ length: 180 }, (_, i) => (i * 7) % 15)),
    text('turma B', Array.from({ length: 180 }, (_, i) => `Turma ${String.fromCharCode(65 + ((i * 7) % 12))}`)),
    ...[1, 2, 3, 4].flatMap((k) => [number(`onda ${[1, 2, 4, 7][k - 1]}`, long.painel_dados[`x${k}`].slice(0, 180)), number(`par ${[1, 2, 4, 7][k - 1]}`, long.painel_dados[`y${k}`].slice(0, 180))]),
    number('ar', two.air.x), number('r', two.metar.r), number('pessoas', two.metar.n), text('estudo', two.metar.r.map((_: number, i: number) => `Estudo ${i + 1}`)),
    number('efeito', two.meta.y), number('erro', two.meta.v.map(Math.sqrt)),
    number('tempo', two.surv.data.time), number('status', two.surv.data.status), number('genero', two.surv.data.sex), number('idade', two.surv.data.age),
    text('nota A', d.comp_1.map((v) => (v === null ? null : Number(v) > 5 ? 'alta' : 'baixa'))), text('nota B', d.comp_2.map((v) => (v === null ? null : Number(v) > 5 ? 'alta' : 'baixa'))),
  ],
}
const cases: [DataAnalysisId, Record<string, string[]>, object?][] = [
  ['reliability', { items: ['qual_1', 'qual_2', 'qual_3'] }], ['reliability', { items: ['qual_1', 'qual_2'] }],
  ['factor', { items: ['qual_1', 'qual_2', 'qual_3', 'csor_1', 'csor_2', 'csor_3', 'attr_1', 'attr_2'] }, { factors: 2, samples: 20 }], ['factor', { items: ['qual_1', 'qual_2', 'qual_3'] }, { samples: 20 }],
  ['compare', { outcomes: ['cusa', 'like_1'], group: ['sexo'] }], ['compare', { outcomes: ['cusa'], group: ['cidade "A"'], second: [], covariates: [] }], ['compare', { outcomes: ['cusa'], group: ['cidade "A"'], second: ['sexo'], covariates: ['comp_1'] }],
  ['repeated', { measures: ['comp_1', 'comp_2'], group: [] }], ['repeated', { measures: ['comp_1', 'comp_2', 'comp_3'], group: ['sexo'] }],
  ['crosstab', { row: ['cidade "A"'], column: ['sexo'] }], ['crosstab', { row: ['sexo'], column: ['nota A'] }], ['crosstab', { row: ['cidade "A"'], column: ['cusa'] }],
  ['discriminant', { group: ['cidade "A"'], predictors: ['cusa', 'comp_1', 'like_1'] }], ['discriminant', { group: ['sexo'], predictors: ['cusa'] }],
  ['relate', { columns: ['cusa', 'comp_1', 'like_1'], controls: [] }], ['relate', { columns: ['cusa', 'comp_1'], controls: ['like_1'] }, { method: 'spearman' }], ['relate', { columns: ['cusa', 'comp_1'], controls: [] }, { method: 'kendall' }],
  ['network', { items: ['qual_1', 'qual_2', 'qual_3', 'csor_1', 'csor_2', 'csor_3', 'attr_1', 'attr_2'] }, { samples: 30, blocks: Object.fromEntries(['qual_1', 'qual_2', 'qual_3', 'csor_1', 'csor_2', 'csor_3', 'attr_1', 'attr_2'].map((k) => [k, k.slice(0, 4)])) }], ['network', { items: ['sim 1', 'sim 2', 'sim 3', 'sim 4'] }, { samples: 30 }], ['network', { items: ['comp_1', 'comp_2', 'comp_3'] }, { samples: 30, search: 'strict', method: 'polychoric' }],
  ['networks', { items: ['qual_1', 'qual_2', 'qual_3', 'csor_1'], group: ['sexo'] }, { samples: 30 }], ['networks', { items: ['comp_1', 'comp_2', 'comp_3'], group: ['sexo'] }, { samples: 30, method: 'spearman', search: 'explore' }],
  ['multilevel', { outcome: ['cusa'], group: ['turma'], predictors: ['comp_1', 'genero'], slopes: ['like_1'] }], ['multilevel', { outcome: ['cusa'], group: ['turma'], predictors: ['comp_1'], slopes: [] }, { split: 'yes' }], ['multilevel', { outcome: ['cusa'], group: ['turma'], predictors: [], slopes: [] }],
  ['multilevel', { outcome: ['like_1'], group: ['turma B'], predictors: ['cidade "A"'], slopes: [] }],
  ['growth', { waves: ['onda 1', 'onda 2', 'onda 4', 'onda 7'], covariates: ['cusa'] }, { spacing: 'names' }], ['growth', { waves: ['onda 1', 'onda 2', 'onda 4'], covariates: [] }], ['growth', { waves: ['onda 1', 'onda 2', 'onda 4', 'onda 7'], covariates: [] }, { shape: 'curve' }],
  ['panel', { x: ['onda 1', 'onda 2', 'onda 4', 'onda 7'], y: ['par 1', 'par 2', 'par 4', 'par 7'] }], ['panel', { x: ['onda 1', 'onda 2'], y: ['par 1', 'par 2'] }],
  ['stability', { first: ['qual_1', 'qual_2', 'qual_3'], second: ['csor_1', 'csor_2', 'csor_3'], third: [], fourth: [] }],
  ['types', { items: ['qual_1', 'qual_2', 'qual_3', 'csor_1', 'csor_2'] }, { samples: 20 }], ['types', { items: ['qual_1', 'qual_2', 'qual_3'] }, { samples: 20, classes: '3', spread: 'own' }], ['types', { items: ['cidade "A"', 'sexo', 'nota A', 'nota B'] }, { samples: 20 }], ['types', { items: ['sim 1', 'sim 2', 'sim 3', 'sim 4'] }, { samples: 20, categorical: ['sim 1', 'sim 2', 'sim 3', 'sim 4'], classes: '2' }],
  ['items', { items: ['qual_1', 'qual_2', 'qual_3', 'csor_1', 'csor_2'] }], ['items', { items: ['sim 1', 'sim 2', 'sim 3', 'sim 4'] }],
  ['dif', { items: ['comp_1', 'comp_2', 'comp_3', 'like_1'], group: ['servicetype'] }], ['dif', { items: ['qual_1', 'qual_2', 'qual_3', 'csor_1', 'csor_2'], group: ['sexo'] }], ['dif', { items: ['par 1 r', 'par 2 r', 'par 4 r', 'par 7 r'], group: ['trio'] }], ['dif', { items: ['sim 1', 'sim 2', 'sim 3', 'sim 4'], group: ['sexo'] }],
  ['compare', { outcomes: ['cusa'], group: ['trio'] }, { order: 'up' }], ['compare', { outcomes: ['par 2 r'], group: ['trio'] }, { order: 'down' }],
  ['surface', { outcome: ['cusa'], first: ['comp_1'], second: ['like_1'], covariates: ['sexo'] }], ['surface', { outcome: ['par 7'], first: ['onda 1'], second: ['onda 2'] }],
  ['dyads', { outcomeA: ['par 2'], outcomeB: ['onda 2'], predictorA: ['par 1'], predictorB: ['onda 1'] }], ['dyads', { outcomeA: ['par 2'], outcomeB: ['par 4'], predictorA: ['onda 2'], predictorB: ['onda 4'] }, { roles2: 'same' }],
  ['causal', { outcome: ['cusa'], treatment: ['sexo'], covariates: ['comp_1', 'cidade "A"', 'like_1'] }], ['causal', { outcome: ['like_1'], treatment: ['genero'], covariates: ['idade'] }, { target: 'first' }],
  ['did', { treatment: ['sexo'], before: ['onda 1', 'onda 2'], after: ['onda 4', 'onda 7'], covariates: ['cidade "A"'] }], ['did', { treatment: ['sexo'], before: ['onda 1'], after: ['onda 2'], covariates: [] }],
  ['canonical', { first: ['csor_1', 'csor_2'], second: ['qual_1', 'qual_2', 'qual_3'] }],
  ['agreement', { raters: ['comp_1', 'comp_2'] }], ['agreement', { raters: ['comp_1', 'comp_2', 'comp_3'] }], ['agreement', { raters: ['comp_1', 'comp_2'] }, { scale: 'order' }], ['agreement', { raters: ['nota A', 'nota B'] }, { scale: 'category' }], ['agreement', { raters: ['comp_1', 'comp_2', 'comp_3'] }, { scale: 'category' }],
  ['roc', { outcome: ['sexo'], tests: ['cusa', 'comp_1'] }], ['roc', { outcome: ['nota A'], tests: ['cusa'] }, { target: 'first' }],
  ['survival', { time: ['tempo'], event: ['status'], group: ['genero'], covariates: ['idade'] }], ['survival', { time: ['tempo'], event: ['status'], group: [], covariates: [] }],
  ['series', { value: ['ar'] }, { period: 12 }], ['series', { value: ['efeito'] }],
  ['meta', { effect: ['efeito'], precision: ['erro'], study: [] }], ['meta', { effect: ['r'], precision: ['pessoas'], study: ['estudo'] }, { kind: 'r' }],
  ['regression', { outcome: ['cusa'], predictors: ['comp_1', 'like_1'], controls: ['sexo'] }], ['regression', { outcome: ['cusa'], predictors: ['comp_1', 'like_1'], controls: [] }],
]
interface Runner { total(o: unknown): number; chunk(s: null, d: unknown, o: unknown, a: number, b: number): Float64Array; finish(s: null, d: unknown, o: unknown, r: Float64Array): unknown }
/** Como o navegador: linhas de 1 ao total, em blocos com as duas pontas incluídas. */
const inBlocks = (f: Runner, data: unknown, o: unknown, total: number, size = 7) =>
  Float64Array.from(Array.from({ length: Math.ceil(total / size) }, (_, k) => [...f.chunk(null, data, o, k * size + 1, Math.min(total, (k + 1) * size))]).flat())
const runs: DataRun[] = cases.map(([id, roles, more], i) => {
  const options = { ...dataDefinition(id, (pt) => pt).defaults, roles, ...more }
  const { variables, data } = gather(dataset, options)
  const f = anyCompute(id) as unknown as Runner
  const full = { ...options, variables }
  const total = f.total(full)
  return { uid: `r${i}`, id, key: dataKey(dataset, id, options), options, value: f.finish(null, data, full, total ? inBlocks(f, data, full, total) : new Float64Array()) }
})

describe('análises estatísticas gerais, como o usuário as vê', () => {
  it('dividir o trabalho em blocos, como o navegador faz, não perde nem desloca linhas', () => {
    let repeated = 0
    for (const { id, options } of runs) {
      const { variables, data } = gather(dataset, options)
      const [f, full] = [anyCompute(id as never) as unknown as Runner, { ...options, variables }]
      const total = f.total(full)
      if (total < 2) continue
      repeated++
      const whole = f.chunk(null, data, full, 1, total)
      expect(whole.length % total, id).toBe(0)
      expect(inBlocks(f, data, full, total), id).toEqual(whole)
    }
    expect(repeated).toBeGreaterThan(5)
  })
  it('todas têm tema, pergunta própria, plano sem bloqueio e texto inteiro nos dois idiomas', () => {
    for (const t of [(pt: string) => pt, (_: string, en: string) => en]) {
      expect(new Set(dataAnalysisIds.map((id) => dataDefinition(id, t).question)).size).toBe(dataAnalysisIds.length)
      const { sections, missing } = dataReport(runs, dataset, t)
      expect(missing).toEqual([])
      expect(JSON.stringify(sections)).not.toMatch(/undefined|NaN|\[object/)
      for (const s of sections) for (const x of s.tables) for (const r of x.rows) expect(r.cells.length, `${s.title}: ${x.title}`).toBe(x.columns.length)
      for (const r of runs) expect(dataDefinition(r.id as DataAnalysisId, t).plan?.(r.options, dataset)?.blocked, r.id).toBeFalsy()
    }
    if (process.env.GUARDA_R) writeFileSync(join(process.env.GUARDA_R, 'tela.txt'), dataReport(runs, dataset, (pt) => pt).sections.map((x) => [`## ${x.title}`, x.lead, ...x.tables.flatMap((y) => [`# ${y.title}`, ['', ...y.columns].join(' | '), ...y.rows.map((r) => [r.head, ...r.cells.map((c) => (typeof c.v === 'number' ? Number(c.v.toFixed(4)) : c.v ?? '–'))].join(' | ')), y.note ?? '']), ...(x.advice ?? []).map((a) => `* ${typeof a === 'string' ? a : JSON.stringify(a)}`)].join('\n')).join('\n\n'))
    expect(new Set(runs.map((r) => r.id)).size).toBe(dataAnalysisIds.length - 2)
  })
  it('todo resultado resiste a salvar e abrir', () => {
    const back = projectSchema.shape.dataRuns.parse(JSON.parse(JSON.stringify(runs))) as DataRun[]
    expect(JSON.stringify(dataReport(back, dataset, (pt) => pt).sections)).toBe(JSON.stringify(dataReport(runs, dataset, (pt) => pt).sections))
    expect(back.map((r) => dataKey(dataset, r.id, r.options))).toEqual(runs.map((r) => dataKey(dataset, r.id, r.options)))
    expect(back.map((r) => r.value)).toEqual(runs.map((r) => JSON.parse(JSON.stringify(r.value))))
  })
  it('entradas ruins viram aviso antes do cálculo', () => {
    const plan = (id: DataAnalysisId, o: object) => dataDefinition(id, (pt) => pt).plan!({ ...dataDefinition(id, (pt) => pt).defaults, ...o } as never, dataset)
    expect(plan('roc', { roles: { outcome: ['cidade "A"'], tests: ['cusa'] } })!.blocked).toBe(true)
    expect(plan('meta', { kind: 'r', roles: { effect: ['cusa'], precision: ['pessoas'] } })!.blocked).toBe(true)
    expect(plan('agreement', { scale: 'category', roles: { raters: ['tempo', 'idade'] } })!.blocked).toBe(true)
    expect(plan('relate', { method: 'kendall', roles: { columns: ['cusa', 'comp_1'], controls: ['like_1'] } })!.blocked).toBe(true)
  })
  const hasR = spawnSync('Rscript', ['-e', 'library(MASS);library(survival)']).status === 0
  it.skipIf(!hasR)('o script R de todas roda do começo ao fim', { timeout: 240_000 }, () => {
    const dir = mkdtempSync(join(tmpdir(), 'plsweb-r-'))
    try {
      writeFileSync(join(dir, 'dados_completos.csv'), allData(dataset))
      writeFileSync(join(dir, 'm.R'), dataScript(runs, dataset, (pt) => pt))
      if (process.env.GUARDA_R) for (const f of ['m.R', 'dados_completos.csv']) writeFileSync(join(process.env.GUARDA_R, f), readFileSync(join(dir, f)))
      const r = spawnSync('Rscript', ['m.R'], { cwd: dir, encoding: 'utf8', timeout: 230_000 })
      expect(r.status, r.stderr.slice(-800)).toBe(0)
      expect(r.stderr).not.toMatch(/^Err/m)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
})
