import { sameOrigin, type Dataset, type Model } from '../model/types.ts'
import type { Project } from '../state/project.ts'
import type { Action, ModelState, OpenState } from './log.ts'

const nameIn = (m: Model) => {
  const names = new Map(m.constructs.map((c) => [c.id, c.name]))
  return (id: string) => names.get(id) ?? ''
}

export function modelState(m: Model): ModelState {
  const name = nameIn(m)
  return {
    name: m.name,
    constructs: m.constructs.map((c) => ({ name: c.name, mode: c.mode, items: c.items, ...(c.dimensions ? { dimensions: c.dimensions.map(name) } : {}) })),
    paths: m.paths.map((p) => [name(p.source), name(p.target)]),
    moderations: m.moderations.flatMap((x) => {
      const p = m.paths.find((q) => q.id === x.path)
      return p ? [[name(x.moderator), name(p.source), name(p.target)] as [string, string, string]] : []
    }),
  }
}
export function openState(p: Project): OpenState {
  const d = p.dataset
  return {
    data: d && { name: d.name, rows: d.rows, columns: d.columns.length, codes: d.missingCodes },
    models: p.models.map(modelState),
    active: p.models.find((m) => m.id === p.activeModel)?.name ?? '',
  }
}

/** O que mudou em um desenho, na ordem em que faz sentido contar: sai, renomeia, entra. */
export function diffModel(a: Model, b: Model): Action[] {
  const out: Action[] = []
  const model = b.name
  const [before, after] = [nameIn(a), nameIn(b)]
  const [oldC, newC] = [new Map(a.constructs.map((c) => [c.id, c])), new Map(b.constructs.map((c) => [c.id, c]))]
  const gone = <X extends { id: string }>(x: X[], y: X[]) => (x === y ? [] : x.filter((i) => !y.some((j) => j.id === i.id)))
  const moderation = (what: 'add' | 'remove', m: Model, name: (id: string) => string, list: Model['moderations']) => {
    for (const x of list) {
      const p = m.paths.find((q) => q.id === x.path)
      if (p) out.push({ kind: 'moderation', what, moderator: name(x.moderator), from: name(p.source), to: name(p.target), model })
    }
  }
  moderation('remove', a, before, gone(a.moderations, b.moderations))
  for (const p of gone(a.paths, b.paths)) out.push({ kind: 'path', what: 'remove', from: before(p.source), to: before(p.target), model })
  for (const c of gone(a.constructs, b.constructs)) out.push({ kind: 'construct', what: 'remove', name: c.name, mode: c.mode, items: c.items, model })
  if (a.constructs !== b.constructs) {
    for (const [id, c] of newC) {
      const o = oldC.get(id)
      if (o && o.name !== c.name) out.push({ kind: 'construct-name', before: o.name, after: c.name, model })
    }
    // Primeiro quem perde indicadores, depois quem os recebe.
    const items: Action[] = []
    for (const [id, c] of newC) {
      const o = oldC.get(id)
      // Ao ganhar dimensões, os indicadores saem junto; a própria ação já o diz.
      if (!o || o.items === c.items || c.dimensions?.length) continue
      const [added, removed] = [c.items.filter((i) => !o.items.includes(i)), o.items.filter((i) => !c.items.includes(i))]
      if (removed.length) out.push({ kind: 'items', name: c.name, added: [], removed, model })
      if (added.length) items.push({ kind: 'items', name: c.name, added, removed: [], model })
    }
    out.push(...items)
    for (const c of gone(b.constructs, a.constructs)) out.push({ kind: 'construct', what: 'add', name: c.name, mode: c.mode, items: c.items, model })
    for (const [id, c] of newC) {
      const o = oldC.get(id)
      if (o && o.mode !== c.mode) out.push({ kind: 'mode', name: c.name, mode: c.mode, model })
    }
    for (const [id, c] of newC) {
      // Excluir uma dimensão já a retira do constructo; só a mudança que sobra é contada.
      const old = oldC.get(id)?.dimensions?.filter((d) => newC.has(d))
      if (old?.join() !== c.dimensions?.join()) out.push({ kind: 'dimensions', name: c.name, dimensions: c.dimensions?.map(after) ?? null, model })
    }
  }
  for (const p of gone(b.paths, a.paths)) out.push({ kind: 'path', what: 'add', from: after(p.source), to: after(p.target), model })
  moderation('add', b, after, gone(b.moderations, a.moderations))
  if (a.notes !== b.notes) {
    for (const n of gone(a.notes, b.notes)) out.push({ kind: 'note', what: 'remove', text: n.text, model })
    for (const n of gone(b.notes, a.notes)) out.push({ kind: 'note', what: 'add', text: n.text, model })
    for (const n of b.notes) {
      const o = a.notes.find((x) => x.id === n.id)
      if (o && o.text !== n.text) out.push({ kind: 'note', what: 'edit', text: n.text, model })
    }
  }
  for (const [id, c] of newC) {
    const o = oldC.get(id)
    if (!o) continue
    if (o.side !== c.side) out.push({ kind: 'look', what: c.side, name: c.name, model })
    if (!!o.collapsed !== !!c.collapsed) out.push({ kind: 'look', what: c.collapsed ? 'hide' : 'show', name: c.name, model })
  }
  const moved =
    b.constructs.some((c) => {
      const o = oldC.get(c.id)
      return !!o && (o.x !== c.x || o.y !== c.y)
    }) || b.notes.some((n) => a.notes.some((o) => o.id === n.id && (o.x !== n.x || o.y !== n.y)))
  if (moved) out.push({ kind: 'layout', model })
  return out
}

