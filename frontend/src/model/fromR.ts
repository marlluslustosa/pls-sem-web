import { z } from 'zod'
import { uid, type Construct, type Dataset, type Model } from './types.ts'

/** Descrição de um modelo do seminr, feita por `plsweb_descrever()` no motor.R. */
export const rModelSchema = z.object({
  constructs: z.array(z.object({ name: z.string(), mode: z.enum(['A', 'B']), items: z.array(z.string()), /** Nomes das dimensões, se for de ordem superior. */ dimensions: z.array(z.string()).optional() })).min(1),
  paths: z.array(z.tuple([z.string(), z.string()])),
  interactions: z.array(z.object({ iv: z.string(), moderator: z.string(), target: z.string() })),
  /** Dados com que o modelo foi estimado, para quando não são os do projeto. */
  columns: z.array(z.object({ name: z.string(), values: z.array(z.number().nullable()) })),
})
export type RModel = z.infer<typeof rModelSchema>

/** Dispõe os constructos em colunas pela distância até as origens do modelo. */
export function fromR(r: RModel, dataset: Dataset | null, name: string): { model: Model; absent: string[] } {
  const depth = new Map<string, number>()
  // As dimensões entram uma coluna antes do constructo que elas medem.
  const links = [...r.paths, ...r.constructs.flatMap((c) => (c.dimensions ?? []).map((d): [string, string] => [d, c.name]))]
  const level = (n: string, seen: string[] = []): number => {
    const known = depth.get(n)
    if (known !== undefined) return known
    if (seen.includes(n)) return 0
    const before = links.filter(([, to]) => to === n).map(([from]) => level(from, [...seen, n]) + 1)
    const d = Math.max(0, ...before)
    depth.set(n, d)
    return d
  }
  const last = Math.max(...r.constructs.map((c) => level(c.name)))
  const rows = new Map<number, number>()
  const constructs = r.constructs.map((c): Construct => {
    const d = level(c.name)
    const row = rows.get(d) ?? 0
    rows.set(d, row + 1)
    return { id: uid('c'), name: c.name, mode: c.mode, items: c.items, ...(c.dimensions ? { dimensions: c.dimensions } : {}), x: d * 300, y: row * 230 + (d % 2) * 90, side: d === 0 ? 'left' : d === last ? 'right' : row === 0 ? 'top' : 'bottom' }
  })
  const id = new Map(constructs.map((c) => [c.name, c.id]))
  for (const c of constructs) if (c.dimensions) c.dimensions = c.dimensions.flatMap((d) => id.get(d) ?? [])
  const paths = r.paths.filter(([a, b]) => id.has(a) && id.has(b)).map(([a, b]) => ({ id: uid('r'), source: id.get(a)!, target: id.get(b)! }))
  const moderations = r.interactions.flatMap((i) => {
    const p = paths.find((x) => x.source === id.get(i.iv) && x.target === id.get(i.target))
    const moderator = id.get(i.moderator)
    return p && moderator ? [{ id: uid('w'), path: p.id, moderator }] : []
  })
  const columns = new Set(dataset?.columns.map((c) => c.name))
  return {
    model: { id: uid('m'), name, constructs, paths, moderations, notes: [] },
    absent: [...new Set(r.constructs.flatMap((c) => c.items))].filter((i) => !columns.has(i)),
  }
}
