import { renderToStaticMarkup } from 'react-dom/server'
import { translator, useT, type Lang } from '../i18n.ts'
import { ink, muted, sans } from '../ui/palette.ts'
import type { GraphPlot } from './types.ts'

const [W, H] = [560, 440]
const PAD = 46
const FILL = ['#cfe6ea', '#fbdcc0', '#ddd3ee', '#d3e8cf', '#f5cfd3', '#fbeeb4', '#d5dce2', '#c9dcf5', '#ecd9c6', '#dff0e4']
const [PLUS, MINUS] = ['#1f6f7d', '#b3362b']
const short = (s: string) => s.length <= 6

/** Nós e ligações: a espessura é a força, a cor e o traço são o sinal, o fundo é o grupo. */
export function Graph({ plot, lang }: { plot: GraphPlot; lang: Lang }) {
  const t = translator(lang)
  const X = (v: number) => PAD + v * (W - 2 * PAD)
  const Y = (v: number) => PAD + v * (H - 2 * PAD - 26)
  const top = plot.top ?? Math.max(...plot.edges.map((e) => Math.abs(e.v)), 1e-9)
  const R = plot.nodes.length > 25 ? 14 : 18
  const groups = [...new Set(plot.nodes.map((n) => n.group))]
  return (
    <>
      {[...plot.edges].sort((a, b) => Math.abs(a.v) - Math.abs(b.v)).map((e) => {
        const [a, b] = [plot.nodes[e.a], plot.nodes[e.b]]
        const s = Math.abs(e.v) / top
        return <line key={`${e.a}-${e.b}`} x1={X(a.x)} y1={Y(a.y)} x2={X(b.x)} y2={Y(b.y)} stroke={e.v > 0 ? PLUS : MINUS} strokeWidth={0.6 + 7 * s} strokeOpacity={0.25 + 0.6 * s} strokeDasharray={e.v > 0 ? undefined : '6 4'} />
      })}
      {plot.nodes.map((n) => (
        <g key={n.name}>
          <circle cx={X(n.x)} cy={Y(n.y)} r={R} fill={FILL[n.group % FILL.length]} stroke={ink} strokeWidth="1.2"><title>{n.name}</title></circle>
          <text x={X(n.x)} y={Y(n.y) + (short(n.name) ? 4 : R + 12)} textAnchor="middle" fontSize={short(n.name) ? (n.name.length > 4 ? 9.5 : 11.5) : 10.5} fill={ink} stroke={short(n.name) ? 'none' : '#fff'} strokeWidth="3" paintOrder="stroke">{n.name.length > 18 ? `${n.name.slice(0, 17)}…` : n.name}</text>
        </g>
      ))}
      <g fontSize="11" fill={muted}>
        <line x1={PAD} x2={PAD + 26} y1={H - 12} y2={H - 12} stroke={PLUS} strokeWidth="4" /><text x={PAD + 32} y={H - 8}>{t('sobem juntas', 'rise together')}</text>
        <line x1={PAD + 122} x2={PAD + 148} y1={H - 12} y2={H - 12} stroke={MINUS} strokeWidth="4" strokeDasharray="6 4" /><text x={PAD + 154} y={H - 8}>{t('uma sobe, a outra desce', 'one rises, the other falls')}</text>
        {groups.length > 1 ? <text x={W - PAD} y={H - 8} textAnchor="end">{plot.by}</text> : null}
      </g>
    </>
  )
}
export function GraphChart({ plot }: { plot: GraphPlot }) {
  const { lang } = useT()
  return (
    <figure className="chart">
      <figcaption>{plot.title}</figcaption>
      <div className="chart-area"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={plot.title} fontFamily={sans}><Graph plot={plot} lang={lang} /></svg></div>
    </figure>
  )
}
export function graphSvg(plot: GraphPlot, lang: Lang): { svg: string; width: number; height: number } {
  const svg = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} fontFamily={sans}>
      <rect width={W} height={H} fill="#ffffff" />
      <Graph plot={plot} lang={lang} />
    </svg>,
  )
  return { svg, width: W, height: H }
}
