/**
 * Formas do diagrama. São SVG com atributos explícitos porque a tela e a
 * figura exportada usam exatamente estes componentes.
 */
import type { Construct, Note } from '../model/types.ts'
import {
  along, ellipseSize, itemAnchor, itemBoxes, noteLines, noteSize, onEllipse, type Point, type Segment,
} from '../model/geometry.ts'
import { formative, ink, line, moderation, mono, muted, paper, problem, reflective, sans } from '../ui/palette.ts'

export function Arrow({ seg, color, width = 1.4, dashed }: { seg: Segment; color: string; width?: number; dashed?: boolean }) {
  const dx = seg.to.x - seg.from.x
  const dy = seg.to.y - seg.from.y
  const len = Math.hypot(dx, dy) || 1
  const [ux, uy] = [dx / len, dy / len]
  const size = 5 + width * 2
  const base = { x: seg.to.x - ux * size, y: seg.to.y - uy * size }
  const half = size * 0.42
  return (
    <g>
      <line
        x1={seg.from.x} y1={seg.from.y} x2={base.x} y2={base.y}
        stroke={color} strokeWidth={width} strokeDasharray={dashed ? '5 4' : undefined}
      />
      <polygon
        points={`${seg.to.x},${seg.to.y} ${base.x - uy * half},${base.y + ux * half} ${base.x + uy * half},${base.y - ux * half}`}
        fill={color}
      />
    </g>
  )
}

export function Chip({ at, text, size = 12, color = ink, strong }: { at: Point; text: string; size?: number; color?: string; strong?: boolean }) {
  if (!text) return null
  const w = text.length * size * 0.6 + 8
  return (
    <g>
      <rect x={at.x - w / 2} y={at.y - size * 0.72} width={w} height={size * 1.44} rx={3} fill={paper} fillOpacity={0.94} stroke="none" />
      <text
        x={at.x} y={at.y + size * 0.35} textAnchor="middle" fontFamily={mono} fontSize={size}
        fontWeight={strong ? 600 : 400} fill={color} stroke="none"
      >
        {text}
      </text>
    </g>
  )
}

const clip = (s: string, chars: number) => (s.length > chars ? `${s.slice(0, chars - 1)}…` : s)

export function ConstructShape({
  c, inner, itemLabels, invalid,
}: {
  c: Construct
  inner?: string
  itemLabels?: string[]
  invalid?: boolean
}) {
  const { rx, ry } = ellipseSize(c.name)
  const tone = c.mode === 'B' ? formative : reflective
  const boxes = itemBoxes(c)
  return (
    <g>
      {boxes.map((b, i) => {
        const end = itemAnchor(b, c.side)
        const start = onEllipse(c, end, 2)
        const seg = c.mode === 'A' ? { from: start, to: end } : { from: end, to: start }
        // Os rótulos ficam alinhados em coluna, perto do indicador, para não se cobrirem.
        const labelAt = along({ from: end, to: start }, c.side === 'left' || c.side === 'right' ? 0.48 : 0.4)
        return (
          <g key={c.items[i]}>
            <Arrow seg={seg} color={line} width={1.1} />
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={2} fill={paper} stroke={line} />
            <text x={b.x + b.w / 2} y={b.y + 15} textAnchor="middle" fontFamily={mono} fontSize={11.5} fill={ink}>
              {clip(c.items[i], 19)}
            </text>
            {itemLabels?.[i] ? <Chip at={labelAt} text={itemLabels[i]} size={10.5} color={muted} /> : null}
          </g>
        )
      })}
      <ellipse
        cx={c.x} cy={c.y} rx={rx} ry={ry} fill={invalid ? paper : tone.fill} stroke={invalid ? problem : tone.stroke}
        strokeWidth={1.6} strokeDasharray={invalid ? '5 4' : undefined}
      />
      <text
        x={c.x} y={c.y + (inner ? -2 : 5)} textAnchor="middle" fontFamily={sans} fontSize={14} fontWeight={600} fill={ink}
      >
        {clip(c.name || '?', 25)}
      </text>
      {inner ? (
        <text x={c.x} y={c.y + 15} textAnchor="middle" fontFamily={mono} fontSize={11.5} fill={tone.stroke}>
          {inner}
        </text>
      ) : null}
    </g>
  )
}

export function PathShape({ seg, label, labelAt, weak, selected }: { seg: Segment; label?: string; labelAt: number; weak?: boolean; selected?: boolean }) {
  return (
    <g>
      <Arrow seg={seg} color={selected ? reflective.stroke : weak ? line : ink} width={selected ? 2.4 : 1.6} dashed={weak} />
      {label ? <Chip at={along(seg, labelAt)} text={label} strong /> : null}
    </g>
  )
}

/** Ligação com uma dimensão: fina e cinza, como a de um indicador, para não parecer uma hipótese. */
export function DimensionShape({ seg, label }: { seg: Segment; label?: string }) {
  return (
    <g>
      <Arrow seg={seg} color={line} width={1.1} />
      {label ? <Chip at={along(seg, 0.5)} text={label} size={10.5} color={muted} /> : null}
    </g>
  )
}

export function ModerationShape({ seg, label, selected }: { seg: Segment; label?: string; selected?: boolean }) {
  return (
    <g>
      <Arrow seg={seg} color={moderation} width={selected ? 2.4 : 1.4} dashed />
      {label ? <Chip at={along(seg, 0.5)} text={label} color={moderation} strong /> : null}
    </g>
  )
}

export function NoteShape({ note }: { note: Note }) {
  const { w, h } = noteSize(note.text)
  return (
    <g>
      <rect x={note.x} y={note.y} width={w} height={h} fill="#fdf8dc" stroke="#d9cd8a" />
      {noteLines(note.text).map((l, i) => (
        <text key={i} x={note.x + 10} y={note.y + 21 + i * 17} fontFamily={sans} fontSize={12.5} fill={ink}>
          {l}
        </text>
      ))}
    </g>
  )
}
