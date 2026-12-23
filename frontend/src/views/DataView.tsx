import { FileUp, Waypoints } from 'lucide-react'
import { useMemo, useState } from 'react'
import { describe, type Describe } from '../data/import.ts'
import { formatNumber, useT } from '../i18n.ts'
import { isMissing } from '../model/types.ts'
import { useProject } from '../state/project.ts'
import { useUi } from '../state/ui.ts'

const PAGE = 50

export function DataView() {
  const { t, lang } = useT()
  const dataset = useProject((s) => s.project!.dataset)
  const setDataset = useProject((s) => s.setDataset)
  const set = useUi((s) => s.set)
  const [tab, setTab] = useState<'stats' | 'rows'>('stats')
  const [page, setPage] = useState(0)
  const [codes, setCodes] = useState<string | null>(null)
  const stats = useMemo(() => dataset?.columns.map((c) => describe(c, dataset.missingCodes)) ?? [], [dataset])
  if (!dataset)
    return (
      <main className="page empty">
        <h1>{t('Comece pelos dados', 'Start with the data')}</h1>
        <p>{t('Um arquivo CSV ou XLSX, com um caso por linha e um indicador por coluna.', 'A CSV or XLSX file with one case per row and one indicator per column.')}</p>
        <button className="button primary" onClick={() => set({ dialog: { id: 'import' } })}><FileUp />{t('Importar dados', 'Import data')}</button>
      </main>
    )
  const text = codes ?? dataset.missingCodes.join(' ')
  const saveCodes = () => {
    const next = text.split(/[;\s]+/).filter(Boolean).map((v) => Number(v.replace(',', '.'))).filter((v, i, a) => Number.isFinite(v) && a.indexOf(v) === i)
    if (next.join() !== dataset.missingCodes.join()) setDataset({ ...dataset, missingCodes: next })
    setCodes(null)
  }
  const missing = stats.reduce((s, c) => s + c.missing, 0)
  const cells = dataset.rows * dataset.columns.length
  const pages = Math.ceil(dataset.rows / PAGE)
  const at = Math.min(page, pages - 1)
  const n = (v: number | null, d = 3) => formatNumber(v, lang, d)
  const scale = (c: Describe) =>
    c.scale === 'text' ? t('Texto', 'Text')
    : c.distinct < 2 ? t('Constante', 'Constant')
    : c.scale === 'binary' ? t('Binária', 'Binary')
    : c.scale === 'ordinal' ? t(`Ordinal, ${c.min} a ${c.max}`, `Ordinal, ${c.min} to ${c.max}`)
    : t('Métrica', 'Metric')
  const whole = (v: number | null) => n(v, v !== null && Number.isInteger(v) ? 0 : 2)
  return (
    <main className="page">
      <header className="page-head">
        <div>
          <h1>{dataset.name}</h1>
          <p>{t(`${dataset.rows} casos, ${dataset.columns.length} colunas, ${missing} células ausentes (${n((missing / cells) * 100, 1)}%).`, `${dataset.rows} cases, ${dataset.columns.length} columns, ${missing} missing cells (${n((missing / cells) * 100, 1)}%).`)}</p>
        </div>
        <label className="field narrow">{t('Códigos de ausente', 'Missing value codes')}
          <input value={text} placeholder="-99" onChange={(e) => setCodes(e.target.value)} onBlur={saveCodes} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
        </label>
        <button className="button" onClick={() => set({ dialog: { id: 'import' } })}><FileUp />{t('Substituir dados', 'Replace data')}</button>
        <button className="button primary" onClick={() => set({ view: 'model' })}><Waypoints />{t('Ir para o modelo', 'Go to the model')}</button>
      </header>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'stats'} onClick={() => setTab('stats')}>{t('Estatísticas', 'Statistics')}</button>
        <button role="tab" aria-selected={tab === 'rows'} onClick={() => setTab('rows')}>{t('Casos', 'Cases')}</button>
      </div>
      <div className="table-scroll">
        {tab === 'stats' ? (
          <table className="data">
            <thead>
              <tr>
                <th>{t('Coluna', 'Column')}</th><th>{t('Escala', 'Scale')}</th>
                {[t('Válidos', 'Valid'), t('Ausentes', 'Missing'), t('Média', 'Mean'), t('Mediana', 'Median'), t('Mínimo', 'Minimum'), t('Máximo', 'Maximum'), t('Desvio-padrão', 'Standard deviation'), t('Curtose em excesso', 'Excess kurtosis'), t('Assimetria', 'Skewness')].map((h) => <th key={h} className="num">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {stats.map((c) => (
                <tr key={c.name}>
                  <th scope="row">{c.name}</th>
                  <td>{scale(c)}</td>
                  <td className="num">{c.valid}</td>
                  <td className={`num ${c.missing > dataset.rows * 0.05 ? 'is-warn' : ''}`}>{c.missing}</td>
                  <td className="num">{n(c.mean)}</td><td className="num">{whole(c.median)}</td><td className="num">{whole(c.min)}</td><td className="num">{whole(c.max)}</td><td className="num">{n(c.sd)}</td>
                  <td className={`num ${Math.abs(c.kurtosis ?? 0) > 2 ? 'is-warn' : ''}`}>{n(c.kurtosis)}</td>
                  <td className={`num ${Math.abs(c.skewness ?? 0) > 2 ? 'is-warn' : ''}`}>{n(c.skewness)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="data">
            <thead><tr><th className="num">#</th>{dataset.columns.map((c) => <th key={c.name} className={c.kind === 'number' ? 'num' : ''}>{c.name}</th>)}</tr></thead>
            <tbody>
              {Array.from({ length: Math.min(PAGE, dataset.rows - at * PAGE) }, (_, i) => at * PAGE + i).map((r) => (
                <tr key={r}>
                  <th scope="row" className="num">{r + 1}</th>
                  {dataset.columns.map((c) => {
                    const v = c.values[r]
                    const lost = v === null || (typeof v === 'number' && isMissing(v, dataset.missingCodes))
                    return <td key={c.name} className={`${c.kind === 'number' ? 'num' : ''} ${lost ? 'is-missing' : ''}`}>{v === null ? '' : typeof v === 'number' ? whole(v) : v}</td>
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {tab === 'rows' && pages > 1 ? (
        <nav className="pager" aria-label={t('Páginas', 'Pages')}>
          <button className="button" onClick={() => setPage(at - 1)} disabled={at === 0}>{t('Anterior', 'Previous')}</button>
          <span>{t(`Casos ${at * PAGE + 1} a ${Math.min(dataset.rows, (at + 1) * PAGE)} de ${dataset.rows}`, `Cases ${at * PAGE + 1} to ${Math.min(dataset.rows, (at + 1) * PAGE)} of ${dataset.rows}`)}</span>
          <button className="button" onClick={() => setPage(at + 1)} disabled={at >= pages - 1}>{t('Próxima', 'Next')}</button>
        </nav>
      ) : null}
      {tab === 'stats' ? <p className="hint">{t('Destaque: mais de 5% de ausentes, ou assimetria e curtose em excesso além de ±2. A escala é deduzida dos valores e não altera o cálculo.', 'Highlighted: more than 5% missing, or skewness and excess kurtosis beyond ±2. The scale is inferred from the values and does not change the calculation.')}</p> : null}
    </main>
  )
}
