import type { ElkNode } from 'elkjs/lib/elk-api'
import { bounds, ellipseSize } from './geometry.ts'
import { dimensionOwners, type Construct, type Model, type Side } from './types.ts'

export type AlignKind = 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom' | 'spreadX' | 'spreadY'

/** Novas posições dos constructos selecionados. */
export function align(items: Construct[], kind: AlignKind): Map<string, { x: number; y: number }> {
  const out = new Map(items.map((c) => [c.id, { x: c.x, y: c.y }]))
  if (items.length < 2) return out
  const rx = (c: Construct) => ellipseSize(c.name).rx
  const ry = (c: Construct) => ellipseSize(c.name).ry
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
  const set = (f: (c: Construct) => Partial<{ x: number; y: number }>) =>
    items.forEach((c) => out.set(c.id, { ...out.get(c.id)!, ...f(c) }))
  if (kind === 'left') {
    const m = Math.min(...items.map((c) => c.x - rx(c)))
    set((c) => ({ x: m + rx(c) }))
  } else if (kind === 'right') {
    const m = Math.max(...items.map((c) => c.x + rx(c)))
    set((c) => ({ x: m - rx(c) }))
  } else if (kind === 'top') {
    const m = Math.min(...items.map((c) => c.y - ry(c)))
    set((c) => ({ y: m + ry(c) }))
  } else if (kind === 'bottom') {
    const m = Math.max(...items.map((c) => c.y + ry(c)))
    set((c) => ({ y: m - ry(c) }))
  } else if (kind === 'centerX') set(() => ({ x: mean(items.map((c) => c.x)) }))
  else if (kind === 'centerY') set(() => ({ y: mean(items.map((c) => c.y)) }))
  else {
    const axis = kind === 'spreadX' ? 'x' : 'y'
    const sorted = [...items].sort((a, b) => a[axis] - b[axis])
    const first = sorted[0][axis]
    const step = (sorted[sorted.length - 1][axis] - first) / (sorted.length - 1)
    sorted.forEach((c, i) => out.set(c.id, { ...out.get(c.id)!, [axis]: first + i * step }))
  }
  return out
}

/** Último constructo de uma cadeia: suas dimensões ficam depois dele; as dos demais, antes. */
const ends = (model: Model, c: Construct) => model.paths.some((p) => p.target === c.id) && !model.paths.some((p) => p.source === c.id)

function sides(model: Model): Map<string, Side> {
  const owner = dimensionOwners(model)
  return new Map(
    model.constructs.map((c) => {
      const above = owner.get(c.id)
      if (above) return [c.id, ends(model, above) ? 'right' : 'left'] as const
      const enters = model.paths.some((p) => p.target === c.id)
      const leaves = model.paths.some((p) => p.source === c.id)
      return [c.id, !enters ? 'left' : !leaves ? 'right' : 'bottom'] as const
    }),
  )
}

/** Organização automática em camadas, da esquerda para a direita. */
export async function autoLayout(model: Model): Promise<Construct[]> {
  const { default: ELK } = await import('elkjs/lib/elk.bundled.js')
  const side = sides(model)
  const placed = model.constructs.map((c) => ({ ...c, side: side.get(c.id)!, x: 0, y: 0 }))
  const box = new Map(placed.map((c) => [c.id, bounds(c)]))
  const moderated = model.moderations.flatMap((m) => {
    const p = model.paths.find((q) => q.id === m.path)
    return p ? [{ id: m.id, sources: [m.moderator], targets: [p.target] }] : []
  })
  const graph: ElkNode = await new ELK().layout({
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'RIGHT',
      'elk.spacing.nodeNode': '46',
      'elk.layered.spacing.nodeNodeBetweenLayers': '110',
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
    },
    children: placed.map((c) => ({ id: c.id, width: box.get(c.id)!.w, height: box.get(c.id)!.h })),
    edges: [...placed.flatMap((c) => (c.dimensions ?? []).map((d) => (ends(model, c) ? { id: `${c.id}>${d}`, sources: [c.id], targets: [d] } : { id: `${c.id}>${d}`, sources: [d], targets: [c.id] }))), ...model.paths.map((p) => ({ id: p.id, sources: [p.source], targets: [p.target] })), ...moderated],
  })
  const at = new Map((graph.children ?? []).map((n) => [n.id, n]))
  // Constructos do meio na metade de cima recebem os indicadores em cima.
  const middle = (graph.height ?? 0) / 2
  return placed.map((c) => {
    const n = at.get(c.id)!
    const b = box.get(c.id)!
    const x = Math.round((n.x ?? 0) - b.x)
    let y = Math.round((n.y ?? 0) - b.y)
    if (c.side === 'bottom' && (n.y ?? 0) + b.h / 2 < middle) {
      y = Math.round((n.y ?? 0) + b.h - ellipseSize(c.name).ry)
      return { ...c, x, y, side: 'top' as const }
    }
    return { ...c, x, y }
  })
}
