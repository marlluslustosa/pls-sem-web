import { toEngine } from '../model/toEngine.ts'
import type { Dataset, Model, Settings } from '../model/types.ts'
import { validate } from '../model/validate.ts'
import type { Models, Rival } from './models.ts'

/** O que muda o resultado de um modelo, sem a posição dos desenhos. */
export function designOf(m: Model): string {
  const name = new Map(m.constructs.map((c) => [c.id, c.name]))
  const path = new Map(m.paths.map((p) => [p.id, `${name.get(p.source)}→${name.get(p.target)}`]))
  return JSON.stringify([
    m.constructs.map((c) => [c.name, c.mode, c.items, c.dimensions?.map((d) => name.get(d))]),
    [...path.values()], m.moderations.map((x) => [name.get(x.moderator), path.get(x.path)]),
  ])
}

/** Outros modelos do projeto que explicam algum resultado do atual, medido do mesmo jeito. */
export function rivalsOf(model: Model, models: Model[], dataset: Dataset, settings: Settings): Rival[] {
  const outcomes = (m: Model) => m.constructs.filter((c) => !c.dimensions && m.paths.some((p) => p.target === c.id))
  const measure = (c: Model['constructs'][number]) => JSON.stringify([c.mode, [...c.items].sort()])
  const ready = (m: Model) => !validate(m, dataset, (pt) => pt, settings).some((i) => i.level === 'error')
  if (!ready(model)) return []
  const ids = toEngine(model, dataset, settings).constructId
  const own = designOf(model)
  return models.flatMap((m) => {
    if (m.id === model.id || designOf(m) === own || !ready(m)) return []
    const input = toEngine(m, dataset, settings)
    const shared = Object.fromEntries(outcomes(model).flatMap((c) => {
      const same = outcomes(m).find((x) => measure(x) === measure(c))
      return same ? [[ids[c.id], input.constructId[same.id]]] : []
    }))
    return Object.keys(shared).length ? [{ id: m.id, name: m.name, design: designOf(m), shared, spec: input.spec, data: input.data }] : []
  })
}

/** Falso se algum dos modelos comparados mudou ou foi excluído depois da conta. */
export const stillCompared = (r: Models, models: Model[]) =>
  r.rivals.every((x) => models.some((m) => m.id === x.id && m.name === x.name && designOf(m) === x.design))
