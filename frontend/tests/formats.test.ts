import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { strFromU8, unzipSync } from 'fflate'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { EngineData, EngineSpec } from '../src/contract/engine.ts'
import { exactFit } from '../src/analyses/exactFit.ts'
import { bootstrapChunk, bootstrapOriginal } from '../src/core/bootstrap.ts'
import { constructScores, estimate } from '../src/core/estimate.ts'
import { predict } from '../src/core/predict.ts'
import { buildSummary } from '../src/core/summary.ts'
import { examples, openExample } from '../src/data/examples.ts'
import { translator, type Lang } from '../src/i18n.ts'
import { toEngine } from '../src/model/toEngine.ts'
import { defaultSettings } from '../src/model/types.ts'
import { buildReport } from '../src/report/build.ts'
import { reportFacts } from '../src/report/facts.ts'
import { toCsvZip, toJson, toLatex } from '../src/report/formats.ts'
import { cellText } from '../src/report/render.ts'
import type { Section } from '../src/report/types.ts'
import { toDocx } from '../src/report/word.ts'
import type { Results } from '../src/state/analysis.ts'

vi.stubGlobal('document', { baseURI: 'http://teste/' })
vi.stubGlobal('fetch', async (u: URL) => new Response(readFileSync(new URL(`../public${u.pathname}`, import.meta.url))))

/** Com PLSWEB_SAIDA, grava os arquivos para abrir em outros programas. */
const folder = process.env.PLSWEB_SAIDA
const save = (name: string, v: Uint8Array | string) => {
  if (!folder) return
  mkdirSync(folder, { recursive: true })
  writeFileSync(`${folder}/${name}`, v)
}
const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0))

async function report(example: number, lang: Lang, full = true, which = 0): Promise<Section[]> {
  const project = await openExample(examples[example], lang)
  const model = project.models[which]
  const input = toEngine(model, project.dataset!, project.settings)
  const { spec, data } = input
  const o = { samples: 100, seed: 123 }
  const { layout, original } = bootstrapOriginal(spec, data)
  const results: Results = {
    input, estimate: estimate(spec, data), failure: null, staleBootstrap: false, stalePrediction: false,
    bootstrap: full ? buildSummary('core', spec, layout, original, bootstrapChunk(spec, data, 123, 1, 100), { ...o, alpha: 0.05, tails: 2 }) : null,
    prediction: full ? predict(spec, data, { folds: 10, reps: 1, seed: 1, technique: 'direct' }) : null,
    analyses: full ? { exactFit: exactFit.finish(spec, data, o, exactFit.chunk(spec, data, o, 1, 100)) } : {},
  }
  return buildReport({ model, facts: reportFacts(model, project.dataset!, input), settings: project.settings, results, lang }).sections
}
const paragraphs = (s: Section[]) => s.find((x) => x.id === 'writeup')!.text!.flatMap((x) => x.text.map((r) => r.map((i) => i.text).join('')))

describe('constructo de ordem superior', () => {
  it.each(['pt', 'en'] as const)('as dimensões têm tabela própria e entram no texto (%s)', async (lang) => {
    const sections = await report(0, lang, true, 2)
    const d = sections.find((s) => s.id === 'dimensions')!
    expect(d.tables[0].rows.map((r) => r.head)).toEqual(['comp_1', 'comp_2', 'comp_3', 'like_1', 'like_2', 'like_3'])
    expect(sections.find((s) => s.id === 'loadings')!.tables[0].rows.map((r) => r.head).slice(0, 2)).toEqual(['COMP', 'LIKE'])
    // Cada carga aparece com o próprio constructo, inclusive a da dimensão no constructo mais amplo.
    const heads = sections.find((s) => s.id === 'boot-measurement')!.tables[0].rows.map((r) => r.head)
    expect(heads).toEqual(expect.arrayContaining(['COMP (REPU)', 'comp_1 (COMP)', 'cusa (CUSA)']))
    const text = paragraphs(sections).join('\n')
    expect(text).toContain(lang === 'pt' ? 'REPU (COMP e LIKE)' : 'REPU (COMP and LIKE)')
    expect(JSON.stringify([sections.map((s) => [s.title, s.lead, s.tables, s.advice]), text])).not.toMatch(/undefined|NaN|"c\d+"|\bx\d+\b/)
    save(`superior-${lang}.txt`, text)
  })
})

describe('texto dos resultados', () => {
  it.each(examples.flatMap((e, i) => (e.onData ? [] : (['pt', 'en'] as const).map((l) => [i, l] as const))))('exemplo %i em %s: cada número do texto está em uma tabela', async (i, lang) => {
    const sections = await report(i, lang)
    const known = new Set(sections.flatMap((s) => s.tables.flatMap((tb) => tb.rows.flatMap((r) => r.cells.map((c) => cellText(c, lang))))))
    // O R² aparece como porcentagem no texto.
    const t = translator(lang)
    const r2 = new Set(sections.find((s) => s.id === 'r2')!.tables[0].rows.map((r) => ((r.cells[0].v as number) * 100).toFixed(1).replace('.', t(',', '.'))))
    const cutoffs = new Set(['0.70', '0.50', '0.708', '0.85', '0.90', '0.08'].map((s) => s.replace('.', t(',', '.'))))
    const text = paragraphs(sections).slice(1).join('\n')
    save(`texto-${i}-${lang}.txt`, paragraphs(sections).join('\n\n'))
    const numbers = [...text.matchAll(/([−-]?\d*[.,]\d+)(%?)/g)].map((m) => ({ v: m[1], percent: m[2] === '%' }))
    expect(numbers.length).toBeGreaterThan(10)
    for (const { v, percent } of numbers) {
      const s = v.startsWith('.') ? `0${v}` : v
      const ok = percent ? r2.has(s) : known.has(s) || cutoffs.has(s) || known.has(`< ${s}`)
      expect(ok, `${v} não aparece nas tabelas`).toBe(true)
    }
    expect(text).not.toMatch(/undefined|NaN|null/)
  }, 30_000)
  it('sem bootstrapping, traz só os coeficientes', async () => {
    const text = paragraphs(await report(0, 'pt', false)).join('\n')
    expect(text).toContain('Os coeficientes de caminho foram')
    expect(text).not.toContain('significativ')
  })
})

