import { FileText } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Cover } from '../audit/log.ts'
import { describeEntry } from '../audit/phrases.ts'
import { stepLines } from '../document/build.ts'
import { useT } from '../i18n.ts'
import { useProject } from '../state/project.ts'
import { useUi } from '../state/ui.ts'
import { Modal } from '../ui/Modal.tsx'

/** O registro do que foi feito, com a exportação em ABNT. */
export function Steps() {
  const { t, lang } = useT()
  const project = useProject((s) => s.project!)
  const setCover = useProject((s) => s.setCover)
  const toast = useUi((s) => s.toast)
  const [busy, setBusy] = useState<'pdf' | 'odt' | null>(null)
  const [tab, setTab] = useState<'steps' | 'all'>('steps')
  // Digitar na capa não muda os passos: a lista só se refaz quando o registro cresce.
  const { audit, name, models } = project
  const lines = useMemo(() => stepLines(useProject.getState().project!, lang), [audit, name, models, lang]) // eslint-disable-line react-hooks/exhaustive-deps
  const cover: Cover = project.cover ?? { title: t('Sumário executivo da análise', 'Executive summary of the analysis'), author: '', institution: '', program: '', city: '', year: String(new Date().getFullYear()) }
  const field = (key: keyof Cover, label: string, hint?: string) => (
    <label className="field">{label}
      <input value={cover[key]} placeholder={hint} onChange={(e) => setCover({ ...cover, [key]: e.target.value })} />
    </label>
  )
  const save = async (kind: 'pdf' | 'odt') => {
    setBusy(kind)
    try {
      const { exportSteps } = await import('../document/export.ts')
      await exportSteps(kind, cover)
      toast(t('Documento salvo na pasta de downloads.', 'Document saved to the downloads folder.'), 'ok')
    } catch (e) {
      toast(t(`Não foi possível gerar o documento: ${e instanceof Error ? e.message : String(e)}`, `The document could not be generated: ${e instanceof Error ? e.message : String(e)}`), 'error')
    }
    setBusy(null)
  }
  const time = (at: number) => new Date(at).toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-US', { dateStyle: 'short', timeStyle: 'medium' })
  return (
    <Modal
      wide title={t('Passos da execução', 'Execution steps')}
      lead={t('Tudo o que você fez neste projeto fica registrado, na ordem em que aconteceu. O documento sai em formato ABNT, com capa, introdução de cada passo, tabelas, figuras, referências e código R.', 'Everything you did in this project is recorded, in the order in which it happened. The document follows the Brazilian ABNT format, with cover, an introduction to each step, tables, figures, references and R code.')}
      footer={
        <>
          <span className="hint grow" role="status">{busy ? t('Montando o documento…', 'Preparing the document…') : null}</span>
          <button className="button" disabled={!!busy || !lines.length} onClick={() => void save('odt')}><FileText />{t('Baixar ODT', 'Download ODT')}</button>
          <button className="button primary" disabled={!!busy || !lines.length} onClick={() => void save('pdf')}><FileText />{t('Baixar PDF', 'Download PDF')}</button>
        </>
      }
    >
      <fieldset className="cover-fields" data-private>
        <legend>{t('Capa', 'Cover')}</legend>
        {field('institution', t('Instituição', 'Institution'), t('Universidade…', 'University…'))}
        {field('program', t('Programa ou curso', 'Program or course'))}
        {field('author', t('Autoria', 'Author'), t('Seu nome completo', 'Your full name'))}
        {field('title', t('Título', 'Title'))}
        {field('city', t('Cidade', 'City'))}
        {field('year', t('Ano', 'Year'))}
        <p className="hint">{t('Campos em branco ficam fora da capa. O que você digitar aqui é lembrado neste projeto.', 'Blank fields are left out of the cover. What you type here is remembered in this project.')}</p>
      </fieldset>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'steps'} onClick={() => setTab('steps')}>{t('Passos', 'Steps')} <small>{lines.length}</small></button>
        <button role="tab" aria-selected={tab === 'all'} onClick={() => setTab('all')}>{t('Registro completo', 'Complete record')} <small>{audit.entries.length}</small></button>
      </div>
      <div className="table-scroll steps-list">
        {tab === 'steps' ? (
          <table className="data compact">
            <thead><tr><th>{t('Seção', 'Section')}</th><th>{t('Passo', 'Step')}</th><th>{t('Data e hora', 'Date and time')}</th><th>{t('Síntese', 'Summary')}</th></tr></thead>
            <tbody>{lines.map((l) => <tr key={l.number}><td>{l.number}</td><th scope="row">{l.title}</th><td>{l.when}</td><td className="long">{l.gist}</td></tr>)}</tbody>
          </table>
        ) : (
          <table className="data compact">
            <thead><tr><th>{t('Data e hora', 'Date and time')}</th><th>{t('Onde', 'Where')}</th><th>{t('Ação', 'Action')}</th></tr></thead>
            <tbody>
              {audit.entries.map((e, i) => ({ e, i })).reverse().slice(0, 300).map(({ e, i }) => (
                <tr key={i}><td>{time(e.at)}</td><td>{e.kind === 'click' || e.kind === 'field' ? e.place : ''}</td><td className="long">{describeEntry(e, lang)}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {tab === 'all' && audit.entries.length > 300 ? <p className="hint">{t('Aqui, as 300 ações mais recentes. O documento traz todas.', 'Here, the 300 most recent actions. The document has all of them.')}</p> : null}
    </Modal>
  )
}
