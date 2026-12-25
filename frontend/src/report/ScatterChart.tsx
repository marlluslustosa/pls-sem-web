import { renderToStaticMarkup } from 'react-dom/server'
import { formatNumber, useT, type Lang } from '../i18n.ts'
import { ink, line, muted, reflective, sans } from '../ui/palette.ts'
import type { ScatterPlot } from './types.ts'

const W = 480
const H = 320
const M = { left: 54, right: 24, top: 16, bottom: 46 }
const LINES = [{ color: '#1f6f7d', dash: undefined }, { color: '#9a5b13', dash: '7 4' }, { color: '#9a5b13', dash: '7 4' }]
/** Azul-petróleo, laranja, roxo, verde, vermelho e cinza; o traço também muda, para impressão em preto e branco. */
const GROUPS = [['#1f6f7d', undefined], ['#c2691c', '7 4'], ['#6a4c93', '2 3'], ['#3f7d3a', '10 3 2 3'], ['#a8323e', '4 2'], ['#5b6770', '12 5']].map(([color, dash]) => ({ color: color!, dash }))
const styleOf = (plot: ScatterPlot, i: number) => {
  // Uma linha sem nome continua a anterior, como a outra ponta de uma faixa.
  if (plot.distinct) while (i && !plot.lines![i].name) i--
  return plot.distinct ? GROUPS[i % GROUPS.length] : LINES[i % LINES.length]
}

function ticks([lo, hi]: [number, number]): number[] {
  const raw = (hi - lo) / 5
  const unit = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((k) => k * unit).find((s) => s >= raw * 0.999)!
  const out: number[] = []
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-6; v += step) out.push(Math.abs(v) < step * 1e-6 ? 0 : v)
  return out
}
/** Casas que mostram o passo inteiro: 2,5 precisa de uma, 0,25 de duas. */
const digits = (v: number[]) => (v.length < 2 ? 1 : [0, 1, 2].find((d) => { const s = (v[1] - v[0]) * 10 ** d; return s > 0.5 && Math.abs(s - Math.round(s)) < 1e-6 }) ?? 3)

