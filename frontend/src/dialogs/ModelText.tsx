import { useMemo, useState } from 'react'
import { useT } from '../i18n.ts'
import { modelText, parseModel } from '../model/syntax.ts'
import { validate } from '../model/validate.ts'
import { useModel, useProject } from '../state/project.ts'
import { useUi } from '../state/ui.ts'
import { Modal } from '../ui/Modal.tsx'

/** O desenho em texto: quem vem do lavaan escreve, e o desenho acompanha. */
export function ModelText() {
  const { t } = useT()
  const model = useModel()!
  const dataset = useProject((s) => s.project!.dataset)
  const settings = useProject((s) => s.project!.settings)
  const set = useUi((s) => s.set)
  const toast = useUi((s) => s.toast)
  const [text, setText] = useState(() => (model.constructs.length ? modelText(model, t) : ''))
  const { model: next, problems } = useMemo(() => parseModel(text, model, dataset, t), [text, model, dataset, t])
  const cycle = useMemo(() => (problems.length || !next.constructs.length ? [] : validate(next, dataset, t, settings).filter((i) => i.level === 'error')), [next, problems, dataset, settings, t])
  const count = t(`${next.constructs.length} constructos, ${next.paths.length} caminhos${next.moderations.length ? ` e ${next.moderations.length} ${next.moderations.length === 1 ? 'moderação' : 'moderações'}` : ''}.`, `${next.constructs.length} constructs, ${next.paths.length} paths${next.moderations.length ? ` and ${next.moderations.length} ${next.moderations.length === 1 ? 'moderation' : 'moderations'}` : ''}.`)
  return (
    <Modal
      wide title={t('Modelo em texto', 'Model as text')}
      lead={t('O mesmo desenho, escrito no estilo do lavaan. Mude aqui e o desenho acompanha.', 'The same drawing, written in lavaan style. Change it here and the drawing follows.')}
      footer={
        <>
          <button className="button" onClick={() => set({ dialog: null })}>{t('Cancelar', 'Cancel')}</button>
          <button className="button primary" disabled={!!problems.length || !next.constructs.length} onClick={() => {
            useProject.getState().replaceModel(next)
            set({ dialog: null, view: 'model', selection: [] })
            toast(t(`Desenho atualizado: ${count}`, `Drawing updated: ${count}`), 'ok')
          }}>{t('Atualizar o desenho', 'Update the drawing')}</button>
        </>
      }
    >
      <textarea className="code model-text" data-private spellCheck={false} aria-label={t('Modelo em texto', 'Model as text')} value={text} onChange={(e) => setText(e.target.value)} rows={14}
        placeholder={'LIKE =~ like_1 + like_2 + like_3\nCUSL =~ cusl_1 + cusl_2\n\nCUSL ~ LIKE'} />
      <div aria-live="polite">
        {problems.length ? <ul className="notice warning">{problems.slice(0, 6).map((p, i) => <li key={i}>{t(`Linha ${p.line}: ${p.message}`, `Line ${p.line}: ${p.message}`)}</li>)}</ul>
          : next.constructs.length ? <p className="notice">{count}{cycle.length ? ` ${cycle[0].message}` : ''}</p> : null}
      </div>
      <dl className="legend">
        <div><dt>A =~ a1 + a2</dt><dd>{t('A é reflexivo, medido por a1 e a2', 'A is reflective, measured by a1 and a2')}</dd></div>
        <div><dt>B &lt;~ b1 + b2</dt><dd>{t('B é formativo', 'B is formative')}</dd></div>
        <div><dt>C ~ A + B</dt><dd>{t('A e B explicam C', 'A and B explain C')}</dd></div>
        <div><dt>C ~ A + B + A:B</dt><dd>{t('B modera o efeito de A em C', 'B moderates the effect of A on C')}</dd></div>
      </dl>
    </Modal>
  )
}
