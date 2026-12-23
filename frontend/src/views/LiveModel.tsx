import { useEffect, useRef } from 'react'
import { useT, formatNumber } from '../i18n.ts'

const NS = 'http://www.w3.org/2000/svg'
type Point = { x: number; y: number }
/** O modelo simples do livro, com os valores publicados. Posições em partes da área. */
const NODES = [
  { name: 'COMP', x: 0.56, y: 0.2, items: 3, turn: -2.3, r2: null },
  { name: 'LIKE', x: 0.55, y: 0.72, items: 3, turn: 2.3, r2: null },
  { name: 'CUSA', x: 0.715, y: 0.4, items: 1, turn: -1.57, r2: 0.295 },
  { name: 'CUSL', x: 0.915, y: 0.56, items: 0, turn: 0, r2: 0.562 },
]
const PATHS = [[0, 2, 0.162], [1, 2, 0.424], [0, 3, 0.009], [1, 3, 0.342], [2, 3, 0.504]] as const

const edge = (c: Point, rx: number, ry: number, to: Point): Point => {
  const a = Math.atan2((to.y - c.y) / ry, (to.x - c.x) / rx)
  return { x: c.x + rx * Math.cos(a), y: c.y + ry * Math.sin(a) }
}

/** Desenha dentro do SVG e devolve como parar. Fora do React: muda 60 vezes por segundo. */
function animate(svg: SVGSVGElement, number: (v: number) => string): () => void {
  const make = (parent: Element, tag: string, attrs: Record<string, string | number> = {}) => {
    const e = document.createElementNS(NS, tag)
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v))
    parent.append(e)
    return e
  }
  const put = (e: Element, attrs: Record<string, number | string>) => {
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v))
  }
  const [lines, dots, front] = [make(svg, 'g'), make(svg, 'g'), make(svg, 'g')]
  const paths = PATHS.map(([a, b, v]) => {
    const weak = v < 0.05
    const label = make(front, 'text', { class: 'live-value' })
    label.textContent = number(v)
    return {
      a, b, v, label,
      line: make(lines, 'path', { class: 'live-path', 'stroke-width': 1 + v * 9, opacity: weak ? 0.25 : 0.9 }),
      head: make(lines, 'path', { class: 'live-head', opacity: weak ? 0.25 : 1 }),
      pulses: weak ? [] : [0, 1, 2].map(() => make(dots, 'circle', { class: 'live-pulse', r: 2 + v * 7 })),
    }
  })
  const nodes = NODES.map((n) => {
    const g = make(front, 'g')
    const items = Array.from({ length: n.items }, () => ({ line: make(g, 'line', { class: 'live-link' }), box: make(g, 'rect', { class: 'live-item', width: 46, height: 22, rx: 6 }) }))
    const shape = make(g, 'ellipse', { class: `live-node ${n.name === 'CUSL' ? 'is-end' : ''}` })
    const name = make(g, 'text', { class: 'live-name' })
    name.textContent = n.name
    const r2 = make(g, 'text', { class: 'live-r2' })
    r2.textContent = n.r2 === null ? '' : `R² ${number(n.r2)}`
    return { ...n, items, shape, name, r2, at: null as Point | null, v: { x: 0, y: 0 } }
  })

  const mouse = { x: -999, y: -999 }
  const move = (e: PointerEvent) => {
    const b = svg.getBoundingClientRect()
    mouse.x = e.clientX - b.left
    mouse.y = e.clientY - b.top
  }
  const draw = (t: number) => {
    const [w, h] = [svg.clientWidth, svg.clientHeight]
    if (!w || !h) return
    const small = w < 760
    const rx = small ? 46 : Math.min(92, w * 0.062)
    const ry = rx * 0.62
    for (const [i, n] of nodes.entries()) {
      const home = {
        x: (small ? (n.x - 0.5) * 1.75 + 0.12 : n.x) * w + Math.sin(t * 0.55 + i * 1.7) * (small ? 6 : 12),
        // Em tela estreita o desenho fica no alto, e o texto embaixo.
        y: (small ? (n.y * 0.62 + 0.02) * Math.min(h, 540) : (n.y * 0.86 + 0.06) * h) + Math.cos(t * 0.43 + i * 2.1) * (small ? 6 : 14),
      }
      const p = (n.at ??= { ...home })
      const [dx, dy] = [p.x - mouse.x, p.y - mouse.y]
      const d = Math.hypot(dx, dy) || 1
      const push = d < 190 ? ((190 - d) / 190) * 2.4 : 0
      n.v.x = (n.v.x + (home.x - p.x) * 0.02 + (dx / d) * push) * 0.88
      n.v.y = (n.v.y + (home.y - p.y) * 0.02 + (dy / d) * push) * 0.88
      p.x += n.v.x
      p.y += n.v.y
      put(n.shape, { cx: p.x, cy: p.y, rx, ry })
      put(n.name, { x: p.x, y: p.y - (n.r2.textContent ? ry * 0.16 : 0), 'font-size': rx * 0.26 })
      put(n.r2, { x: p.x, y: p.y + ry * 0.27, 'font-size': Math.max(11, rx * 0.165) })
      n.items.forEach((o, j) => {
        const a = n.turn + (j - (n.items.length - 1) / 2) * 0.5 + Math.sin(t * 0.7 + j + i) * 0.05
        const q = { x: p.x + Math.cos(a) * rx * 1.75, y: p.y + Math.sin(a) * rx * 1.5 }
        put(o.box, { x: q.x - 23, y: q.y - 11, visibility: small ? 'hidden' : 'visible' })
        put(o.line, { x1: p.x, y1: p.y, x2: q.x, y2: q.y, visibility: small ? 'hidden' : 'visible' })
      })
    }
    for (const e of paths) {
      const [a, b] = [nodes[e.a].at!, nodes[e.b].at!]
      const bend = { x: (a.x + b.x) / 2 + (b.y - a.y) * 0.1, y: (a.y + b.y) / 2 - (b.x - a.x) * 0.1 }
      const [p, r] = [edge(a, rx, ry, bend), edge(b, rx + 14, ry + 14, bend)]
      const at = (k: number): Point => ({ x: (1 - k) ** 2 * p.x + 2 * (1 - k) * k * bend.x + k * k * r.x, y: (1 - k) ** 2 * p.y + 2 * (1 - k) * k * bend.y + k * k * r.y })
      put(e.line, { d: `M${p.x},${p.y}Q${bend.x},${bend.y} ${r.x},${r.y}` })
      const [angle, z] = [Math.atan2(r.y - bend.y, r.x - bend.x), 7 + e.v * (small ? 7 : 13)]
      put(e.head, { d: `M${[0, 2.4, -2.4].map((o) => `${r.x + Math.cos(angle + o) * z},${r.y + Math.sin(angle + o) * z}`).join('L')}Z` })
      // Quanto maior o coeficiente, mais grossa a seta e mais rápido o pulso.
      e.pulses.forEach((c, j) => {
        const q = at((t * (0.08 + e.v * 0.32) + j / 3) % 1)
        put(c, { cx: q.x, cy: q.y })
      })
      const q = at(0.42)
      put(e.label, { x: q.x, y: q.y, visibility: small ? 'hidden' : 'visible' })
    }
  }

  let frame = 0
  let visible = true
  const tick = (ms: number) => {
    draw(ms / 1000 + 20)
    frame = visible ? requestAnimationFrame(tick) : 0
  }
  const clean = () => svg.replaceChildren()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const still = new ResizeObserver(() => {
      nodes.forEach((n) => { n.at = null })
      draw(20)
    })
    still.observe(svg)
    return () => {
      still.disconnect()
      clean()
    }
  }
  // Rolou para os exemplos: para de desenhar e poupa o processador.
  const watch = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
    if (visible && !frame) frame = requestAnimationFrame(tick)
  })
  watch.observe(svg)
  frame = requestAnimationFrame(tick)
  window.addEventListener('pointermove', move)
  return () => {
    cancelAnimationFrame(frame)
    watch.disconnect()
    window.removeEventListener('pointermove', move)
    clean()
  }
}

/** Enfeite da tela inicial: o modelo do livro, vivo. */
export function LiveModel() {
  const { lang } = useT()
  const svg = useRef<SVGSVGElement>(null)
  useEffect(() => animate(svg.current!, (v) => formatNumber(v, lang)), [lang])
  return <svg ref={svg} className="live-model" aria-hidden="true" />
}
