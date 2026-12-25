import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { isMissing, type Dataset, type Model, type Settings } from './types.ts'

export interface EngineInput {
  /** Muda sempre que o resultado puder mudar: especificação, dados ou opções. */
  key: string
  spec: EngineSpec
  data: EngineData
  /** Identificador do motor → rótulo na tela. */
  label: Record<string, string>
  /** Identificador do modelo → identificador do motor. */
  constructId: Record<string, string>
  itemId: Record<string, string>
  /** Caminhos do desenho e os respectivos pares do motor. */
  pathPair: Record<string, [string, string]>
  moderationPair: Record<string, [string, string]>
}

/** Valores de uma coluna numérica, com os códigos de ausente já trocados. */
export function numericColumn(dataset: Dataset, name: string): (number | null)[] {
  const col = dataset.columns.find((c) => c.name === name)
  if (col?.kind !== 'number') return Array<null>(dataset.rows).fill(null)
  return col.values.map((v) => (isMissing(v, dataset.missingCodes) ? null : v))
}

/** Converte o desenho no pedido do motor. Supõe um modelo já validado. */
export function toEngine(model: Model, dataset: Dataset, settings: Settings): EngineInput {
  const linked = new Set(model.paths.flatMap((p) => [p.source, p.target]))
  const constructs = model.constructs.filter((c) => linked.has(c.id))
  // As dimensões não têm caminhos próprios; vêm depois dos demais constructos.
  const dimensions = constructs.flatMap((c) => (c.dimensions ?? []).flatMap((d) => model.constructs.find((x) => x.id === d) ?? []))
  const label: Record<string, string> = {}
  const constructId: Record<string, string> = {}
  const itemId: Record<string, string> = {}
  ;[...constructs, ...dimensions].forEach((c, i) => {
    constructId[c.id] = `c${i + 1}`
    label[`c${i + 1}`] = c.name
  })
  const names = [...constructs, ...dimensions].flatMap((c) => c.items)
  names.forEach((n, i) => {
    itemId[n] = `x${i + 1}`
    label[`x${i + 1}`] = n
  })
  const pathPair: EngineInput['pathPair'] = {}
  const paths: [string, string][] = model.paths.map((p) => {
    pathPair[p.id] = [constructId[p.source], constructId[p.target]]
    return pathPair[p.id]
  })
  // O mesmo par preditor × moderador é um só termo, ainda que afete vários destinos.
  const terms = new Map<string, { id: string; iv: string; moderator: string }>()
  const moderationPair: EngineInput['moderationPair'] = {}
  for (const m of model.moderations) {
    const p = model.paths.find((q) => q.id === m.path)
    if (!p) continue
    const k = `${p.source}|${m.moderator}`
    if (!terms.has(k)) {
      const id = `i${terms.size + 1}`
      terms.set(k, { id, iv: constructId[p.source], moderator: constructId[m.moderator] })
      label[id] = `${label[constructId[p.source]]} × ${label[constructId[m.moderator]]}`
    }
    moderationPair[m.id] = [terms.get(k)!.id, constructId[p.target]]
    paths.push(moderationPair[m.id])
  }
  const { estimation, weights, ...options } = settings
  const weighted = !!weights && dataset.columns.some((c) => c.name === weights && c.kind === 'number')
  const spec: EngineSpec = {
    indicators: names.map((n) => itemId[n]),
    constructs: constructs.map((c) => ({ id: constructId[c.id], mode: c.mode, items: c.dimensions ? c.dimensions.map((d) => constructId[d]) : c.items.map((n) => itemId[n]) })),
    ...(dimensions.length ? { dimensions: dimensions.map((c) => ({ id: constructId[c.id], mode: c.mode, items: c.items.map((n) => itemId[n]) })) } : {}),
    interactions: [...terms.values()],
    paths,
    ...options,
    // Só entra quando ligado: a chave dos resultados já salvos não muda.
    ...(estimation === 'plsc' || estimation === 'ordinal' ? { consistent: true as const } : {}),
    ...(estimation === 'gsca' || estimation === 'pca' || estimation === 'sum' ? { method: estimation } : {}),
    ...(estimation === 'ordinal' ? { correlations: 'polychoric' as const, missing: 'casewise' as const } : estimation === 'robust' ? { correlations: 'spearman' as const } : {}),
    ...(weighted ? { weighted: true as const } : {}),
  }
  const data = names.map((n) => numericColumn(dataset, n))
  if (weighted) data.push(numericColumn(dataset, weights))
  const key = JSON.stringify([dataset.revision, dataset.missingCodes, names, spec, ...(weighted ? [weights] : [])])
  return { key, spec, data, label, constructId, itemId, pathPair, moderationPair }
}
