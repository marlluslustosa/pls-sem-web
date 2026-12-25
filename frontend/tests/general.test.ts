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
  ['canonical', { first: ['csor_1', 'csor_2'], second: ['qual_1', 'qual_2', 'qual_3'] }],
  ['agreement', { raters: ['comp_1', 'comp_2'] }], ['agreement', { raters: ['comp_1', 'comp_2', 'comp_3'] }], ['agreement', { raters: ['comp_1', 'comp_2'] }, { scale: 'order' }], ['agreement', { raters: ['nota A', 'nota B'] }, { scale: 'category' }], ['agreement', { raters: ['comp_1', 'comp_2', 'comp_3'] }, { scale: 'category' }],
  ['roc', { outcome: ['sexo'], tests: ['cusa', 'comp_1'] }], ['roc', { outcome: ['nota A'], tests: ['cusa'] }, { target: 'first' }],
  ['survival', { time: ['tempo'], event: ['status'], group: ['genero'], covariates: ['idade'] }], ['survival', { time: ['tempo'], event: ['status'], group: [], covariates: [] }],
  ['series', { value: ['ar'] }, { period: 12 }], ['series', { value: ['efeito'] }],
  ['meta', { effect: ['efeito'], precision: ['erro'], study: [] }], ['meta', { effect: ['r'], precision: ['pessoas'], study: ['estudo'] }, { kind: 'r' }],
  ['regression', { outcome: ['cusa'], predictors: ['comp_1', 'like_1'], controls: ['sexo'] }], ['regression', { outcome: ['cusa'], predictors: ['comp_1', 'like_1'], controls: [] }],
]
const runs: DataRun[] = cases.map(([id, roles, more], i) => {
  const options = { ...dataDefinition(id, (pt) => pt).defaults, roles, ...more }
  const { variables, data } = gather(dataset, options)
  const f = anyCompute(id) as unknown as { total(o: unknown): number; chunk(s: null, d: unknown, o: unknown, a: number, b: number): Float64Array; finish(s: null, d: unknown, o: unknown, r: Float64Array): unknown }
  const full = { ...options, variables }
  const total = f.total(full)
  return { uid: `r${i}`, id, key: dataKey(dataset, id, options), options, value: f.finish(null, data, full, total ? f.chunk(null, data, full, 0, total) : new Float64Array()) }
})

describe('análises estatísticas gerais, como o usuário as vê', () => {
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
  it.skipIf(!hasR)('o script R de todas roda do começo ao fim', { timeout: 120_000 }, () => {
    const dir = mkdtempSync(join(tmpdir(), 'plsweb-r-'))
    try {
      writeFileSync(join(dir, 'dados_completos.csv'), allData(dataset))
      writeFileSync(join(dir, 'm.R'), dataScript(runs, dataset, (pt) => pt))
      if (process.env.GUARDA_R) for (const f of ['m.R', 'dados_completos.csv']) writeFileSync(join(process.env.GUARDA_R, f), readFileSync(join(dir, f)))
      const r = spawnSync('Rscript', ['m.R'], { cwd: dir, encoding: 'utf8', timeout: 110_000 })
      expect(r.status, r.stderr.slice(-800)).toBe(0)
      expect(r.stderr).not.toMatch(/^Err/m)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
})
