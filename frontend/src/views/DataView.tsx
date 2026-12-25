import { ChartScatter, FileUp, Waypoints, Wrench } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { shown } from '../audit/phrases.ts'
import { record } from '../audit/record.ts'
import { describe, parseCell, type Describe } from '../data/import.ts'
import { prepareData, preparedText } from '../data/prepare.ts'
import { matrixNotice } from '../data/matrix.ts'
import { formatNumber, useT } from '../i18n.ts'
import { isMissing, type Column, type Dataset } from '../model/types.ts'
import { useProject } from '../state/project.ts'
import { useUi } from '../state/ui.ts'

const PAGE = 50

/** Casos, 50 por página. Um clique corrige o valor ali mesmo, como em uma planilha. */
function Rows({ dataset, from, to, show }: { dataset: Dataset; from: number; to: number; show: (v: number) => string }) {
  const { t, lang } = useT()
  const setCell = useProject((s) => s.setCell)
  const toast = useUi((s) => s.toast)
  const body = useRef<HTMLTableSectionElement>(null)
  const [edit, setEdit] = useState<{ column: string; row: number; text: string; bad: boolean } | null>(null)
  const { columns } = dataset
  const entries = useProject((s) => s.project!.audit.entries)
  /** Valor importado de cada célula já corrigida. */
  const imported = useMemo(() => {
    const first = new Map<string, number | string | null>()
    for (const e of entries) {
      if (e.kind === 'data') first.clear()
      else if (e.kind === 'cell' && !first.has(`${e.row}|${e.column}`)) first.set(`${e.row}|${e.column}`, e.before)
    }
    return first
  }, [entries])
  const raw = (c: Column, r: number) => {
    const v = c.values[r]
    return v === null ? '' : typeof v === 'number' ? String(v).replace('.', lang === 'pt' ? ',' : '.') : v
  }
  const start = (c: Column, row: number) => setEdit({ column: c.name, row, text: raw(c, row), bad: false })
  /** Grava e diz se deu certo. */
  const commit = (c: Column): boolean => {
    if (!edit) return true
    const value = parseCell(c.kind, edit.text)
    if (value === undefined) {
      if (!edit.bad) record({ kind: 'rejected', label: t(`${c.name}, caso ${edit.row + 1}`, `${c.name}, case ${edit.row + 1}`), value: edit.text, reason: 'number', place: t('Dados', 'Data') })
      return false
    }
    if (value !== c.values[edit.row]) setCell(c.name, edit.row, value)
    return true
  }
  const move = (c: Column, down: number, right: number) => {
    const next = columns[columns.indexOf(c) + right]
    const row = edit!.row + down
    if (next && row >= from && row < to) start(next, row)
    else setEdit(null)
  }
  const focusCell = (c: Column, row: number) =>
    requestAnimationFrame(() => body.current?.rows[row - from]?.cells[columns.indexOf(c) + 1]?.querySelector('button')?.focus())
  return (
    <table className="data">
      <thead><tr><th className="num">#</th>{columns.map((c) => <th key={c.name} className={c.kind === 'number' ? 'num' : ''} title={c.label}>{c.name}</th>)}</tr></thead>
      <tbody ref={body}>
        {Array.from({ length: to - from }, (_, i) => from + i).map((r) => (
          <tr key={r}>
            <th scope="row" className="num">{r + 1}</th>
            {columns.map((c) => {
              const v = c.values[r]
              const lost = v === null || (typeof v === 'number' && isMissing(v, dataset.missingCodes))
              const name = t(`${c.name}, caso ${r + 1}`, `${c.name}, case ${r + 1}`)
              const old = imported.get(`${r + 1}|${c.name}`)
              const edited = old !== undefined && old !== v
              return (
                <td key={c.name} className={`cell ${c.kind === 'number' ? 'num' : ''} ${lost ? 'is-missing' : ''} ${edited ? 'is-edited' : ''}`}
                  title={edited ? t(`Corrigido. Valor importado: ${shown(old, lang)}`, `Corrected. Imported value: ${shown(old, lang)}`) : undefined}
                >
                  {edit?.column === c.name && edit.row === r ? (
                    <input
                      autoFocus data-private value={edit.text} aria-label={name} aria-invalid={edit.bad} inputMode={c.kind === 'number' ? 'decimal' : 'text'}
                      onFocus={(e) => e.target.select()} onChange={(e) => setEdit({ ...edit, text: e.target.value, bad: false })}
                      onBlur={() => {
                        if (!commit(c)) toast(t(`“${edit.text}” não é um número. O valor de ${name} ficou como estava.`, `“${edit.text}” is not a number. The value of ${name} was kept.`), 'error')
                        setEdit(null)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          setEdit(null)
                          focusCell(c, r)
                        } else if (e.key === 'Enter' || e.key === 'Tab') {
                          e.preventDefault()
                          if (!commit(c)) setEdit({ ...edit, bad: true })
                          else if (e.key === 'Enter') move(c, e.shiftKey ? -1 : 1, 0)
                          else move(c, 0, e.shiftKey ? -1 : 1)
                        }
                      }}
                    />
                  ) : <button aria-label={`${name}: ${raw(c, r) || t('ausente', 'missing')}`} onClick={() => start(c, r)}>{v === null ? '' : typeof v === 'number' ? show(v) : v}</button>}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function DataView() {
  const { t, lang } = useT()
  const dataset = useProject((s) => s.project!.dataset)
  const setDataset = useProject((s) => s.setDataset)
  const { set, dataTab: tab } = useUi()
  const setTab = (dataTab: typeof tab) => set({ dataTab })
  const [page, setPage] = useState(0)
  const [codes, setCodes] = useState<string | null>(null)
  const stats = useMemo(() => dataset?.columns.map((c) => describe(c, dataset.missingCodes)) ?? [], [dataset])
  useEffect(() => {
    if (!dataset || tab !== 'stats') return
    const { revision, name, rows, missingCodes: codes } = dataset
    const { entries } = useProject.getState().project!.audit
    if (entries.some((e) => e.kind === 'explore' && e.revision === revision && e.codes.join() === codes.join())) return
    record({ kind: 'explore', revision, name, rows, codes, stats })
  }, [dataset, tab, stats])
  if (!dataset)
    return (
      <main className="page empty">
        <h1>{t('Comece pelos dados', 'Start with the data')}</h1>
        <p>{t('Um arquivo do Excel, CSV, SPSS ou Stata, com um caso por linha e um indicador por coluna.', 'An Excel, CSV, SPSS or Stata file with one case per row and one indicator per column.')}</p>
        <button className="button primary" onClick={() => set({ dialog: { id: 'import' } })}><FileUp />{t('Importar dados', 'Import data')}</button>
      </main>
    )
  const text = codes ?? dataset.missingCodes.join(' ')
  const saveCodes = () => {
    const next = text.split(/[;\s]+/).filter(Boolean).map((v) => Number(v.replace(',', '.'))).filter((v, i, a) => Number.isFinite(v) && a.indexOf(v) === i)
    if (next.join() !== dataset.missingCodes.join()) setDataset({ ...dataset, missingCodes: next })
    setCodes(null)
  }
  const labels = new Map(dataset.columns.map((c) => [c.name, c.label]))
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
        <button className="button" onClick={() => set({ dialog: { id: 'prepare' } })}><Wrench />{t('Preparar os dados', 'Prepare the data')}</button>
        <button className="button" onClick={() => set({ dialog: { id: 'data-more' } })}><ChartScatter />{t('Outras análises', 'Other analyses')}</button>
        <button className="button primary" onClick={() => set({ view: 'model' })}><Waypoints />{t('Ir para o modelo', 'Go to the model')}</button>
      </header>
      {dataset.matrix ? <p className="notice warning">{matrixNotice(t)}</p> : null}
      {dataset.excluded ? (
        <p className="notice">{t(`${dataset.excluded.cases.length} casos estão fora do cálculo.`, `${dataset.excluded.cases.length} cases are out of the calculation.`)}{' '}
          <button className="link" onClick={() => { const r = prepareData(dataset, { kind: 'restore' }); if (typeof r === 'object') setDataset(r.dataset) }}>{t('Trazer de volta', 'Bring back')}</button>
        </p>
      ) : null}
      {dataset.prepared?.length ? (
        <details className="more"><summary>{t(`Preparo feito (${dataset.prepared.length})`, `Preparation done (${dataset.prepared.length})`)}</summary><ol>{dataset.prepared.map((x) => <li key={x.id}>{preparedText(x, t)}</li>)}</ol></details>
      ) : null}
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
                  <th scope="row">{c.name}{labels.get(c.name) ? <small className="question">{labels.get(c.name)}</small> : null}</th>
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
          <Rows key={at} dataset={dataset} from={at * PAGE} to={Math.min(dataset.rows, (at + 1) * PAGE)} show={whole} />
        )}
      </div>
      {tab === 'rows' && pages > 1 ? (
        <nav className="pager" aria-label={t('Páginas', 'Pages')}>
          <button className="button" onClick={() => setPage(at - 1)} disabled={at === 0}>{t('Anterior', 'Previous')}</button>
          <span>{t(`Casos ${at * PAGE + 1} a ${Math.min(dataset.rows, (at + 1) * PAGE)} de ${dataset.rows}`, `Cases ${at * PAGE + 1} to ${Math.min(dataset.rows, (at + 1) * PAGE)} of ${dataset.rows}`)}</span>
          <button className="button" onClick={() => setPage(at + 1)} disabled={at >= pages - 1}>{t('Próxima', 'Next')}</button>
        </nav>
      ) : null}
      {tab === 'stats' ? <p className="hint">{t('Destaque: mais de 5% de ausentes, ou assimetria e curtose em excesso além de ±2. A escala é deduzida dos valores e não altera o cálculo.', 'Highlighted: more than 5% missing, or skewness and excess kurtosis beyond ±2. The scale is inferred from the values and does not change the calculation.')}</p> : (
        <p className="hint">{t('Clique em um valor para corrigi-lo. Enter grava e desce, Esc desiste, vazio conta como ausente e Ctrl+Z desfaz. O modelo é recalculado na hora, e o arquivo original não muda.', 'Click a value to correct it. Enter saves and moves down, Esc gives up, empty counts as missing and Ctrl+Z undoes. The model is recalculated right away, and the original file does not change.')}</p>
      )}
    </main>
  )
}
