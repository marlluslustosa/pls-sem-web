import { jobName } from '../audit/phrases.ts'
import { Check, CircleHelp, Play, X } from 'lucide-react'
import { useT, type T } from '../i18n.ts'
import { cancelJob, useAnalysis, useResults, type Results } from '../state/analysis.ts'
import { useModel, useProject, type Project } from '../state/project.ts'
import { useUi, type View } from '../state/ui.ts'
import { useVideo } from '../help/videos.ts'
import type { Model } from '../model/types.ts'
import type { Issue } from '../model/validate.ts'
import { useIssues } from './CalculateButton.tsx'

/** O passo aceso é sempre a tela aberta; o texto diz o que fazer nela. */
function guide(p: Project, m: Model, issues: Issue[], r: Results, step: number, t: T): string {
  const error = issues.find((i) => i.level === 'error')
  if (!p.dataset) return t('Importe um arquivo do Excel, CSV, SPSS ou Stata com os seus dados.', 'Import an Excel, CSV, SPSS or Stata file with your data.')
  if (step === 1)
    return t('Confira os dados e os códigos de ausente. Depois vá para o Modelo.', 'Check the data and the missing value codes. Then go to the Model.')
  if (step === 4 && p.dataRuns?.length && !r.estimate) return t('Leia o que fazer, em destaque, e exporte as tabelas para o seu artigo.', 'Read what to do, highlighted, and export the tables to your paper.')
  if (!m.constructs.length)
    return t('Selecione indicadores na lista e arraste para a tela para criar um constructo.', 'Select indicators in the list and drag them to the canvas to create a construct.')
  if (!m.paths.length)
    return t('Ligue os constructos: aperte C e arraste de um até o outro.', 'Link the constructs: press C and drag from one to the other.')
  if (error) return `${t('Falta resolver', 'To fix')}: ${error.message}`
  if (step === 2) return t('Modelo pronto. O próximo passo é Calcular.', 'Model ready. The next step is Calculate.')
  if (step === 3) return t('Clique no botão Calcular, no alto, para abrir o relatório. A seta ao lado dele traz Bootstrapping e PLSpredict.', 'Click the Calculate button at the top to open the report. The arrow next to it has Bootstrapping and PLSpredict.')
  if (!r.bootstrap) return t('Leia os critérios de qualidade. Para saber a significância, rode o Bootstrapping.', 'Read the quality criteria. For significance, run Bootstrapping.')
  return t('Interprete os resultados e exporte as tabelas para o seu artigo.', 'Interpret the results and export the tables to your paper.')
}

export function Footer() {
  const { t } = useT()
  const project = useProject((s) => s.project)!
  const model = useModel()!
  const issues = useIssues()
  const results = useResults()
  const { view, calculate, set } = useUi()
  const video = useVideo(view)
  const ready = !!project.dataset && !issues.some((i) => i.level === 'error')
  const steps: { name: string; go: { view: View; calculate?: boolean }; done: boolean }[] = [
    { name: t('Dados', 'Data'), go: { view: 'data' }, done: !!project.dataset },
    { name: t('Modelo', 'Model'), go: { view: 'model' }, done: ready },
    { name: t('Calcular', 'Calculate'), go: { view: 'model', calculate: true }, done: ready && !!results.estimate },
    { name: t('Interpretar', 'Interpret'), go: { view: 'report' }, done: false },
  ]
  const step = view === 'data' ? 1 : view === 'report' ? 4 : calculate ? 3 : 2
  const text = guide(project, model, issues, results, step, t)
  return (
    <footer className="guide">
      <ol className="steps" aria-label={t('Passos', 'Steps')}>
        {steps.map((s, i) => {
          const now = i + 1 === step
          return (
            <li key={s.name} className={now ? 'is-now' : s.done ? 'is-done' : ''} aria-current={now ? 'step' : undefined}>
              <button onClick={() => set(s.go)}><span>{s.done && !now ? <Check /> : i + 1}</span>{s.name}</button>
            </li>
          )
        })}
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
  const name = jobName(job.kind, t)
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
          {x.action ? <button className="toast-action" onClick={() => { x.action!.run(); dismiss(x.id) }}>{x.action.label}</button> : null}
          <button className="tool icon small" aria-label={t('Fechar aviso', 'Dismiss')} onClick={() => dismiss(x.id)}><X /></button>
        </div>
      ))}
    </div>
  )
}
