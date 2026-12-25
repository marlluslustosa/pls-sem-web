import { beforeEach, describe, expect, it, vi } from 'vitest'

// O registro só precisa destes objetos para existir; os eventos são do navegador.
vi.stubGlobal('document', { addEventListener: () => {}, removeEventListener: () => {}, documentElement: {} })
const { recordOpen, startRecorder } = await import('../src/audit/record.ts')
const { openState } = await import('../src/audit/diff.ts')
const { replay } = await import('../src/audit/replay.ts')
const { append } = await import('../src/audit/log.ts')
const { newProject, redo, undo, useProject } = await import('../src/state/project.ts')
import type { Entry, OpenState } from '../src/audit/log.ts'
import type { Dataset } from '../src/model/types.ts'

const data = (rows = 6): Dataset => ({
  revision: `d${Math.random()}`, name: 'pesquisa', rows, missingCodes: [-99],
  columns: ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'].map((name, k) => ({ name, kind: 'number' as const, values: Array.from({ length: rows }, (_, i) => (i * (k + 3)) % 7) })),
})
const project = () => useProject.getState().project!
const entries = () => project().audit.entries
/** Sorteio repetível. */
function dice(seed: number) {
  let s = seed
  return (n: number) => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff
    return (s >>> 8) % n
  }
}

let stop = () => {}
beforeEach(() => {
  stop()
  useProject.getState().open(newProject('Teste', 'M1'))
  useProject.temporal.getState().clear()
  stop = startRecorder()
  recordOpen('new')
})

const rebuilt = (list: Entry[]): OpenState => list.reduce(replay, { data: null, models: [], active: '' })

/** Desfazer devolve o item ao lugar de antes; a ordem não muda a análise nem o texto. */
const sorted = (s: OpenState): OpenState => ({
  ...s,
  models: s.models.map((m) => ({
    ...m,
    constructs: m.constructs.map((c) => ({ ...c, items: [...c.items].sort() })).sort((a, b) => a.name.localeCompare(b.name)),
    paths: [...m.paths].sort((a, b) => a.join().localeCompare(b.join())),
    moderations: [...m.moderations].sort((a, b) => a.join().localeCompare(b.join())),
  })).sort((a, b) => a.name.localeCompare(b.name)),
})

