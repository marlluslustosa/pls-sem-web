import { describe, expect, it } from 'vitest'
import { diffProject } from '../src/audit/diff.ts'
import { describeEntry } from '../src/audit/phrases.ts'
import { prepareData, preparedText, type Recipe } from '../src/data/prepare.ts'
import { datasetSchema, sameOrigin, type Dataset } from '../src/model/types.ts'
import type { Project } from '../src/state/project.ts'

const base: Dataset = {
  revision: 'd1', name: 'd', rows: 6, missingCodes: [-99],
  columns: [
    { name: 'a', kind: 'number', values: [1, 2, 3, 4, 5, -99] },
    { name: 'b', kind: 'number', values: [2, 2, 4, 4, null, 5] },
    { name: 'c', kind: 'number', values: [1, 3, 2, 5, 4, 4] },
    { name: 'g', kind: 'text', values: ['x', 'y', 'x', 'y', 'x', 'y'] },
  ],
}
const go = (d: Dataset, r: Recipe) => {
  const out = prepareData(d, r)
  if (typeof out === 'string') throw new Error(out)
  expect(datasetSchema.parse(JSON.parse(JSON.stringify(out.dataset)))).toEqual(JSON.parse(JSON.stringify(out.dataset)))
  for (const c of out.dataset.columns) expect(c.values).toHaveLength(out.dataset.rows)
  for (const t of [(pt: string) => pt, (_: string, en: string) => en]) expect(preparedText(out.dataset.prepared!.at(-1)!, t)).not.toMatch(/undefined|NaN|^\w+$/)
  return out
}
const col = (d: Dataset, n: string) => d.columns.find((c) => c.name === n)!.values