/** Pontos, linhas e a região destacada, sem depender da interface: as exportações usam o mesmo desenho. */
export function Scatter({ plot, lang }: { plot: ScatterPlot; lang: Lang }) {
  const px = (x: number) => M.left + ((x - plot.xRange[0]) / (plot.xRange[1] - plot.xRange[0])) * (W - M.left - M.right)
  const py = (y: number) => H - M.bottom - ((y - plot.yRange[0]) / (plot.yRange[1] - plot.yRange[0])) * (H - M.top - M.bottom)
  const [tx, ty] = [plot.whole ? ticks(plot.xRange).filter(Number.isInteger) : ticks(plot.xRange), ticks(plot.yRange)]
  const many = plot.points.length > 40
  // Rótulos vizinhos se afastam na vertical, para não se cobrirem.
  const labels = plot.points.filter((q) => q.name).map((q) => ({ q, x: px(q.x), y: py(q.y), at: py(q.y) + 4 })).sort((a, b) => a.y - b.y)
  labels.forEach((l, i) => {
    for (const k of labels.slice(0, i)) if (Math.abs(k.x - l.x) < 90 && l.at - k.at < 13) l.at = k.at + 13
  })
  return (
    <>
      {plot.cross && plot.zone ? <rect x={px(plot.cross.x)} y={py(plot.cross.y)} width={W - M.right - px(plot.cross.x)} height={H - M.bottom - py(plot.cross.y)} fill="#f8ead9" opacity="0.6" /> : null}
      {ty.map((v) => (
        <g key={v}>
          <line x1={M.left} x2={W - M.right} y1={py(v)} y2={py(v)} stroke="#e6eaec" />
          <text x={M.left - 8} y={py(v) + 4} textAnchor="end" fontSize="11" fill={muted}>{formatNumber(plot.mirror ? Math.abs(v) : v, lang, digits(ty))}</text>
        </g>
      ))}
      {tx.map((v) => <text key={v} x={px(v)} y={H - M.bottom + 18} textAnchor="middle" fontSize="11" fill={muted}>{formatNumber(v, lang, plot.whole ? 0 : digits(tx))}</text>)}
      <line x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} stroke={line} />
      <text x={(M.left + W - M.right) / 2} y={H - 8} textAnchor="middle" fontSize="12" fill={ink}>{plot.x}</text>
      <text transform={`translate(13 ${(M.top + H - M.bottom) / 2}) rotate(-90)`} textAnchor="middle" fontSize="12" fill={ink}>{plot.y}</text>
      {plot.zero ? <line x1={M.left} x2={W - M.right} y1={py(0)} y2={py(0)} stroke={muted} strokeWidth="1.5" /> : null}
      {plot.cross ? (
        <g stroke={line} strokeDasharray="4 4">
          <line x1={px(plot.cross.x)} x2={px(plot.cross.x)} y1={M.top} y2={H - M.bottom} />
          <line x1={M.left} x2={W - M.right} y1={py(plot.cross.y)} y2={py(plot.cross.y)} />
        </g>
      ) : null}
      {plot.cross && plot.zone ? <text x={W - M.right - 6} y={H - M.bottom - 8} textAnchor="end" fontSize="11" fill="#9a5b13">{plot.zone}</text> : null}
      {plot.points.map((q, i) => <circle key={i} cx={px(q.x)} cy={py(q.y)} r={many ? 2.6 : 5} fill={reflective.stroke} fillOpacity={many ? 0.45 : 1}>{q.name ? <title>{`${q.name}: ${formatNumber(q.x, lang, 3)}; ${formatNumber(q.y, lang, 1)}`}</title> : null}</circle>)}
      {plot.lines?.map((l, i) => <polyline key={i} points={l.points.map(([x, y]) => `${px(x)},${py(y)}`).join(' ')} fill="none" stroke={styleOf(plot, i).color} strokeWidth="2" strokeDasharray={styleOf(plot, i).dash} />)}
      {labels.map(({ q, x, at }) => {
        const left = x > W - 110
        return <text key={q.name} x={x + (left ? -9 : 9)} y={at} textAnchor={left ? 'end' : 'start'} fontSize="11.5" fill={ink} stroke="#fff" strokeWidth="3" paintOrder="stroke">{q.name}</text>
      })}
    </>
  )
}

export function ScatterChart({ plot }: { plot: ScatterPlot }) {
  const { lang } = useT()
  return (
    <figure className="chart">
      <figcaption>{plot.title}</figcaption>
      {plot.lines ? (
        <div className="legend">
          {plot.lines.map((l, i) => l.name && <span key={l.name}><svg width="26" height="8" aria-hidden="true"><line x1="1" x2="25" y1="4" y2="4" stroke={styleOf(plot, i).color} strokeWidth="2" strokeDasharray={styleOf(plot, i).dash} /></svg>{l.name}</span>)}
        </div>
      ) : null}
      <div className="chart-area"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={plot.title} fontFamily={sans}><Scatter plot={plot} lang={lang} /></svg></div>
    </figure>
  )
}

export function scatterSvg(plot: ScatterPlot, lang: Lang): { svg: string; width: number; height: number } {
  const names = (plot.lines ?? []).flatMap((l, i) => (l.name ? [{ name: l.name, style: styleOf(plot, i) }] : []))
  const top = names.length * 17
  const height = H + top
  const svg = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" width={W} height={height} viewBox={`0 0 ${W} ${height}`} fontFamily={sans}>
      <rect width={W} height={height} fill="#ffffff" />
      {names.map(({ name, style }, i) => (
        <g key={name}>
          <line x1={M.left} x2={M.left + 24} y1={10 + 17 * i} y2={10 + 17 * i} stroke={style.color} strokeWidth="2" strokeDasharray={style.dash} />
          <text x={M.left + 31} y={14 + 17 * i} fontSize="11" fill={ink}>{name}</text>
        </g>
      ))}
      <g transform={`translate(0 ${top})`}><Scatter plot={plot} lang={lang} /></g>
    </svg>,
  )
  return { svg, width: W, height }
}
