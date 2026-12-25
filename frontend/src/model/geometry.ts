/**
 * Medidas do desenho. A tela e a exportação em SVG usam as mesmas funções,
 * por isso a figura exportada é igual ao que se vê.
 */
import type { Construct, Model, Side } from './types.ts'

export interface Point {
  x: number
  y: number
}
export interface Box extends Point {
  w: number
  h: number
}

const CHAR = 7.4
const ITEM_H = 22
const GAP = 6
const REACH = 72

export function ellipseSize(name: string): { rx: number; ry: number } {
  return { rx: Math.min(104, Math.max(54, (name.length * CHAR) / 2 + 18)), ry: 34 }
}

export function itemWidth(items: string[]): number {
  const longest = items.reduce((m, i) => Math.max(m, i.length), 0)
  return Math.min(150, Math.max(58, longest * CHAR + 14))
}

/** Caixas dos indicadores em coordenadas do desenho. */
export function itemBoxes(c: Construct): Box[] {
  if (c.collapsed || !c.items.length) return []
  const { rx, ry } = ellipseSize(c.name)
  const w = itemWidth(c.items)
  const n = c.items.length
  if (c.side === 'left' || c.side === 'right') {
    const total = n * ITEM_H + (n - 1) * GAP
    const x = c.side === 'left' ? c.x - rx - REACH - w : c.x + rx + REACH
    return c.items.map((_, i) => ({ x, y: c.y - total / 2 + i * (ITEM_H + GAP), w, h: ITEM_H }))
  }
  const total = n * w + (n - 1) * GAP
  const y = c.side === 'top' ? c.y - ry - REACH - ITEM_H : c.y + ry + REACH
  return c.items.map((_, i) => ({ x: c.x - total / 2 + i * (w + GAP), y, w, h: ITEM_H }))
}