function diffData(a: Dataset | null, b: Dataset | null): Action[] {
  if (!b) return []
  if (!a || !sameOrigin(a, b))
    return [{
      kind: 'data', name: b.name, rows: b.rows, columns: b.columns.length, numeric: b.columns.filter((c) => c.kind === 'number').length,
      codes: b.missingCodes, replaced: a?.name ?? null, ...(b.matrix ? { matrix: true } : {}),
    }]
  const out: Action[] = []
  const [was, now] = [a.prepared ?? [], b.prepared ?? []]
  const size = { rows: b.rows, columns: b.columns.length }
  for (const what of now) if (!was.some((x) => x.id === what.id)) out.push({ kind: 'prepare', what, ...size })
  for (const what of was) if (!now.some((x) => x.id === what.id)) out.push({ kind: 'prepare', what, ...size, undone: true })
  // O preparo já conta o que mudou nos valores.
  if (!out.length) b.columns.forEach((c, i) => {
    const o = a.columns[i]
    // Coluna acrescentada no fim: quem a criou já registrou.
    if (!o || o === c || o.values === c.values) return
    c.values.forEach((v, r) => {
      // Corrigir o último texto de uma coluna a torna numérica: "3" e 3 são o mesmo valor.
      if (o.values[r] !== v && String(o.values[r]) !== String(v)) out.push({ kind: 'cell', column: c.name, row: r + 1, before: o.values[r], after: v })
    })
  })
  if (a.missingCodes.join() !== b.missingCodes.join()) out.push({ kind: 'codes', before: a.missingCodes, after: b.missingCodes })
  return out
}

/** Traduz a diferença entre dois estados do projeto nas ações que a causaram. */
export function diffProject(a: Project, b: Project): Action[] {
  if (a.id !== b.id) return []
  const out: Action[] = []
  if (a.name !== b.name) out.push({ kind: 'project-name', before: a.name, after: b.name })
  if (a.dataset !== b.dataset) out.push(...diffData(a.dataset, b.dataset))
  if (a.settings !== b.settings)
    for (const k of Object.keys(b.settings) as (keyof Project['settings'])[])
      if (a.settings[k] !== b.settings[k]) out.push({ kind: 'setting', key: k, before: a.settings[k], after: b.settings[k] })
  const active = b.models.find((m) => m.id === b.activeModel)!.name
  const added = b.models === a.models ? [] : b.models.filter((m) => !a.models.some((o) => o.id === m.id))
  if (a.models !== b.models) {
    for (const m of b.models) {
      const o = a.models.find((x) => x.id === m.id)
      if (o === m || !o) continue
      if (o.name !== m.name) out.push({ kind: 'model-name', before: o.name, after: m.name })
      out.push(...diffModel(o, m))
    }
    for (const m of a.models) if (!b.models.some((x) => x.id === m.id)) out.push({ kind: 'model', what: 'remove', name: m.name, active })
    for (const m of added) {
      const from = m.constructs.length ? a.models.find((x) => x.constructs === m.constructs && x.paths === m.paths && x.moderations === m.moderations) : undefined
      out.push(from ? { kind: 'model', what: 'copy', name: m.name, from: from.name } : { kind: 'model', what: 'add', name: m.name })
      if (!from) out.push(...diffModel({ ...m, constructs: [], paths: [], moderations: [], notes: [] }, m))
    }
  }
  // Criar abre o modelo novo; desfazer uma exclusão o devolve sem abri-lo.
  const opened = added.length ? added.at(-1)!.id !== b.activeModel : a.activeModel !== b.activeModel && b.models.some((m) => m.id === a.activeModel)
  if (opened) out.push({ kind: 'model', what: 'select', name: active })
  return out
}