describe('outros formatos', () => {
  let sections: Section[]
  const t = translator('pt')
  beforeEach(async () => { sections ??= await report(0, 'pt') }, 30_000)
  it('Word: XML bem formado, todas as tabelas e autoria só de quem preencheu a capa', () => {
    const bytes = toDocx({ title: 'Modelo & teste <1>', subtitle: 's', author: '', sections, figure: { png: PNG, width: 800, height: 500 }, lang: 'pt', t })
    save('relatorio.docx', bytes)
    const z = unzipSync(bytes)
    const doc = strFromU8(z['word/document.xml'])
    expect(doc.match(/<w:tbl>/g)).toHaveLength(sections.reduce((n, s) => n + s.tables.length, 0))
    expect(doc).not.toMatch(/<1>|undefined/)
    expect(strFromU8(z['docProps/core.xml'])).not.toContain('dc:creator')
  })
  it('LaTeX: ambientes fechados e símbolos escapados', () => {
    const s = toLatex(sections, 'A_b & 100%', 'pt')
    save('relatorio.tex', s)
    for (const e of ['table', 'tabular', 'adjustbox', 'document']) expect(s.split(`\\begin{${e}}`).length).toBe(s.split(`\\end{${e}}`).length)
    expect(s).toContain('\\title{A\\_b \\& 100\\%}')
    // O que sobrar fora do ASCII e do português quebraria a compilação.
    expect([...new Set(s.replace(/[\u0000-\u00ff“”‘’…]/g, ''))]).toEqual([]) // eslint-disable-line no-control-regex
  })
  it('CSV e JSON guardam os números sem arredondar', () => {
    const files = unzipSync(toCsvZip(sections, 'pt'))
    save('tabelas.zip', toCsvZip(sections, 'pt'))
    const paths = Object.entries(files).find(([k]) => k.includes('Coeficientes de caminho'))!
    const v = sections.find((s) => s.id === 'paths')!.tables[0].rows[0].cells.find((c) => c.v !== null)!.v as number
    expect(strFromU8(paths[1])).toContain(String(v).replace('.', ','))
    expect(toJson(sections, 'M', t)).toContain(String(v))
  })
})

describe('relatório de ordem superior em outros desenhos', () => {
  const cases = JSON.parse(readFileSync(new URL('./golden/_ordem.json', import.meta.url), 'utf8')) as { name: string; spec: EngineSpec; data: EngineData }[]
  const build = (spec: EngineSpec, data: EngineData) => {
    const input = { key: '', spec, data, label: {}, constructId: {}, itemId: {}, pathPair: {}, moderationPair: {} }
    const results: Results = { input, estimate: estimate(spec, data), failure: null, staleBootstrap: false, stalePrediction: false, bootstrap: null, prediction: predict(spec, data, { folds: 5, reps: 1, seed: 7, technique: 'direct' }), analyses: {} } as unknown as Results
    const model = { id: 'm', name: 'Teste', notes: [], constructs: [], paths: [], moderations: [] }
    const facts = { data: 'd', rows: 100, lost: 0, products: spec.interactions.length ? Object.fromEntries(constructScores(spec, data).products) : {} }
    return JSON.stringify(buildReport({ model, facts, settings: defaultSettings, results, lang: 'pt' }).sections)
  }
  it.each(cases.map((c) => [c.name, c] as const))('%s', (_, c) => {
    const text = build(c.spec, c.data)
    expect(text).toContain('"dimensions"')
    expect(text).not.toMatch(/NaN|undefined|Infinity| 0 de 0 /)
  })
  it('só o constructo de ordem superior é explicado', () => {
    const c = cases.find((k) => k.spec.constructs.some((x) => x.items.some((i) => k.spec.dimensions!.some((d) => d.id === i)) && k.spec.paths.some(([, to]) => to === x.id)))!
    const own = new Set(c.spec.dimensions!.map((d) => d.id))
    const high = c.spec.constructs.find((x) => x.items.some((i) => own.has(i)) && c.spec.paths.some(([, to]) => to === x.id))!
    const from = c.spec.paths.filter(([a, to]) => to === high.id && !c.spec.constructs.find((x) => x.id === a)!.items.some((i) => own.has(i))).map(([a]) => a)
    const spec = { ...c.spec, constructs: c.spec.constructs.filter((x) => x === high || from.includes(x.id)), paths: from.map((a) => [a, high.id] as [string, string]), interactions: [], dimensions: c.spec.dimensions!.filter((d) => high.items.includes(d.id)) }
    const text = build(spec, c.data)
    expect(text).toContain('o Q²predict foi de')
    expect(text).not.toMatch(/NaN|undefined|0 de 0/)
  })
})
