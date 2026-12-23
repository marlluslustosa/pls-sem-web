import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.stubGlobal('document', { baseURI: 'http://teste/', addEventListener: () => {}, removeEventListener: () => {} })
vi.stubGlobal('fetch', async (u: URL) => new Response(readFileSync(new URL(`../public${u.pathname}`, import.meta.url))))
const { recordOpen, record, snapshot, startRecorder } = await import('../src/audit/record.ts')
const { bootstrapChunk, bootstrapOriginal } = await import('../src/core/bootstrap.ts')
const { estimate } = await import('../src/core/estimate.ts')
const { predict } = await import('../src/core/predict.ts')
const { buildSummary } = await import('../src/core/summary.ts')
const { examples, openExample } = await import('../src/data/examples.ts')
const { buildDocument } = await import('../src/document/build.ts')
const { flat } = await import('../src/document/blocks.ts')
const { toEngine } = await import('../src/model/toEngine.ts')
const { currentModel, useProject } = await import('../src/state/project.ts')
import type { Block, Doc } from '../src/document/blocks.ts'
import type { Results } from '../src/state/analysis.ts'

const s = useProject.getState
const project = () => s().project!
const compute = (o: { boot?: boolean; pred?: boolean } = {}): Results => {
  const input = toEngine(currentModel()!, project().dataset!, project().settings)
  const { spec, data } = input
  const e = estimate(spec, data)
  const opt = { samples: 60, seed: 123, alpha: 0.05, tails: 2 as const }
  const p = { folds: 10, reps: 1, seed: 1, technique: 'direct' as const }
  const { layout, original } = bootstrapOriginal(spec, data)
  return {
    input, estimate: e, failure: null, staleBootstrap: false, stalePrediction: false,
    bootstrap: o.boot ? buildSummary('core', spec, layout, original, bootstrapChunk(spec, data, 123, 1, 60), opt) : null,
    prediction: o.pred ? predict(spec, data, p) : null,
  }
}
const see = (id: string, r = compute()) => record({ kind: 'section', id, title: id, ...snapshot(r)! })
const calculate = () => record({ kind: 'estimate', snap: snapshot(compute())!.snap, engine: 'core', version: '1.0' })
const bootstrap = () => {
  const at = snapshot(compute({ boot: true }))!
  record({ kind: 'bootstrap', snap: at.snap, result: at.boot! })
}
const document_ = (lang: 'pt' | 'en' = 'pt'): Doc =>
  buildDocument({ project: project(), cover: { title: 'T', author: '', institution: '', program: '', city: '', year: '2026' }, lang, now: new Date(2026, 11, 23) })
const say = (b: Block): string =>
  b.kind === 'p' || b.kind === 'ref' ? flat(b.text) : b.kind === 'items' ? b.items.map(flat).join('\n') : b.kind === 'grid' ? [b.caption, b.head.join('|'), ...b.rows.map((r) => r.join('|'))].join('\n') : b.kind === 'figure' ? `${b.caption} ${b.svg}` : b.text
/** Texto de uma parte, do título até o próximo de mesmo nível. */
const part = (doc: Doc, id: string): string => {
  const i = doc.body.findIndex((b) => b.kind === 'heading' && b.id === id)
  const { level } = doc.body[i] as { level: number }
  const j = doc.body.findIndex((b, k) => k > i && b.kind === 'heading' && b.level <= level)
  return doc.body.slice(i, j < 0 ? undefined : j).map(say).join('\n')
}
const gist = (doc: Doc, step: string) => (doc.body.find((b) => b.kind === 'grid' && b.id === 'quadro1') as { rows: string[][] }).rows.filter((r) => r[1].startsWith(step)).map((r) => r[3])
const STALE = 'esses números não valem para a versão final'

let stop = () => {}
beforeEach(async () => {
  stop()
  s().open(await openExample(examples[0], 'pt'))
  stop = startRecorder()
  recordOpen('example')
})

