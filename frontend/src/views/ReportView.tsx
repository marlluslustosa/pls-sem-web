import { Copy, FileSpreadsheet, FileText, Play, RefreshCw } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { record, snapshot } from '../audit/record.ts'
import { useT, type T } from '../i18n.ts'
import { buildReport } from '../report/build.ts'
import { exportHtml, exportWorkbook } from '../report/export.tsx'
import { reportFacts } from '../report/facts.ts'
import { cellText, copyTable, statusIcon, statusText, isTextColumn } from '../report/render.ts'
import { references } from '../report/references.ts'
import { SlopeChart } from '../report/SlopeChart.tsx'
import type { Cell, Criterion, GroupId, Missing, Section, Table } from '../report/types.ts'
import { useAnalysis, useResults } from '../state/analysis.ts'
import { useModel, useProject } from '../state/project.ts'
import { useUi } from '../state/ui.ts'
import { IssueList, useIssues } from '../ui/CalculateButton.tsx'

const groupName = (g: GroupId, t: T) =>
  ({ overview: '', final: t('Resultados finais', 'Final results'), quality: t('Critérios de qualidade', 'Quality criteria'), boot: 'Bootstrapping', predict: t('Predição', 'Prediction'), config: t('Relato', 'Reporting') })[g]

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
      {s.plots?.map((p) => <SlopeChart key={`${p.title}${p.moderator}`} plot={p} />)}
      {s.tables.map((tb, i) => <TableView key={i} tb={tb} title={s.title} />)}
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
  const what = m.needs === 'bootstrap' ? 'Bootstrapping' : 'PLSpredict'
  return (
    <article className="missing">
      <h1>{m.title}</h1>
      <p className="lead">
        {m.stale
          ? t(`O modelo, os dados ou as opções mudaram depois do último ${what}. O resultado antigo não vale mais.`, `The model, the data or the options changed after the last ${what}. The old result no longer applies.`)
          : m.needs === 'bootstrap'
            ? t('Esta parte depende do Bootstrapping, que testa a significância com milhares de subamostras.', 'This part depends on Bootstrapping, which tests significance with thousands of subsamples.')
            : t('O PLSpredict mede se o modelo prevê casos que não usou na estimação.', 'PLSpredict measures whether the model predicts cases it did not use for estimation.')}
      </p>
      <button className="button primary" disabled={busy} onClick={() => set({ dialog: { id: m.needs } })}>
        {m.stale ? <RefreshCw /> : <Play />}{m.stale ? t(`Recalcular ${what}`, `Recalculate ${what}`) : t(`Rodar ${what}`, `Run ${what}`)}
      </button>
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
  const report = useMemo(
    () => (dataset && results.input && results.estimate
      ? buildReport({ model, facts: reportFacts(model, dataset, results.input), settings, results, lang })
      : { sections: [], missing: [] }),
    [model, dataset, settings, results, lang],
  )
  const now = report.sections.find((s) => s.id === section)
  const gone = report.missing.find((m) => m.id === section) ?? (/^boot|mediation/.test(section) ? report.missing.find((m) => m.group === 'boot') : undefined)
  const shown = now ?? (gone ? null : (report.sections[0] ?? null))
  const [id, title] = [shown?.id, shown?.title]
  useEffect(() => {
    const at = snapshot(results)
    if (id && title && at) record({ kind: 'section', id, title, ...at })
  }, [id, title, results])
  if (!report.sections.length)
    return (
      <main className="page empty">
        <h1>{t('O relatório aparece quando o modelo estiver completo', 'The report appears when the model is complete')}</h1>
        {issues.length ? <IssueList issues={issues} /> : <p>{results.failure ? t('O modelo não tem solução com estes dados. Procure indicadores repetidos ou redundantes.', 'The model has no solution with these data. Look for repeated or redundant indicators.') : t('Calculando…', 'Calculating…')}</p>}
        <button className="button primary" onClick={() => set({ view: 'model' })}>{t('Voltar ao modelo', 'Back to the model')}</button>
      </main>
    )
  const entries = [...report.sections, ...report.missing]
  const groups: GroupId[] = ['overview', 'final', 'quality', 'boot', 'predict', 'config']
  const flag = (s: Section) => {
    if (s.id === 'summary') return null
    const st = s.tables.flatMap((x) => x.rows.flatMap((r) => r.cells.map((c) => c.status)))
    return st.includes('bad') ? 'bad' : st.includes('warn') ? 'warn' : null
  }
  return (
    <main className="report">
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
          <button className="button" onClick={exportHtml}><FileText />HTML</button>
        </div>
      </nav>
      <div className="report-body">{shown ? <SectionView key={shown.id} s={shown} /> : <MissingView m={gone!} />}</div>
    </main>
  )
}
