import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { formatNumber, translator, useT, type Lang } from '../i18n.ts'
import { ink, line, muted, sans } from '../ui/palette.ts'
import type { SlopePlot } from './types.ts'

/** Nível do moderador é ordenado: um só tom, do claro ao escuro, com traço diferente. */
const COLORS = ['#5b9aa5', '#1f6f7d', '#0b343c']
const DASH = ['2 4', '8 4', undefined]
const W = 480
const H = 300
const M = { left: 54, right: 96, top: 16, bottom: 46 }

/** Posições dos rótulos no fim das linhas, afastadas para não se cobrirem. */
function spread(values: number[], gap: number): number[] {
  const order = values.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0])
  const out = [...values]
  let last = -Infinity
  for (const [v, i] of order) {
    out[i] = Math.max(v, last + gap)
    last = out[i]
  }
  const shift = order.reduce((s, [v, i]) => s + (out[i] - v), 0) / values.length
  return out.map((v) => v - shift)
}

const px = (x: number) => M.left + ((x + 1) / 2) * (W - M.left - M.right)
function scale(plot: SlopePlot) {
  const all = plot.lines.flatMap((l) => [l.low, l.high])
  const reach = Math.max(0.1, ...all.map(Math.abs))
  const step = reach <= 0.25 ? 0.1 : reach <= 0.6 ? 0.25 : 0.5
  const top = Math.ceil((reach * 1.02) / step) * step
  const ticks = Array.from({ length: Math.round((2 * top) / step) + 1 }, (_, i) => -top + i * step)
  const py = (y: number) => M.top + ((top - y) / (2 * top)) * (H - M.top - M.bottom)
  return { py, ticks, step }
}

/** Eixos, linhas e rótulos, sem depender da interface: o documento de passos usa o mesmo desenho. */
export function SlopeLines({ plot, lang }: { plot: SlopePlot; lang: Lang }) {
  const t = translator(lang)
  const { py, ticks, step } = scale(plot)
  const ends = spread(plot.lines.map((l) => py(l.high)), 15)
  return (
    <>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={M.left} x2={W - M.right} y1={py(v)} y2={py(v)} stroke={Math.abs(v) < 1e-9 ? line : '#e6eaec'} />
          <text x={M.left - 8} y={py(v) + 4} textAnchor="end" fontSize="11" fill={muted}>{formatNumber(v, lang, step < 0.5 ? 2 : 1)}</text>
        </g>
      ))}
      {[-1, 0, 1].map((v) => (
        <text key={v} x={px(v)} y={H - M.bottom + 18} textAnchor="middle" fontSize="11" fill={muted}>
          {v < 0 ? t('−1 DP', '−1 SD') : v > 0 ? t('+1 DP', '+1 SD') : t('média', 'mean')}
        </text>
      ))}
      <text x={(px(-1) + px(1)) / 2} y={H - 8} textAnchor="middle" fontSize="12" fill={ink}>{plot.x}</text>
      <text transform={`translate(13 ${(M.top + H - M.bottom) / 2}) rotate(-90)`} textAnchor="middle" fontSize="12" fill={ink}>{plot.y}</text>
      {plot.lines.map((l, i) => (
        <g key={l.level}>
          <line x1={px(-1)} y1={py(l.low)} x2={px(1)} y2={py(l.high)} stroke={COLORS[i]} strokeWidth="2" strokeDasharray={DASH[i]} />
          <text x={px(1) + 8} y={ends[i] + 4} fontSize="11.5" fill={ink}>{l.level}</text>
        </g>
      ))}
    </>
  )
}
export const SLOPE_SIZE = { width: W, height: H, font: sans }

export function SlopeChart({ plot, interactive = true }: { plot: SlopePlot; interactive?: boolean }) {
  const { t, lang } = useT()
  const [at, setAt] = useState<number | null>(null)
  const f = (v: number, d = 3) => formatNumber(v, lang, d)
  const { py } = scale(plot)
  const value = (l: SlopePlot['lines'][number], x: number) => l.low + ((x + 1) / 2) * (l.high - l.low)

  const move = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = (((e.clientX - r.left) / r.width) * W - M.left) / (W - M.left - M.right)
    setAt(Math.round(Math.max(0, Math.min(1, x)) * 8) / 4 - 1)
  }
  const key = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    setAt((v) => Math.max(-1, Math.min(1, (v ?? 0) + (e.key === 'ArrowLeft' ? -0.25 : 0.25))))
  }
  const title = t(`Efeito de ${plot.x} em ${plot.y} para três níveis de ${plot.moderator}`, `Effect of ${plot.x} on ${plot.y} at three levels of ${plot.moderator}`)
  return (
    <figure className="chart">
      <figcaption>{title}</figcaption>
      <div className="legend">
        <span>{plot.moderator}:</span>
        {plot.lines.map((l, i) => (
          <span key={l.level}>
            <svg width="26" height="8" aria-hidden="true"><line x1="1" x2="25" y1="4" y2="4" stroke={COLORS[i]} strokeWidth="2" strokeDasharray={DASH[i]} /></svg>
            {l.level}
          </span>
        ))}
      </div>
      <div className="chart-area">
        <svg
          viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} fontFamily={sans} tabIndex={interactive ? 0 : undefined}
          onPointerMove={interactive ? move : undefined} onPointerLeave={() => setAt(null)} onKeyDown={key} onBlur={() => setAt(null)}
        >
          <SlopeLines plot={plot} lang={lang} />
          {at !== null ? <line x1={px(at)} x2={px(at)} y1={M.top} y2={H - M.bottom} stroke={muted} /> : null}
          {at !== null ? plot.lines.map((l, i) => <circle key={l.level} cx={px(at)} cy={py(value(l, at))} r="4.5" fill={COLORS[i]} stroke="#fff" strokeWidth="2" />) : null}
        </svg>
        {at !== null ? (
          <div className="chart-tip" style={{ left: `${(px(at) / W) * 100}%` }} data-side={at > 0 ? 'left' : 'right'}>
            <small>{plot.x} = {f(at, 2)} {t('DP', 'SD')}</small>
            {[...plot.lines].map((l, i) => (
              <div key={l.level}>
                <svg width="16" height="6" aria-hidden="true"><line x1="0" x2="16" y1="3" y2="3" stroke={COLORS[i]} strokeWidth="2" strokeDasharray={DASH[i]} /></svg>
                <b>{f(value(l, at))}</b> {l.level}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </figure>
  )
}
