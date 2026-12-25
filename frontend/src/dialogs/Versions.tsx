import { useMemo, useState } from 'react'
import { describeEntry, settingName, settingValue } from '../audit/phrases.ts'
import { compareVersions, versionsOf, type Change, type Version } from '../audit/versions.ts'
import { formatNumber, useT } from '../i18n.ts'
import { uid } from '../model/types.ts'
import { useProject } from '../state/project.ts'
import { useUi } from '../state/ui.ts'
import { Modal } from '../ui/Modal.tsx'

/** Dois cálculos do projeto lado a lado, e o caminho de volta a qualquer um deles. */
export function Versions() {
  const { t, lang } = useT()
  const set = useUi((s) => s.set)
  const toast = useUi((s) => s.toast)
  const project = useProject((s) => s.project!)
  const list = useMemo(() => versionsOf(project), [project])
  const [ids, setIds] = useState<[string, string]>([list[1]?.id ?? '', list[0]?.id ?? ''])
  const [a, b] = ids.map((id) => list.find((v) => v.id === id))
  const same = useMemo(() => (a && b ? compareVersions(a.snap, b.snap) : null), [a, b])
  const when = (v: Version) => new Date(v.at).toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-US', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
  const n = (v: number | null) => formatNumber(v, lang, 3)
  if (!list.length || !a || !b || !same)
    return (
      <Modal title={t('Comparar versões', 'Compare versions')}>
        <p>{t('Ainda há um só cálculo neste projeto. Mude o modelo ou as opções e abra o relatório de novo: cada cálculo visto fica guardado aqui.', 'There is only one calculation in this project so far. Change the model or the options and open the report again: each calculation you look at is kept here.')}</p>
      </Modal>
    )
  const pick = (k: 0 | 1, label: string) => (
    <label className="field">{label}
      <select value={ids[k]} onChange={(e) => setIds(k ? [ids[0], e.target.value] : [e.target.value, ids[1]])}>
        {list.map((v, i) => <option key={v.id} value={v.id}>{when(v)}, {v.snap.model.name}{i ? '' : t(' (mais recente)', ' (latest)')}</option>)}
      </select>
      <button className="link" onClick={() => {
        const v = k ? b : a
        useProject.getState().addModel({ ...v.snap.model, id: uid('m'), name: `${v.snap.model.name} (${when(v)})` })
        set({ dialog: null, view: 'model', selection: [] })
        toast(t('A versão abriu como um novo modelo. O atual continua na lista.', 'The version opened as a new model. The current one stays in the list.'), 'ok')
      }}>{t('Abrir esta versão', 'Open this version')}</button>
    </label>
  )
  const [x, y] = [a.snap.settings, b.snap.settings]
  const changed = [
    ...same.actions.map((k) => describeEntry(k, lang)),
    ...(Object.keys({ ...x, ...y }) as (keyof typeof x)[]).filter((k) => x[k] !== y[k]).map((k) => `${settingName(k, t)}: ${settingValue(k, x[k], t)} → ${settingValue(k, y[k], t)}`),
    ...(a.snap.facts.data !== b.snap.facts.data || a.snap.estimate.n !== b.snap.estimate.n ? [t(`Dados: ${a.snap.facts.data}, ${a.snap.estimate.n} casos → ${b.snap.facts.data}, ${b.snap.estimate.n} casos`, `Data: ${a.snap.facts.data}, ${a.snap.estimate.n} cases → ${b.snap.facts.data}, ${b.snap.estimate.n} cases`)] : []),
  ]
  const table = (corner: string, rows: Change[]) => (
    <div className="table-scroll"><table className="data">
      <thead><tr><th>{corner}</th><th className="num">{t('Antes', 'Before')}</th><th className="num">{t('Depois', 'After')}</th><th className="num">{t('Diferença', 'Difference')}</th></tr></thead>
      <tbody>{rows.map((r) => {
        const d = r.before === null || r.after === null ? null : r.after - r.before
        return <tr key={r.name}><th scope="row">{r.name}</th><td className="num">{n(r.before)}</td><td className="num">{n(r.after)}</td><td className={`num ${d !== null && Math.abs(d) >= 0.05 ? 'is-warn' : ''}`}>{d === null ? t(r.before === null ? 'novo' : 'saiu', r.before === null ? 'new' : 'removed') : n(d)}</td></tr>
      })}</tbody>
    </table></div>
  )
  return (
    <Modal wide title={t('Comparar versões', 'Compare versions')} lead={t('Cada cálculo que você viu no relatório fica guardado. Compare dois deles ou volte a um.', 'Each calculation you saw in the report is kept. Compare two of them or go back to one.')}>
      <div className="options-row">{pick(0, t('Antes', 'Before'))}{pick(1, t('Depois', 'After'))}</div>
      <h3>{t('O que mudou', 'What changed')}</h3>
      {changed.length ? <ul>{changed.map((c, i) => <li key={i}>{c}</li>)}</ul> : <p>{t('O desenho e as opções são os mesmos.', 'The drawing and the options are the same.')}</p>}
      <h3>{t('Caminhos', 'Paths')}</h3>{table(t('Relação', 'Relationship'), same.paths)}
      <h3>R²</h3>{table(t('Constructo', 'Construct'), same.r2)}
      <details className="more"><summary>{t('Cargas', 'Loadings')}</summary>{table(t('Indicador', 'Indicator'), same.loadings)}</details>
      <p className="hint">{t('Destaque: diferença de 0,05 ou mais, só para achar as mudanças maiores. Não é um teste.', 'Highlighted: difference of 0.05 or more, only to find the larger changes. It is not a test.')}</p>
    </Modal>
  )
}