describe('documento de passos', () => {
  it('cada tabela mostra os nomes e os números do momento em que foi vista', () => {
    see('paths')
    const like = currentModel()!.constructs.find((c) => c.name === 'LIKE')!
    s().updateConstruct(like.id, { name: 'SIMPATIA' })
    s().setCell('cusa', 0, 1)
    see('paths')
    const [a, b] = document_().body.filter((x) => x.kind === 'grid' && x.caption === 'Coeficientes de caminho').map(say)
    expect(a).toContain('LIKE|0,424|0,342')
    expect(b).toContain('SIMPATIA|')
    expect(b).not.toContain('0,424')
  })
  it('avisa que o bootstrapping não vale mais, mesmo sem reabrir o relatório', () => {
    bootstrap()
    expect(part(document_(), 'consideracoes')).not.toContain(STALE)
    s().remove([currentModel()!.paths[0].id])
    const doc = document_()
    expect(part(doc, 'consideracoes')).toContain(STALE)
    expect(flat(doc.abstract)).not.toContain('o modelo explica')
  })
  it('números de um modelo não entram no roteiro de outro', () => {
    bootstrap()
    s().selectModel(project().models[1].id)
    const doc = document_()
    expect(part(doc, 'roteiro')).toContain('“Estendido”')
    expect(part(doc, 'roteiro')).not.toContain('rodar o bootstrapping')
    expect(part(doc, 'consideracoes')).not.toContain('bootstrapping')
  })
  it('trocar a base descarta as correções feitas na anterior', () => {
    s().setCell('cusa', 0, 1)
    expect(part(document_(), 'roteiro')).toContain('aplicar as alterações de valores listadas na Tabela 1')
    s().setDataset({ ...project().dataset!, name: 'nova', revision: 'dnova' })
    expect(part(document_(), 'roteiro')).not.toContain('aplicar as alterações')
    expect(part(document_(), 'roteiro')).toContain('importar a base “nova”')
  })
  it('explica certo por que uma consulta se repete', () => {
    see('paths')
    see('paths', compute({ boot: true }))
    expect(part(document_(), 'passo3') || '').toContain('com o mesmo modelo, depois de um novo cálculo')
    s().remove([currentModel()!.paths[0].id])
    see('paths')
    expect(part(document_(), 'passo5')).toContain('porque o modelo, os dados ou as opções mudaram')
  })
  it('a síntese da predição e da significância diz o que as tabelas dizem', () => {
    see('predict-items', compute({ pred: true }))
    see('boot-paths', compute({ boot: true }))
    const doc = document_()
    expect(gist(doc, 'Exame do poder preditivo')[0]).toMatch(/^Poder preditivo: CUSA, \S+; CUSL, \S+$/)
    expect(gist(doc, 'Exame da significância dos caminhos')[0]).toBe('4 de 5 significativos')
  })
  it('reabrir o projeto não faz uma revisão parecer planejada', () => {
    calculate()
    recordOpen('list')
    s().addConstruct({ name: 'NOVO', x: 0, y: 0 })
    expect(document_().body.some((b) => b.kind === 'heading' && b.text === 'Revisão do modelo')).toBe(true)
    expect(document_().body.some((b) => b.kind === 'heading' && b.text === 'Especificação do modelo')).toBe(false)
  })
  it('traz como citar a ferramenta antes das referências, e só referências citadas', () => {
    calculate()
    const doc = document_()
    const heads = doc.body.flatMap((b) => (b.kind === 'heading' && b.level === 1 ? [b.id] : []))
    expect(heads).toEqual(['introducao', 'passos', 'roteiro', 'consideracoes', 'citar', 'referencias', 'apendiceA', 'apendiceB'])
    expect(part(doc, 'citar')).toContain('LUSTOSA, Marllus. PLS-SEM Web')
    const text = doc.body.filter((b) => b.kind !== 'ref').map(say).join('\n')
    for (const line of part(doc, 'referencias').split('\n').slice(1)) {
      const name = line.split(',')[0]
      expect(text.toUpperCase(), line).toContain(name)
    }
  })
  it('em inglês não sobra português', () => {
    bootstrap()
    for (const id of ['summary', 'paths', 'loadings', 'discriminant', 'boot-paths', 'mediation', 'config']) see(id, compute({ boot: true, pred: true }))
    s().setCell('cusa', 0, null)
    const doc = document_('en')
    const text = [...doc.body.filter((b) => b.kind !== 'ref' && b.kind !== 'code').map(say), flat(doc.abstract), doc.nature].join('\n').replace(/Corporate reputation|“[^”]*”|Reputação corporativa/g, '')
    expect(text.split('\n').filter((l) => /[ãõçáéíóúâêô]|\b(não|para|uma|dados|modelo|cada|carga|peso|valores|caminho)\b/i.test(l))).toEqual([])
  })
})
