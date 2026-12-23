import { useMemo, useState } from 'react'
import { useT } from '../i18n.ts'
import { groupByPrefix } from '../model/suggest.ts'
import { numericColumns, uid, type Construct } from '../model/types.ts'
import { useModel, useProject } from '../state/project.ts'
import { useUi } from '../state/ui.ts'
import { Modal } from '../ui/Modal.tsx'

/** Agrupa as colunas por prefixo e cria todos os constructos confirmados de uma vez. */
export function FromData() {
  const { t } = useT()
  const model = useModel()!
  const dataset = useProject((s) => s.project!.dataset)
  const addConstructs = useProject((s) => s.addConstructs)
  const set = useUi((s) => s.set)
  const groups = useMemo(() => {
    const used = new Set(model.constructs.flatMap((c) => c.items))
    const names = new Set(model.constructs.map((c) => c.name.toLowerCase()))
    return groupByPrefix(numericColumns(dataset).filter((c) => !used.has(c))).filter((g) => !names.has(g.name.toLowerCase()))
  }, [dataset, model])
  // Colunas avulsas costumam ser perfil ou item único; o usuário escolhe.
  const [rows, setRows] = useState(() => groups.map((g) => ({ ...g, on: g.items.length > 1, mode: 'A' as 'A' | 'B' })))
  const patch = (i: number, p: Partial<(typeof rows)[number]>) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...p } : x)))
  const chosen = rows.filter((r) => r.on && r.name.trim())
  const names = chosen.map((r) => r.name.trim().toLowerCase())
  const repeated = new Set(names).size !== names.length
  const create = () => {
    const x0 = model.constructs.length ? Math.max(...model.constructs.map((c) => c.x)) + 380 : 0
    const perColumn = Math.max(3, Math.ceil(Math.sqrt(chosen.length)))
    const cs = chosen.map((r, i): Construct => ({
      id: uid('c'), name: r.name.trim(), mode: r.mode, items: r.items, side: 'left',
      x: x0 + Math.floor(i / perColumn) * 380, y: (i % perColumn) * 210,
    }))
    addConstructs(cs)
    set({ dialog: null, selection: [], view: 'model' })
  }
  return (
    <Modal
      wide title={t('Montar a partir dos dados', 'Build from the data')}
      lead={t('Os indicadores foram agrupados pelo início do nome. Marque os constructos do seu modelo, ajuste os nomes e crie todos de uma vez.', 'Indicators were grouped by the beginning of their names. Check the constructs in your model, adjust the names and create them all at once.')}
      footer={
        <>
          {repeated ? <span className="field-error" role="alert">{t('Há nomes repetidos.', 'Some names are repeated.')}</span> : null}
          <button className="button" onClick={() => set({ dialog: null })}>{t('Cancelar', 'Cancel')}</button>
          <button className="button primary" onClick={create} disabled={!chosen.length || repeated}>
            {chosen.length === 1 ? t('Criar 1 constructo', 'Create 1 construct') : t(`Criar ${chosen.length} constructos`, `Create ${chosen.length} constructs`)}
          </button>
        </>
      }
    >
      {rows.length ? (
        <table className="data compact">
          <thead><tr><th style={{ width: 48 }}>{t('Usar', 'Use')}</th><th>{t('Nome', 'Name')}</th><th>{t('Mensuração', 'Measurement')}</th><th>{t('Indicadores', 'Indicators')}</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.items[0]} className={r.on ? '' : 'is-off'}>
                <td><input type="checkbox" checked={r.on} onChange={(e) => patch(i, { on: e.target.checked })} aria-label={t(`Usar ${r.name}`, `Use ${r.name}`)} /></td>
                <td><input value={r.name} onChange={(e) => patch(i, { name: e.target.value })} aria-label={t('Nome do constructo', 'Construct name')} /></td>
                <td>
                  <select value={r.mode} onChange={(e) => patch(i, { mode: e.target.value as 'A' | 'B' })} aria-label={t('Mensuração', 'Measurement')}>
                    <option value="A">{t('Reflexivo', 'Reflective')}</option>
                    <option value="B">{t('Formativo', 'Formative')}</option>
                  </select>
                </td>
                <td className="items">{r.items.join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p>{t('Todos os indicadores numéricos já estão em uso.', 'All numeric indicators are already in use.')}</p>}
    </Modal>
  )
}