describe('registro de passos', () => {
  it('refaz o estado do projeto só com o registro, depois de 900 edições sorteadas', () => {
    // Nomes sempre diferentes: a ferramenta não calcula com nomes repetidos.
    let serial = 0
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const d = dice(seed)
      const s = useProject.getState
      s().setDataset(data())
      const kinds = new Set<number>()
      for (let k = 0; k < 150; k++) {
        const m = project().models.find((x) => x.id === project().activeModel)!
        const cs = m.constructs
        const c = cs[d(cs.length || 1)]
        const other = cs[d(cs.length || 1)]
        const items = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2']
        const action = d(19)
        kinds.add(action)
        if (action <= 2) s().addConstruct({ name: `C${++serial}`, x: d(500), y: d(500), items: [items[d(6)]] })
        else if (action === 3 && c) s().updateConstruct(c.id, { name: `R${++serial}` })
        else if (action === 4 && c) s().updateConstruct(c.id, { mode: c.mode === 'A' ? 'B' : 'A' })
        else if (action === 5 && c) s().addItems(c.id, [items[d(6)], items[d(6)]].filter((x, i, a) => a.indexOf(x) === i))
        else if (action === 6 && c?.items.length) s().removeItem(c.id, c.items[0])
        else if (action <= 8 && c && other) s().connect(c.id, other.id)
        else if (action === 9 && m.paths.length && c) s().moderate(m.paths[d(m.paths.length)].id, c.id)
        else if (action === 10 && c) s().remove([c.id])
        else if (action === 11 && m.paths.length) s().remove([m.paths[d(m.paths.length)].id])
        else if (action === 12) undo()
        else if (action === 13) redo()
        else if (action === 14) s().setCell(items[d(6)], d(6), d(9))
        else if (action === 15) s().setDataset({ ...project().dataset!, missingCodes: [-99, d(5)] })
        else if (action === 16 && d(2)) s().duplicateModel(m.id, `Cópia ${++serial}`)
        else if (action === 16) s().renameModel(m.id, `N${++serial}`)
        else if (action === 17 && d(2) && project().models.length > 1) s().deleteModel(m.id)
        else if (action === 18 && c) s().setDimensions(c.id, d(4) ? cs.filter((x) => x.id !== c.id && d(2)).map((x) => x.id) : null)
        else if (action === 17) s().selectModel(project().models[d(project().models.length)].id)
        expect(sorted(rebuilt(entries())), `semente ${seed}, passo ${k}, ação ${action}`).toEqual(sorted(openState(project())))
      }
      expect(kinds.size).toBe(19)
    }
  })

  it('marca o que veio de Desfazer e Refazer', () => {
    const s = useProject.getState()
    s.addConstruct({ name: 'COMP', x: 0, y: 0 })
    undo()
    redo()
    expect(entries().filter((e) => e.kind === 'construct').map((e) => [e.what, e.via])).toEqual([['add', undefined], ['remove', 'undo'], ['add', 'redo']])
  })

  it('guarda o valor antigo de uma célula corrigida e o desfazer dela', () => {
    const s = useProject.getState()
    const d = data()
    s.setDataset(d)
    s.setCell('a1', 2, 99)
    undo()
    expect(entries().filter((e) => e.kind === 'cell').map((e) => [e.row, e.before, e.after, e.via])).toEqual([[3, 6, 99, undefined], [3, 99, 6, 'undo']])
    expect(project().dataset!.revision).toBe(d.revision)
  })

  it('os caminhos de uma dimensão passam para o constructo de ordem superior', () => {
    const s = useProject.getState
    const [comp, like, rep, sat, age] = ['COMP', 'LIKE', 'REP', 'SAT', 'AGE'].map((name) => s().addConstruct({ name, x: 0, y: 0 }))
    for (const [a, b] of [[comp, sat], [like, sat], [age, sat]]) s().connect(a, b)
    s().moderate(project().models[0].paths[0].id, age)
    s().setDimensions(rep, [comp])
    s().setDimensions(rep, [comp, like])
    const m = project().models[0]
    expect(m.paths.map((p) => [p.source, p.target])).toEqual([[age, sat], [rep, sat]])
    expect(m.moderations).toMatchObject([{ path: m.paths[1].id, moderator: age }])
    expect(s().connect(comp, sat)).toBe('dimension')
    expect(sorted(rebuilt(entries()))).toEqual(sorted(openState(project())))
    s().remove([like])
    expect(project().models[0].constructs.find((c) => c.id === rep)?.dimensions).toEqual([comp])
  })

  it('registra ligação recusada', () => {
    const s = useProject.getState()
    const [a, b] = ['A', 'B'].map((name) => s.addConstruct({ name, x: 0, y: 0 }))
    s.connect(a, b)
    s.connect(b, a)
    expect(entries().at(-1)).toMatchObject({ kind: 'refused', reason: 'cycle', from: 'B', to: 'A' })
  })

  it('junta arrastos seguidos, sem juntar o que está separado por outro passo', () => {
    const at = 1
    const list = append([], [
      { kind: 'layout', model: 'M', at }, { kind: 'click', label: 'x', place: 'y', at }, { kind: 'layout', model: 'M', at },
      { kind: 'path', what: 'add', from: 'A', to: 'B', model: 'M', at }, { kind: 'layout', model: 'M', at },
    ])
    expect(list.map((e) => [e.kind, e.n])).toEqual([['click', undefined], ['layout', 2], ['path', undefined], ['layout', undefined]])
  })
})
