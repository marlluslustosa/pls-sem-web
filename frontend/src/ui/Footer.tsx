import { Check, CircleHelp, Play, X } from 'lucide-react'
import { useT, type T } from '../i18n.ts'
import { cancelJob, useAnalysis, useResults, type Results } from '../state/analysis.ts'
import { useModel, useProject, type Project } from '../state/project.ts'
import { useUi, type View } from '../state/ui.ts'
import { useVideo } from '../help/videos.ts'
import type { Model } from '../model/types.ts'
import type { Issue } from '../model/validate.ts'
import { useIssues } from './CalculateButton.tsx'

/** Diz, a qualquer momento, em que passo o usuário está e o que fazer agora. */
function guide(p: Project, m: Model, issues: Issue[], r: Results, view: View, t: T): { step: number; text: string } {
  const error = issues.find((i) => i.level === 'error')
  if (!p.dataset) return { step: 1, text: t('Importe um arquivo CSV ou XLSX com os seus dados.', 'Import a CSV or XLSX file with your data.') }
  if (view === 'data' && !m.constructs.length)
    return { step: 1, text: t('Confira os dados e os códigos de ausente. Depois abra a aba Modelo.', 'Check the data and the missing value codes. Then open the Model tab.') }
  if (!m.constructs.length)
    return { step: 2, text: t('Selecione indicadores na lista e arraste para a tela para criar um constructo.', 'Select indicators in the list and drag them to the canvas to create a construct.') }
  if (!m.paths.length)
    return { step: 2, text: t('Ligue os constructos: aperte C e arraste de um até o outro.', 'Link the constructs: press C and drag from one to the other.') }
  if (error) return { step: 2, text: `${t('Falta resolver', 'To fix')}: ${error.message}` }
  if (view !== 'report') return { step: 3, text: t('Modelo pronto. Clique em Calcular para abrir o relatório completo.', 'Model ready. Click Calculate to open the full report.') }
  if (!r.bootstrap) return { step: 4, text: t('Leia os critérios de qualidade. Para saber a significância, rode o Bootstrapping.', 'Read the quality criteria. For significance, run Bootstrapping.') }
  return { step: 4, text: t('Interprete os resultados e exporte as tabelas para o seu artigo.', 'Interpret the results and export the tables to your paper.') }
}

export function Footer() {
  const { t } = useT()
  const project = useProject((s) => s.project)!
  const model = useModel()!
  const issues = useIssues()
  const results = useResults()
  const { view, set } = useUi()
  const video = useVideo(view)
  const { step, text } = guide(project, model, issues, results, view, t)
  const names: [string, View][] = [[t('Dados', 'Data'), 'data'], [t('Modelo', 'Model'), 'model'], [t('Calcular', 'Calculate'), 'model'], [t('Interpretar', 'Interpret'), 'report']]
  return (
    <footer className="guide">
      <ol className="steps" aria-label={t('Passos', 'Steps')}>
        {names.map(([n, v], i) => (
          <li key={n} className={i + 1 === step ? 'is-now' : i + 1 < step ? 'is-done' : ''} aria-current={i + 1 === step ? 'step' : undefined}>
            <button onClick={() => set({ view: v })}><span>{i + 1 < step ? <Check /> : i + 1}</span>{n}</button>
          </li>
        ))}
      </ol>
      <p aria-live="polite"><b>{t(`Passo ${step} de 4.`, `Step ${step} of 4.`)}</b> {text}</p>
      <button className="button" onClick={() => set({ dialog: { id: 'help', screen: view } })}><CircleHelp />{t('Como fazer', 'How to')}</button>
      <button className="button play" onClick={() => set({ dialog: { id: 'help', screen: view } })} title={video ? video.title : t('Vídeo em breve', 'Video coming soon')}>
        <Play />{video ? video.duration : t('Vídeo em breve', 'Video soon')}
      </button>
    </footer>
  )
}

export function JobBar() {
  const { t } = useT()
  const job = useAnalysis((s) => s.job)
  if (!job) return null
  const name = job.kind === 'bootstrap' ? 'Bootstrapping' : job.kind === 'predict' ? 'PLSpredict' : t('Algoritmo PLS-SEM', 'PLS-SEM algorithm')
  const { left } = job
  const f = (n: number) => n.toLocaleString(t('pt-BR', 'en-US'))
  return (
    <div className="job" role="status">
      <div>
        <b>{name}</b>{' '}
        {job.total > 1 ? t(`${f(job.done)} de ${f(job.total)}`, `${f(job.done)} of ${f(job.total)}`) : t('Calculando…', 'Calculating…')}
        {left !== null ? <span> · {left < 90 ? t(`falta(m) cerca de ${Math.max(1, Math.round(left))} s`, `about ${Math.max(1, Math.round(left))} s left`) : t(`faltam cerca de ${Math.round(left / 60)} min`, `about ${Math.round(left / 60)} min left`)}</span> : null}
        <p>{t('Usa bastante o processador do seu computador. Mantenha esta aba aberta.', 'Uses a lot of your computer’s processor. Keep this tab open.')}</p>
      </div>
      <progress value={job.total > 1 ? job.done : undefined} max={job.total > 1 ? job.total : undefined} />
      <button className="button" onClick={cancelJob}><X />{t('Cancelar', 'Cancel')}</button>
    </div>
  )
}

export function Toasts() {
  const { t } = useT()
  const { toasts, dismiss } = useUi()
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((x) => (
        <div key={x.id} className={`toast ${x.kind}`} role={x.kind === 'error' ? 'alert' : undefined}>
          <span>{x.text}</span>
          <button className="tool icon small" aria-label={t('Fechar aviso', 'Dismiss')} onClick={() => dismiss(x.id)}><X /></button>
        </div>
      ))}
    </div>
  )
}
