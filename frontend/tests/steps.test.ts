import { describe, expect, it } from 'vitest'
import { append, type Action, type Entry, type OpenState } from '../src/audit/log.ts'
import { describeEntry } from '../src/audit/phrases.ts'
import { toSteps } from '../src/audit/steps.ts'
import { fit, flat, letter, rich } from '../src/document/blocks.ts'

const state: OpenState = { data: { name: 'base', rows: 10, columns: 3, codes: [] }, models: [{ name: 'M', constructs: [], paths: [], moderations: [] }], active: 'M' }
const log = (...actions: Action[]): Entry[] => append([], actions.map((a, at) => ({ ...a, at })))
const open: Action = { kind: 'open', how: 'example', name: 'P', state }
const section = (id: string, snap: string, boot: string | null = null, pred: string | null = null): Action => ({ kind: 'section', id, title: id, snap, boot, pred })
const add = (name: string): Action => ({ kind: 'construct', what: 'add', name, mode: 'A', items: [], model: 'M' })
const estimate: Action = { kind: 'estimate', snap: 's1', engine: 'core', version: '1.0' }

describe('passos', () => {
  it('segue a ordem do usuário e separa especificação de revisão', () => {
    const steps = toSteps(log(open, section('r2', 's0'), add('A'), add('B'), estimate, { kind: 'path', what: 'add', from: 'A', to: 'B', model: 'M' }, estimate))
    expect(steps.map((s) => [s.topic, s.entries.length])).toEqual([['open', 1], ['section', 1], ['revision', 2], ['estimate', 1], ['revision', 1], ['estimate', 1]])
    expect(steps[4].earlier).toBe(2)
    expect(steps[2].state.models[0].paths).toEqual([])
    expect(steps[4].state.models[0].paths).toEqual([['A', 'B']])
  })
  it('não repete a mesma tabela, mas conta as revisitas', () => {
    const steps = toSteps(log(open, section('r2', 's1'), section('f2', 's1'), section('r2', 's1'), section('r2', 's1', 'b1'), section('boot-paths', 's1', 'b1'), section('boot-paths', 's1', 'b1', 'p1'), section('r2', 's2')))
    expect(steps.map((s) => s.section?.id ?? s.topic)).toEqual(['open', 'r2', 'f2', 'boot-paths', 'r2'])
    expect(steps[1].revisits).toBe(2)
    expect(steps[4].earlier).toBe(1)
  })
  it('rever uma parte que mudou com o cálculo novo abre outro passo', () => {
    const withNca = { ...section('ipma', 's1'), extra: { nca: 'n1' } } as Action
    const steps = toSteps(log(open, section('ipma', 's1'), section('sample', 's1'), section('r2', 's1'), withNca, section('sample', 's1', 'b1'), section('r2', 's1', 'b1')))
    expect(steps.map((x) => x.section?.id ?? x.topic)).toEqual(['open', 'ipma', 'sample', 'r2', 'ipma', 'sample'])
    const compared = (models: string) => ({ ...section('models', 's1'), extra: { models } }) as Action
    expect(toSteps(log(open, compared('m1'), section('r2', 's1'), compared('m2'))).filter((x) => x.section?.id === 'models')).toHaveLength(2)
  })
  it('cliques não viram passo nem partem um passo em dois', () => {
    const click: Action = { kind: 'click', label: 'x', place: 'y' }
    expect(toSteps(log(open, add('A'), click, add('B'))).map((s) => [s.topic, s.entries.length])).toEqual([['open', 1], ['model', 2]])
  })
  it('trocar o esquema e voltar são duas escolhas; digitar um número é uma', () => {
    const scheme = (before: string, after: string): Action => ({ kind: 'setting', key: 'scheme', before, after })
    const max = (before: number, after: number): Action => ({ kind: 'setting', key: 'maxIterations', before, after })
    expect(log(scheme('path', 'factorial'), scheme('factorial', 'path'), max(300, 5), max(5, 50), max(50, 500))).toMatchObject([{ after: 'factorial' }, { after: 'path' }, { before: 300, after: 500 }])
  })
  it('ação de uma versão futura aparece com o nome dela', () => {
    expect(describeEntry({ kind: 'novidade', at: 0 } as unknown as Entry, 'pt')).toBe('novidade')
  })
})

describe('texto e tabelas do documento', () => {
  it('marcação vale só no texto fixo', () => {
    const r = rich`ver ${'comp_1 e comp_2'} em _seminr_ e **aqui**`
    expect(flat(r)).toBe('ver comp_1 e comp_2 em seminr e aqui')
    expect(r.filter((x) => x.italic || x.bold).map((x) => x.text)).toEqual(['seminr', 'aqui'])
  })
  it('alíneas depois do z', () => expect([0, 25, 26, 27, 52].map(letter)).toEqual(['a', 'z', 'aa', 'ab', 'ba']))
  it('as colunas somam a largura da página, qualquer que seja o texto', () => {
    for (const columns of [1, 2, 5, 9, 11])
      for (const word of ['a', 'Confiabilidade', 'x'.repeat(80), '']) {
        const { size, widths } = fit({ head: Array(columns).fill('Título'), rows: [Array(columns).fill(word), Array(columns).fill('0,123')] }, 450, () => 4)
        expect(widths.reduce((a, b) => a + b, 0)).toBeCloseTo(450, 6)
        expect(Math.min(...widths)).toBeGreaterThan(0)
        expect([7, 8, 9, 10]).toContain(size)
      }
  })
})
