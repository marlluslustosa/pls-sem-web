import type { Entry, ModelState, OpenState } from './log.ts'

/** Refaz o estado do projeto só com o registro. O documento usa isso para mostrar o modelo de cada momento. */
export function replay(state: OpenState, e: Entry): OpenState {
  const inModel = (name: string, f: (m: ModelState) => ModelState): OpenState => ({ ...state, models: state.models.map((m) => (m.name === name ? f(m) : m)) })
  const constructs = (model: string, f: (c: ModelState['constructs'][number]) => ModelState['constructs'][number]) =>
    inModel(model, (m) => ({ ...m, constructs: m.constructs.map(f) }))
  switch (e.kind) {
    case 'open': return e.state
    case 'data': return { ...state, data: { name: e.name, rows: e.rows, columns: e.columns, codes: e.codes } }
    case 'column': return state.data ? { ...state, data: { ...state.data, columns: state.data.columns + 1 } } : state
    case 'prepare': return state.data ? { ...state, data: { ...state.data, rows: e.rows, columns: e.columns } } : state
    case 'codes': return state.data ? { ...state, data: { ...state.data, codes: e.after } } : state
    case 'model':
      if (e.what === 'select') return { ...state, active: e.name }
      if (e.what === 'remove') return { ...state, models: state.models.filter((m) => m.name !== e.name), active: e.active ?? state.active }
      return {
        ...state, active: e.name,
        models: [...state.models, { ...(state.models.find((m) => m.name === e.from) ?? { constructs: [], paths: [], moderations: [] }), name: e.name }],
      }
    case 'model-name':
      return { ...inModel(e.before, (m) => ({ ...m, name: e.after })), active: state.active === e.before ? e.after : state.active }
    case 'construct':
      return inModel(e.model, (m) =>
        e.what === 'add'
          ? { ...m, constructs: [...m.constructs, { name: e.name, mode: e.mode, items: e.items }] }
          : { ...m, constructs: m.constructs.toSpliced(m.constructs.findLastIndex((c) => c.name === e.name), 1).map((c) => (c.dimensions ? { ...c, dimensions: c.dimensions.filter((d) => d !== e.name) } : c)) })
    case 'construct-name': {
      const n = (x: string) => (x === e.before ? e.after : x)
      return inModel(e.model, (m) => ({
        ...m, constructs: m.constructs.map((c) => ({ ...c, name: n(c.name), ...(c.dimensions ? { dimensions: c.dimensions.map(n) } : {}) })),
        paths: m.paths.map(([a, b]) => [n(a), n(b)]), moderations: m.moderations.map(([a, b, c]) => [n(a), n(b), n(c)]),
      }))
    }
    case 'mode': return constructs(e.model, (c) => (c.name === e.name ? { ...c, mode: e.mode } : c))
    case 'items':
      return constructs(e.model, (c) => (c.name === e.name ? { ...c, items: [...c.items.filter((i) => !e.removed.includes(i)), ...e.added] } : c))
    case 'dimensions':
      return constructs(e.model, (c) => (c.name === e.name ? { name: c.name, mode: c.mode, items: e.dimensions?.length ? [] : c.items, ...(e.dimensions ? { dimensions: e.dimensions } : {}) } : c))
    case 'path':
      return inModel(e.model, (m) => ({ ...m, paths: e.what === 'add' ? [...m.paths, [e.from, e.to]] : m.paths.filter(([a, b]) => a !== e.from || b !== e.to) }))
    case 'moderation':
      return inModel(e.model, (m) => ({
        ...m,
        moderations: e.what === 'add' ? [...m.moderations, [e.moderator, e.from, e.to]] : m.moderations.filter(([a, b, c]) => a !== e.moderator || b !== e.from || c !== e.to),
      }))
    default: return state
  }
}