describe('preparar os dados', () => {
  it('colunas novas: inverter, juntar, trocar valores e faixas; o modelo não é recalculado', () => {
    const r = go(base, { kind: 'reverse', columns: ['a'], min: 1, max: 5 })
    expect(r.made).toEqual(['a_inv'])
    expect(col(r.dataset, 'a_inv')).toEqual([5, 4, 3, 2, 1, null])
    expect(r.dataset.revision).toBe('d1')
    expect(go(r.dataset, { kind: 'reverse', columns: ['a'], min: 1, max: 5 }).made).toEqual(['a_inv_2'])
    expect(col(go(base, { kind: 'combine', columns: ['a', 'b', 'c'], how: 'mean', name: 'm' }).dataset, 'm')).toEqual([4 / 3, 7 / 3, 3, 13 / 3, 4.5, 4.5])
    expect(col(go(base, { kind: 'combine', columns: ['a', 'b'], how: 'sum', name: 'm' }).dataset, 'm')).toEqual([3, 4, 7, 8, null, null])
    expect(col(go(base, { kind: 'recode', column: 'g', name: 'n', map: [['x', '1'], ['y', '2,5']] }).dataset, 'n')).toEqual([1, 2.5, 1, 2.5, 1, 2.5])
    expect(col(go(base, { kind: 'recode', column: 'a', name: 'n', map: [['1', 'pouco'], ['2', 'pouco'], ['5', '']] }).dataset, 'n')).toEqual(['pouco', 'pouco', '3', '4', null, null])
    expect(col(go(base, { kind: 'cut', column: 'c', name: 'f', limits: [4, 2] }).dataset, 'f')).toEqual(['1: ≤ 2', '2: 2 < x ≤ 4', '1: ≤ 2', '3: > 4', '2: 2 < x ≤ 4', '2: 2 < x ≤ 4'])
  })
  it('casos de fora voltam ao lugar, com o que foi criado enquanto estavam fora', () => {
    const out = go(base, { kind: 'keep', column: 'g', values: ['x'] })
    expect([out.dataset.rows, out.count, col(out.dataset, 'a')]).toEqual([3, 3, [1, 3, 5]])
    expect(out.dataset.revision).not.toBe('d1')
    expect(sameOrigin(base, out.dataset)).toBe(true)
    const inv = go(out.dataset, { kind: 'reverse', columns: ['c'], min: 1, max: 5 }).dataset
    expect(col(inv, 'c_inv')).toEqual([5, 4, 2])
    const scored = go(inv, { kind: 'scores', columns: [{ name: 'S', values: [7, 8, 9] }] }).dataset
    expect(prepareData(scored, { kind: 'drop', cases: [1] })).toBe('all')
    const back = go(scored, { kind: 'restore' }).dataset
    expect(back.excluded).toBeUndefined()
    expect(back.columns.slice(0, 4)).toEqual(base.columns)
    expect(col(back, 'c_inv')).toEqual([5, 3, 4, 1, 2, 2])
    expect(col(back, 'S')).toEqual([7, null, 8, null, 9, null])
    const drop = go(base, { kind: 'drop', cases: [2, 6, 40] }).dataset
    expect(col(go(drop, { kind: 'drop', cases: [2] }).dataset, 'a')).toEqual([1, 4, 5])
    expect(col(go(base, { kind: 'keep', column: 'a', range: [2, null] }).dataset, 'a')).toEqual([2, 3, 4, 5])
    expect(prepareData(base, { kind: 'keep', column: 'a', range: [90, null] })).toBe('all')
  })
  it('coluna lida depois de corrigir um texto: quem está fora mantém o seu valor', () => {
    const d: Dataset = { ...base, columns: [...base.columns, { name: 'z', kind: 'text', values: ['1', '2', '3', 'erro', '5', '6'] }] }
    const out = go(d, { kind: 'drop', cases: [4] }).dataset
    const fixed: Dataset = { ...out, columns: out.columns.map((c) => (c.name === 'z' ? { name: 'z', kind: 'number', values: [1, 2, 3, 5, 6] } : c)) }
    expect(go(fixed, { kind: 'restore' }).dataset.columns.at(-1)).toEqual({ name: 'z', kind: 'text', values: ['1', '2', '3', 'erro', '5', '6'] })
  })
  it('preenche os brancos no lugar e explica quando não dá', () => {
    const out = go(base, { kind: 'fill', columns: ['a', 'b', 'c'], how: 'mean' })
    expect(out.count).toBe(2)
    expect(col(out.dataset, 'a')).toEqual([1, 2, 3, 4, 5, 3])
    expect(col(go(base, { kind: 'fill', columns: ['a', 'b', 'c'], how: 'em' }).dataset, 'b').every((v) => typeof v === 'number')).toBe(true)
    expect(prepareData(out.dataset, { kind: 'fill', columns: ['a', 'b'], how: 'em' })).toBe('none')
    const twin: Dataset = { ...base, columns: [...base.columns, { name: 'c2', kind: 'number', values: [...base.columns[2].values] as number[] }] }
    expect(prepareData(twin, { kind: 'fill', columns: ['b', 'c', 'c2'], how: 'em' })).toBe('singular')
  })
  it('o registro conta o preparo uma vez, e não célula por célula; desfazer aparece', () => {
    const p = (dataset: Dataset) => ({ id: 'p', name: 'p', dataset, settings: {}, models: [{ id: 'm', name: 'M', constructs: [], paths: [], moderations: [], notes: [] }], activeModel: 'm' }) as unknown as Project
    const { dataset } = go(base, { kind: 'fill', columns: ['a', 'b', 'c'], how: 'mean' })
    const [one, ...rest] = diffProject(p(base), p(dataset))
    expect(rest).toEqual([])
    expect(describeEntry({ ...one, at: 0 }, 'pt')).toBe('2 respostas em branco preenchidas com a média da coluna, em a, b, c')
    expect(diffProject(p(dataset), p(base)).map((a) => describeEntry({ ...a, at: 0 }, 'pt'))).toEqual(['Desfeito: 2 respostas em branco preenchidas com a média da coluna, em a, b, c'])
  })
  it('guarda o texto das perguntas', () => {
    const { dataset, count } = go(base, { kind: 'labels', labels: { a: ' Gosto? ', b: '' } })
    expect([count, dataset.columns[0].label, dataset.revision]).toEqual([1, 'Gosto?', 'd1'])
    expect(prepareData(dataset, { kind: 'labels', labels: { a: 'Gosto?' } })).toBe('none')
  })
})
