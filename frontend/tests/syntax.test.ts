import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { crc32 } from 'node:zlib'
import { modelText, parseModel } from '../src/model/syntax.ts'
import type { Dataset, Model } from '../src/model/types.ts'
import { restyle, withDpi } from '../src/report/publication.ts'

const t = (pt: string) => pt
const cols = ['a1', 'a2', 'b1', 'c1', 'c 2', 'A']
const data: Dataset = { revision: 'd', name: 'd', rows: 3, missingCodes: [], columns: [...cols.map((name) => ({ name, kind: 'number' as const, values: [1, 2, 4] })), { name: 'txt', kind: 'text', values: ['x', 'y', 'z'] }] }
const empty: Model = { id: 'm', name: 'M', constructs: [], paths: [], moderations: [], notes: [{ id: 'n', text: 'oi', x: 1, y: 2 }] }
const shape = (m: Model) => {
  const n = (id: string) => m.constructs.find((c) => c.id === id)!.name
  return { c: m.constructs.map((c) => [c.name, c.mode, c.dimensions ? c.dimensions.map(n) : c.items]), p: m.paths.map((p) => `${n(p.source)}>${n(p.target)}`), w: m.moderations.map((w) => { const p = m.paths.find((q) => q.id === w.path)!; return `${n(w.moderator)}*${n(p.source)}>${n(p.target)}` }) }
}
const text = `# comentário
Alfa =~ a1 + a2
"Minha Beta" <~ b1   # formativo
Gama =~ c1 +
  "c 2"
Topo =~ Alfa + Gama
"Minha Beta" ~ Topo
`
describe('modelo em texto', () => {
  it('lê reflexivo, formativo, ordem superior, aspas, comentário e linha continuada', () => {
    const { model, problems } = parseModel(text, empty, data, t)
    expect(problems).toEqual([])
    expect(shape(model)).toEqual({ c: [['Alfa', 'A', ['a1', 'a2']], ['Minha Beta', 'B', ['b1']], ['Gama', 'A', ['c1', 'c 2']], ['Topo', 'A', ['Alfa', 'Gama']]], p: ['Topo>Minha Beta'], w: [] })
    expect(model.notes).toBe(empty.notes)
    // Ida e volta sem perda: nem identificadores nem posições mudam.
    expect(parseModel(modelText(model, t), model, data, t)).toEqual({ model, problems: [] })
  })
  it('moderação em qualquer ordem, e mudar o texto preserva o que já existia', () => {
    const { model } = parseModel('X =~ a1\nM =~ b1\nY =~ c1\nY ~ X + M + M:X', empty, data, t)
    expect(shape(model).w).toEqual(['X*M>Y'])
    const more = parseModel(`${modelText(model, t)}\nZ =~ a2\nZ ~ Y`, model, data, t).model
    expect(more.constructs.slice(0, 3)).toEqual(model.constructs)
    expect(more.moderations).toEqual(model.moderations)
    expect(more.constructs[3].x).toBeGreaterThan(Math.max(...model.constructs.map((c) => c.x)))
  })
  it.each([
    ['X = a1', /não tem =~/], ['X =~ zz', /Não há a coluna zz/], ['X =~ txt', /é de texto/], ['X =~ a1\nY =~ a1', /já mede X/], ['X =~ a1\nX =~ a2', /já foi definido/],
    ['X =~ a1\nX ~ X', /si mesmo/], ['X =~ a1\nX ~ W', /W não foi definido/], ['X =~ a1 + ', /Falta um nome/], ['X =~ a1\nM =~ a2\nY =~ b1\nY ~ M:X', /precisa do caminho/], ['X =~ a1\nY =~ X + b1', /mistura/],
  ])('explica o erro de “%s”', (s, message) => {
    expect(parseModel(s, empty, data, t).problems.map((p) => p.message).join(' ')).toMatch(message)
  })
  it('coluna com o mesmo nome de um constructo continua sendo indicador', () => {
    const { model, problems } = parseModel('A =~ a1\nB =~ A\nB ~ A', empty, data, t)
    expect([problems, shape(model).c]).toEqual([[], [['A', 'A', ['a1']], ['B', 'A', ['A']]]])
  })
})

describe('figura para revista', () => {
  it('grava a resolução no PNG', () => {
    const png = new Uint8Array(readFileSync(new URL('../public/icon-192.png', import.meta.url)))
    const out = Buffer.from(withDpi(png, 300))
    expect(out.subarray(37, 41).toString()).toBe('pHYs')
    expect([out.readUInt32BE(33), out.readUInt32BE(41), out[49], out.readUInt32BE(50)]).toEqual([9, 11811, 1, crc32(out.subarray(37, 50))])
    expect(out.length).toBe(png.length + 21)
  })
  it('preto e branco tira todas as cores', () => {
    const out = restyle('<ellipse fill="#e4eff0" stroke="#1f5c66"/><ellipse fill="#f8ead9" stroke="#9a5b13"/><path stroke="#6b4a8a"/>', { tone: 'grey', font: 'sans' })
    for (const [, r, g, b] of out.matchAll(/#(..)(..)(..)/g)) expect([g, b]).toEqual([r, r])
  })
})