/** Retângulo que envolve elipse e indicadores. */
export function bounds(c: Construct): Box {
  const { rx, ry } = ellipseSize(c.name)
  let [x0, y0, x1, y1] = [c.x - rx, c.y - ry, c.x + rx, c.y + ry]
  for (const b of itemBoxes(c)) {
    x0 = Math.min(x0, b.x)
    y0 = Math.min(y0, b.y)
    x1 = Math.max(x1, b.x + b.w)
    y1 = Math.max(y1, b.y + b.h)
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

/** Ponto da elipse de `c` na direção de `to`. */
export function onEllipse(c: Pick<Construct, 'x' | 'y' | 'name'>, to: Point, extra = 0): Point {
  const { rx, ry } = ellipseSize(c.name)
  const dx = to.x - c.x
  const dy = to.y - c.y
  const k = Math.hypot(dx / (rx + extra), dy / (ry + extra)) || 1
  return { x: c.x + dx / k, y: c.y + dy / k }
}

export function insideEllipse(c: Construct, p: Point): boolean {
  const { rx, ry } = ellipseSize(c.name)
  return ((p.x - c.x) / rx) ** 2 + ((p.y - c.y) / ry) ** 2 <= 1
}

/** Extremidade do indicador voltada para o constructo. */
export function itemAnchor(b: Box, side: Side): Point {
  if (side === 'left') return { x: b.x + b.w, y: b.y + b.h / 2 }
  if (side === 'right') return { x: b.x, y: b.y + b.h / 2 }
  if (side === 'top') return { x: b.x + b.w / 2, y: b.y + b.h }
  return { x: b.x + b.w / 2, y: b.y }
}

export interface Segment {
  from: Point
  to: Point
}

export const along = (s: Segment, k: number): Point => ({
  x: s.from.x + (s.to.x - s.from.x) * k,
  y: s.from.y + (s.to.y - s.from.y) * k,
})

export function pathSegment(a: Construct, b: Construct): Segment {
  return { from: onEllipse(a, b), to: onEllipse(b, a, 3) }
}

/** Seta entre o constructo de ordem superior e uma dimensão: sai dele se for reflexivo, chega se for formativo. */
export const dimensionSegment = (higher: Construct, dimension: Construct): Segment =>
  higher.mode === 'A' ? pathSegment(higher, dimension) : pathSegment(dimension, higher)

/** Posição, no caminho, em que chega a seta do k-ésimo moderador. */
export const moderationStop = (k: number): number => Math.min(0.85, 0.55 + k * 0.14)

const LABEL = { w: 52, h: 18 }
const hits = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

/**
 * Posição do rótulo em cada caminho: o meio da seta ou o ponto livre mais
 * próximo, sem cobrir constructos, indicadores, cargas nem outros rótulos.
 */
export function labelStops(m: Model): Map<string, number> {
  const byId = new Map(m.constructs.map((c) => [c.id, c]))
  const taken: Box[] = m.constructs.flatMap((c) => {
    const { rx, ry } = ellipseSize(c.name)
    const items = itemBoxes(c)
    // A carga fica entre o indicador e a elipse; reserva a faixa inteira.
    const reach = items.map((b): Box => {
      const a = itemAnchor(b, c.side)
      const e = onEllipse(c, a)
      return { x: Math.min(a.x, e.x) - 18, y: Math.min(a.y, e.y) - 6, w: Math.abs(a.x - e.x) + 36, h: Math.abs(a.y - e.y) + 12 }
    })
    return [{ x: c.x - rx, y: c.y - ry, w: rx * 2, h: ry * 2 }, ...items, ...(items.length > 3 ? [] : reach)]
  })
  const out = new Map<string, number>()
  for (const p of m.paths) {
    const [a, b] = [byId.get(p.source), byId.get(p.target)]
    if (!a || !b) continue
    const seg = pathSegment(a, b)
    const moderated = m.moderations.some((x) => x.path === p.id)
    // A metade final de um caminho moderado recebe as setas dos moderadores.
    const options = moderated ? [0.3, 0.25, 0.35, 0.2, 0.4] : [0.5, 0.44, 0.56, 0.38, 0.62, 0.32, 0.68, 0.26, 0.74, 0.2, 0.8]
    const box = (k: number): Box => {
      const c = along(seg, k)
      return { x: c.x - LABEL.w / 2, y: c.y - LABEL.h / 2, ...LABEL }
    }
    const stop = options.find((k) => !taken.some((t) => hits(box(k), t))) ?? options[0]
    taken.push(box(stop))
    out.set(p.id, stop)
  }
  return out
}

export function distanceToSegment(p: Point, s: Segment): number {
  const dx = s.to.x - s.from.x
  const dy = s.to.y - s.from.y
  const len = dx * dx + dy * dy || 1
  const k = Math.max(0, Math.min(1, ((p.x - s.from.x) * dx + (p.y - s.from.y) * dy) / len))
  const q = along(s, k)
  return Math.hypot(p.x - q.x, p.y - q.y)
}

export function modelBounds(m: Model): Box {
  const boxes = [
    ...m.constructs.map(bounds),
    ...m.notes.map((n) => ({ x: n.x, y: n.y, ...noteSize(n.text) })),
  ]
  if (!boxes.length) return { x: 0, y: 0, w: 400, h: 200 }
  const x = Math.min(...boxes.map((b) => b.x))
  const y = Math.min(...boxes.map((b) => b.y))
  return {
    x,
    y,
    w: Math.max(...boxes.map((b) => b.x + b.w)) - x,
    h: Math.max(...boxes.map((b) => b.y + b.h)) - y,
  }
}

export const NOTE_WIDTH = 180
export function noteLines(text: string): string[] {
  return text.split('\n').flatMap((line) => {
    const out: string[] = []
    let cur = ''
    for (const word of line.split(' ')) {
      if ((cur + ' ' + word).trim().length > 26 && cur) {
        out.push(cur)
        cur = word
      } else cur = (cur + ' ' + word).trim()
    }
    return [...out, cur]
  })
}
export function noteSize(text: string): { w: number; h: number } {
  return { w: NOTE_WIDTH, h: Math.max(1, noteLines(text).length) * 17 + 18 }
}
