import { useState } from 'react'
import { formatNumber, useT } from '../i18n.ts'
import { ink, line, muted, sans } from '../ui/palette.ts'
import type { Distribution } from './types.ts'

const W = 480
const H = 210
const M = { left: 16, right: 16, top: 30, bottom: 40 }

/** Mostra o que o bootstrapping fez: onde caíram as estimativas de cada subamostra. */
export function DistributionChart({ list }: { list: Distribution[] }) {
  const { t, lang } = useT()
  const [at, setAt] = useState(0)
  const d = list[at] ?? list[0]
  const { from, width, counts } = d.histogram
  const f = (v: number) => formatNumber(v, lang, 3)
  const end = from + width * counts.length
  // O zero sempre aparece: é a distância até ele que o teste avalia.
  const [min, max] = [Math.min(0, from), Math.max(0, end)]
  const pad = (max - min) * 0.04
  const x = (v: number) => M.left + ((v - min + pad) / (max - min + 2 * pad)) * (W - M.left - M.right)
  const top = Math.max(...counts)
  const floor = H - M.bottom
  const inside = d.low > 0 || d.high < 0
  const title = t(`Estimativas de ${d.name} nas subamostras`, `Estimates of ${d.name} in the subsamples`)
  return (
    <details className="more">
      <summary>{t('Ver a distribuição das subamostras', 'See the distribution of the subsamples')}</summary>
      <label className="field">{t('Caminho', 'Path')}
        <select value={at} onChange={(e) => setAt(Number(e.target.value))}>{list.map((o, i) => <option key={o.name} value={i}>{o.name}</option>)}</select>
      </label>
      <figure className="chart">
        <figcaption>{title}</figcaption>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} fontFamily={sans}>
          {counts.map((c, i) => {
            const mid = from + width * (i + 0.5)
            const h = (c / top) * (floor - M.top)
            return <rect key={i} x={x(from + width * i) + 0.5} y={floor - h} width={Math.max(0.5, x(from + width) - x(from) - 1)} height={h} fill={mid >= d.low && mid <= d.high ? '#1f6f7d' : '#b9d3d8'} />
          })}
          <line x1={M.left} x2={W - M.right} y1={floor} y2={floor} stroke={line} />
          <line x1={x(0)} x2={x(0)} y1={M.top - 8} y2={floor} stroke={ink} strokeDasharray="4 3" />
          <text x={x(0)} y={M.top - 13} textAnchor="middle" fontSize="11.5" fill={ink}>{t('zero: sem efeito', 'zero: no effect')}</text>
          {[d.low, d.high].map((v, i) => <text key={i} x={x(v)} y={floor + 15} textAnchor={i ? 'start' : 'end'} fontSize="11" fill={muted}>{f(v)}</text>)}
          <text x={x(d.original)} y={floor + 31} textAnchor="middle" fontSize="11.5" fontWeight="600" fill={ink}>{f(d.original)}</text>
        </svg>
      </figure>
      <p className="hint">
        {t('Cada barra conta as subamostras com aquela estimativa. As barras escuras formam o intervalo de confiança. O número em negrito é a estimativa da amostra original. ', 'Each bar counts the subsamples with that estimate. The dark bars form the confidence interval. The number in bold is the estimate from the original sample. ')}
        <b>{inside
          ? t('O zero ficou fora do intervalo: o efeito é significativo.', 'Zero lies outside the interval: the effect is significant.')
          : t('O zero está dentro do intervalo: não dá para afirmar que o efeito existe.', 'Zero lies inside the interval: the effect cannot be claimed to exist.')}</b>
      </p>
    </details>
  )
}
