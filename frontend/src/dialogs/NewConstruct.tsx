import { useState } from 'react'
import { useT } from '../i18n.ts'
import { suggestName } from '../model/suggest.ts'
import { useModel, useProject } from '../state/project.ts'
import { useUi } from '../state/ui.ts'
import { Modal } from '../ui/Modal.tsx'

export function NewConstruct({ items, x, y }: { items: string[]; x: number; y: number }) {
  const { t } = useT()
  const model = useModel()!
  const addConstruct = useProject((s) => s.addConstruct)
  const set = useUi((s) => s.set)
  const taken = new Set(model.constructs.map((c) => c.name.toLowerCase()))
  const [name, setName] = useState(() => {
    const base = suggestName(items) || `${t('CONSTRUCTO', 'CONSTRUCT')} ${model.constructs.length + 1}`
    let out = base
    for (let i = 2; taken.has(out.toLowerCase()); i++) out = `${base}_${i}`
    return out
  })
  const [mode, setMode] = useState<'A' | 'B'>('A')
  const repeated = taken.has(name.trim().toLowerCase())
  const moved = model.constructs.filter((c) => c.items.some((i) => items.includes(i)))
  const create = () => {
    if (!name.trim() || repeated) return
    // Metade direita da tela: indicadores à direita, como o usuário espera de um destino.
    const mid = model.constructs.length ? model.constructs.reduce((s, c) => s + c.x, 0) / model.constructs.length : x
    const id = addConstruct({ name: name.trim(), mode, items, x, y, side: x > mid + 60 ? 'right' : 'left' })
    set({ dialog: null, selection: [id], tool: 'select' })
  }
  return (
    <Modal
      title={t('Novo constructo', 'New construct')}
      footer={
        <>
          <button className="button" onClick={() => set({ dialog: null })}>{t('Cancelar', 'Cancel')}</button>
          <button className="button primary" onClick={create} disabled={!name.trim() || repeated}>{t('Criar', 'Create')}</button>
        </>
      }
    >
      <form className="fields" onSubmit={(e) => { e.preventDefault(); create() }}>
        <label className="field">{t('Nome', 'Name')}
          <input value={name} onChange={(e) => setName(e.target.value)} autoFocus onFocus={(e) => e.target.select()} data-tour="construct-name" />
        </label>
        {repeated ? <p className="field-error" role="alert">{t('Já existe um constructo com esse nome.', 'A construct with that name already exists.')}</p> : null}
        <fieldset className="field">
          <legend>{t('Mensuração', 'Measurement')}</legend>
          <div className="segmented">
            <label><input type="radio" name="new-mode" checked={mode === 'A'} onChange={() => setMode('A')} />{t('Reflexivo', 'Reflective')}</label>
            <label><input type="radio" name="new-mode" checked={mode === 'B'} onChange={() => setMode('B')} />{t('Formativo', 'Formative')}</label>
          </div>
        </fieldset>
        <p className="hint">
          {items.length
            ? `${t('Indicadores', 'Indicators')}: ${items.join(', ')}`
            : t('Sem indicadores por enquanto. Arraste-os da lista depois.', 'No indicators yet. Drag them from the list later.')}
        </p>
        {moved.length ? <p className="notice warning">{t(`Indicadores já usados em ${moved.map((c) => c.name).join(', ')} serão movidos para cá.`, `Indicators already used in ${moved.map((c) => c.name).join(', ')} will be moved here.`)}</p> : null}
      </form>
    </Modal>
  )
}
