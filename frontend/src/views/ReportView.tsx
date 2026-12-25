import { Copy, FileSpreadsheet, FileText, GitCompareArrows, Play, Plus, RefreshCw, SlidersHorizontal, TableProperties, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { jobName } from '../audit/phrases.ts'
import { record, snapshot } from '../audit/record.ts'
import type { AnalysisId } from '../analyses/index.ts'
import { translator, useT, type T } from '../i18n.ts'
import { buildReport } from '../report/build.ts'
import { exportWord, exportWorkbook } from '../report/export.tsx'
import { reportFacts } from '../report/facts.ts'
import { cellText, copyTable, statusIcon, statusText, isTextColumn } from '../report/render.ts'
import { references } from '../report/references.ts'
import { BarChart } from '../report/BarChart.tsx'
import { DistributionChart } from '../report/DistributionChart.tsx'
import { GraphChart } from '../report/GraphChart.tsx'
import { ScatterChart } from '../report/ScatterChart.tsx'
import { SlopeChart } from '../report/SlopeChart.tsx'
import type { Cell, Criterion, GroupId, Missing, Section, Table } from '../report/types.ts'
import { saveSegments, useAnalysis, useResults } from '../state/analysis.ts'
import { zeroLost, zeroNotice } from '../data/import.ts'
import { runData } from '../state/dataRuns.ts'
import { isDataAnalysis } from '../stats/compute.ts'
import { dataReport } from '../stats/index.ts'
import { useModel, useProject } from '../state/project.ts'
import { useUi } from '../state/ui.ts'
import { IssueList, useIssues } from '../ui/CalculateButton.tsx'

const groupName = (g: GroupId, t: T) =>
  ({ overview: '', final: t('Resultados finais', 'Final results'), quality: t('Critérios de qualidade', 'Quality criteria'), boot: 'Bootstrapping', predict: t('Predição', 'Prediction'), more: t('Mais análises', 'More analyses'), data: t('Outras análises', 'Other analyses'), config: t('Relato', 'Reporting') })[g]

function CellView({ c, left }: { c: Cell; left: boolean }) {
  const { t, lang } = useT()
  const text = cellText(c, lang)
  return (
    <td className={left ? 'long' : 'num'}>
      {c.strong ? <b>{text}</b> : text}
      {c.status ? <span className={`mark ${c.status}`}><i aria-hidden="true">{statusIcon[c.status]}</i>{c.tag === ' ' ? null : <span>{c.tag ?? statusText(c.status, t)}</span>}</span> : null}
    </td>
  )
}

function TableView({ tb, title }: { tb: Table; title: string }) {
  const { t, lang } = useT()
  const toast = useUi((s) => s.toast)
  const copy = () =>
    copyTable(tb, lang, t).then(
      () => {
        record({ kind: 'copy', what: 'table', title: tb.title ?? title })
        toast(t('Tabela copiada. Cole no Word ou no Excel.', 'Table copied. Paste into Word or Excel.'), 'ok')
      },
      () => toast(t('O navegador não permitiu copiar.', 'The browser did not allow copying.'), 'error'),
    )
  return (
    <div className="report-table">
      <div className="table-head">
        <h3>{tb.title}</h3>
        <button className="tool" onClick={() => void copy()}><Copy /><span>{t('Copiar tabela', 'Copy table')}</span></button>
      </div>
      <div className="table-scroll">
        <table className="data">
          <thead><tr><th>{tb.corner}</th>{tb.columns.map((c, i) => <th key={i} className={isTextColumn(tb, i) ? '' : 'num'}>{c}</th>)}</tr></thead>
          <tbody>{tb.rows.map((r, i) => <tr key={i}><th scope="row">{r.head}</th>{r.cells.map((c, k) => <CellView key={k} c={c} left={isTextColumn(tb, k)} />)}</tr>)}</tbody>
        </table>
      </div>
      {tb.note ? <p className="hint">{tb.note}</p> : null}
    </div>
  )
}

/** Oferece uma análise no ponto em que ela responde à dúvida do leitor, e não em um menu. */
function NextStep({ analysis, question }: NonNullable<Section['next']>) {
  const { t } = useT()
  const set = useUi((s) => s.set)
  const busy = useAnalysis((s) => !!s.job)
  return (
    <p className="next-step">
      <span>{question}</span>
      <button className="button" disabled={busy} onClick={() => set({ dialog: { id: 'analysis', analysis } })}><Play />{jobName(analysis, t)}</button>
    </p>
  )
}

/** Leva os segmentos para os dados, de onde servem a qualquer outra análise. */
function SaveSegments({ from, run }: { from: NonNullable<Section['segment']>; run?: string }) {
  const { t } = useT()
  const toast = useUi((s) => s.toast)
  const save = () => {
    const name = saveSegments(from, run)
    if (name) toast(t(`Coluna “${name}” criada. Ela já aparece em Dados e em Comparar grupos.`, `Column “${name}” created. It now appears in Data and in Compare groups.`), 'ok')
  }
  return (
    <p className="next-step">
      <span>{from === 'types' ? t('Quer saber de que tipo é cada pessoa?', 'Want to know which type each person is?') : t('Quer saber em que segmento está cada caso?', 'Want to know which segment each case is in?')}</span>
      <button className="button" onClick={save}><TableProperties />{t('Guardar como coluna dos dados', 'Save as a data column')}</button>
    </p>
  )
}

/** Refaz uma análise só com os dados, com as mesmas opções. */
async function again(run: string) {
  const r = useProject.getState().project?.dataRuns?.find((x) => x.uid === run)
  if (r && isDataAnalysis(r.id)) await runData(r.id, r.options, run)
}
/** Mudar ou excluir uma análise só com os dados. */
function RunTools({ run }: { run: string }) {
  const { t } = useT()
  const set = useUi((s) => s.set)
  const busy = useAnalysis((s) => !!s.job)
  const r = useProject((s) => s.project?.dataRuns?.find((x) => x.uid === run))
  const { saveDataRun, removeDataRun } = useProject.getState()
  const toast = useUi((s) => s.toast)
  if (!r || !isDataAnalysis(r.id)) return null
  const id = r.id
  return (
    <p className="next-step">
      <button className="button" disabled={busy} onClick={() => set({ dialog: { id: 'data-analysis', analysis: id, run } })}><SlidersHorizontal />{t('Mudar as escolhas', 'Change the choices')}</button>
      <button className="button" disabled={busy} onClick={() => set({ dialog: { id: 'data-analysis', analysis: id } })}><Plus />{t('Fazer outra', 'Do another')}</button>
      <button className="button" disabled={busy} onClick={() => {
        removeDataRun(run)
        toast(t('Análise retirada do relatório.', 'Analysis removed from the report.'), 'ok', { label: t('Desfazer', 'Undo'), run: () => { saveDataRun(r); set({ section: `data:${run}` }) } })
      }}><Trash2 />{t('Excluir', 'Delete')}</button>
    </p>
  )
}

function WriteUp({ parts }: { parts: NonNullable<Section['text']> }) {
  const { t } = useT()
  const toast = useUi((s) => s.toast)
  const copy = () =>
    void navigator.clipboard.writeText(parts.map((x) => [x.title, ...x.text.map((r) => r.map((i) => i.text).join(''))].join('\n\n')).join('\n\n')).then(
      () => toast(t('Texto copiado.', 'Text copied.'), 'ok'),
      () => toast(t('O navegador não permitiu copiar.', 'The browser did not allow copying.'), 'error'),
    )
  return (
    <section className="writeup">
      <button className="button" onClick={copy}><Copy />{t('Copiar texto', 'Copy text')}</button>
      {parts.map((x) => <div key={x.title}><h2>{x.title}</h2>{x.text.map((r, i) => <p key={i}>{r.map((k) => k.text).join('')}</p>)}</div>)}
    </section>
  )
}

function SectionView({ s }: { s: Section }) {
  const { t } = useT()
  const [main, others] = [s.criteria.filter((c) => !c.other), s.criteria.filter((c) => c.other)]
  const criteria = (list: Criterion[]) => (
    <ul>
      {list.map((c) => {
        const link = c.ref ? references[c.ref].link : undefined
        return <li key={c.text}>{c.text} <cite>{link ? <a href={link} target="_blank" rel="noreferrer">{c.source}</a> : c.source}</cite></li>
      })}
    </ul>
  )
  return (
    <article>
      <h1>{s.title}</h1>
      <p className="lead">{s.lead}</p>
      {s.advice.length ? (
        <section className="advice"><h2>{t('O que fazer', 'What to do')}</h2><ul>{s.advice.map((a) => <li key={a}>{a}</li>)}</ul></section>
      ) : null}
      {s.text ? <WriteUp parts={s.text} /> : null}
      {s.plots?.map((p) => <SlopeChart key={`${p.title}${p.moderator}`} plot={p} />)}
      {s.graphs?.map((p) => <GraphChart key={p.title} plot={p} />)}
      {s.tables.map((tb, i) =>
        tb.detail ? (
          <details key={i} className="more"><summary>{tb.title}</summary><TableView tb={{ ...tb, title: undefined }} title={tb.title ?? s.title} /></details>
        ) : <TableView key={i} tb={tb} title={s.title} />)}
      {s.bars?.map((p) => <BarChart key={p.title} plot={p} />)}
      {s.scatters?.map((p) => <ScatterChart key={p.title} plot={p} />)}
      {s.distributions?.length ? <DistributionChart list={s.distributions} /> : null}
      {s.segment ? <SaveSegments from={s.segment} run={s.run} /> : null}
      {s.next ? <NextStep {...s.next} /> : null}
      {s.run ? <RunTools run={s.run} /> : null}
      {main.length ? <section className="criteria"><h2>{t('Critério', 'Criterion')}</h2>{criteria(main)}</section> : null}
      {others.length ? (
        <section className="criteria is-other">
          <h2>{t('Limites de outras fontes', 'Cutoffs from other sources')}</h2>
          <p className="hint">{t('Para comparar. Os sinais das tabelas seguem o critério acima.', 'For comparison. The marks in the tables follow the criterion above.')}</p>
          {criteria(others)}
        </section>
      ) : null}
    </article>
  )
}

function MissingView({ m }: { m: Missing }) {
  const { t } = useT()
  const set = useUi((s) => s.set)
  const busy = useAnalysis((s) => !!s.job)
  const what = jobName(m.needs, t)
  return (
    <article className="missing">
      <h1>{m.title}</h1>
      <p className="lead">
        {m.stale
          ? m.run ? t('Os dados mudaram depois desta análise. O resultado antigo não vale mais.', 'The data changed after this analysis. The old result no longer applies.')
          : t(`O modelo, os dados ou as opções mudaram depois do último ${what}. O resultado antigo não vale mais.`, `The model, the data or the options changed after the last ${what}. The old result no longer applies.`)
          : m.needs === 'bootstrap'
            ? t('Esta parte depende do Bootstrapping, que testa a significância com milhares de subamostras.', 'This part depends on Bootstrapping, which tests significance with thousands of subsamples.')
            : t('O PLSpredict mede se o modelo prevê casos que não usou na estimação.', 'PLSpredict measures whether the model predicts cases it did not use for estimation.')}
      </p>
      <button className="button primary" disabled={busy} onClick={() => (m.run ? void again(m.run) : set({ dialog: m.needs === 'bootstrap' || m.needs === 'predict' ? { id: m.needs } : { id: 'analysis', analysis: m.needs as AnalysisId } }))}>
        {m.stale ? <RefreshCw /> : <Play />}{m.stale ? t(`Recalcular ${what}`, `Recalculate ${what}`) : t(`Rodar ${what}`, `Run ${what}`)}
      </button>
      {m.run ? <RunTools run={m.run} /> : null}
    </article>
  )
}

export function ReportView() {
  const { t, lang } = useT()
  const model = useModel()!
  const project = useProject((s) => s.project!)
  const results = useResults()
  const issues = useIssues().filter((i) => i.level === 'error')
  const { section, set } = useUi()
  const { dataset, settings } = project
  const own = useMemo(
    () => (dataset && results.input && results.estimate
      ? buildReport({ model, facts: reportFacts(model, dataset, results.input), settings, results, lang })
      : { sections: [], missing: [] }),
    [model, dataset, settings, results, lang],
  )
  const { dataRuns } = project
  // As análises só com os dados aparecem mesmo sem um modelo completo.
  const free = useMemo(() => dataReport(dataRuns ?? [], dataset, translator(lang)), [dataRuns, dataset, lang])
  const report = useMemo(() => ({ sections: [...own.sections, ...free.sections], missing: [...own.missing, ...free.missing] }), [own, free])
  const now = report.sections.find((s) => s.id === section)
  const gone = report.missing.find((m) => m.id === section) ?? (/^boot|mediation/.test(section) ? report.missing.find((m) => m.group === 'boot') : undefined)
    // Ao excluir a análise aberta, pode só haver outras a recalcular.
    ?? (report.sections.length ? undefined : report.missing[0])
  const shown = now ?? (gone ? null : (report.sections[0] ?? null))
  const [id, title] = [shown?.id, shown?.title]
  const body = useRef<HTMLDivElement>(null)
  // Cada parte começa pelo título, mesmo que a anterior tenha ficado rolada.
  useEffect(() => {
    for (let e: HTMLElement | null = body.current; e; e = e.parentElement) e.scrollTop = 0
  }, [id])
  useEffect(() => {
    const at = snapshot(results)
    if (id && title && at && !id.startsWith('data:')) record({ kind: 'section', id, title, ...at })
  }, [id, title, results])
  if (!report.sections.length && !report.missing.length)
    return (
      <main className="page empty">
        <h1>{t('O relatório aparece quando o modelo estiver completo', 'The report appears when the model is complete')}</h1>
        {issues.length ? <IssueList issues={issues} /> : <p>{results.failure ? t('O modelo não tem solução com estes dados. Procure indicadores repetidos ou redundantes.', 'The model has no solution with these data. Look for repeated or redundant indicators.') : t('Calculando…', 'Calculating…')}</p>}
        <button className="button primary" onClick={() => set({ view: 'model' })}>{t('Voltar ao modelo', 'Back to the model')}</button>
        {dataset ? <button className="button" onClick={() => set({ dialog: { id: 'data-more' } })}>{t('Outras análises, sem modelo', 'Other analyses, without a model')}</button> : null}
      </main>
    )
  const entries = [...report.sections, ...report.missing]
  const groups: GroupId[] = ['overview', 'final', 'quality', 'boot', 'predict', 'more', 'data', 'config']
  const flag = (s: Section) => {
    if (s.id === 'summary') return null
    const st = s.tables.flatMap((x) => x.rows.flatMap((r) => r.cells.map((c) => c.status)))
    return st.includes('bad') ? 'bad' : st.includes('warn') ? 'warn' : null
  }
  return (
    <main className="report">
      {/* Na tela estreita, a lista lateral vira um seletor. */}
      <label className="section-pick">{t('Parte do relatório', 'Part of the report')}
        <select value={shown?.id ?? gone?.id} onChange={(e) => set({ section: e.target.value })}>
          {groups.map((g) => {
            const options = entries.filter((s) => s.group === g).map((s) => <option key={s.id} value={s.id}>{s.title}{'needs' in s ? ` (${s.stale ? t('recalcular', 'recalculate') : t('rodar', 'run')})` : ''}</option>)
            return !options.length ? null : groupName(g, t) ? <optgroup key={g} label={groupName(g, t)}>{options}</optgroup> : options
          })}
        </select>
      </label>
      <nav className="sections" aria-label={t('Seções do relatório', 'Report sections')} data-tour="sections">
        {groups.map((g) => {
          const list = entries.filter((s) => s.group === g)
          return list.length ? (
            <div key={g}>
              {groupName(g, t) ? <h2>{groupName(g, t)}</h2> : null}
              <ul>
                {list.map((s) => {
                  const f = 'tables' in s ? flag(s) : null
                  return (
                    <li key={s.id}>
                      <button aria-current={(shown?.id ?? gone?.id) === s.id ? 'true' : undefined} className={'needs' in s ? 'is-missing' : ''} onClick={() => set({ section: s.id })}>
                        {s.title}
                        {f ? <span className={`mark ${f}`} title={statusText(f, t)}><i aria-hidden="true">{statusIcon[f]}</i><span className="sr-only">{statusText(f, t)}</span></span> : null}
                        {'needs' in s ? <small>{s.stale ? t('recalcular', 'recalculate') : t('rodar', 'run')}</small> : null}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ) : null
        })}
        <div className="export">
          <button className="button" onClick={() => void exportWorkbook()}><FileSpreadsheet />Excel</button>
          <button className="button" onClick={() => void exportWord()}><FileText />Word</button>
          <button className="button" onClick={() => set({ dialog: { id: 'versions' } })}><GitCompareArrows />{t('Comparar versões', 'Compare versions')}</button>
        </div>
      </nav>
      <div className="report-body" ref={body}>{dataset && zeroLost(dataset) ? <p className="notice warning">{zeroNotice(t)}</p> : null}{shown ? <SectionView key={shown.id} s={shown} /> : <MissingView m={gone!} />}</div>
    </main>
  )
}
