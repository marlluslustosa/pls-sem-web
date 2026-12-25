import { useMemo, useState } from 'react'
import { useT } from '../i18n.ts'
import type { Column, Dataset } from '../model/types.ts'
import { useModel, useProject } from '../state/project.ts'
import { runData } from '../state/dataRuns.ts'
import { useUi } from '../state/ui.ts'
import { levelsOf } from '../stats/columns.ts'
import { dataAnalysisIds, type DataAnalysisId } from '../stats/compute.ts'
import { dataDefinition, runSection, type Choice, type Role, type Theme } from '../stats/index.ts'
import type { DataOptions } from '../stats/types.ts'
import { Modal } from '../ui/Modal.tsx'

/** Escolha de várias colunas, com busca quando a lista é longa. */
export function Checks({ role, columns, chosen, onChange }: { role: Role; columns: string[]; chosen: string[]; onChange(v: string[]): void }) {
  const { t } = useT()
  const [find, setFind] = useState('')
  const shown = columns.filter((c) => c.toLowerCase().includes(find.trim().toLowerCase()))
  return (
    <fieldset className="field">
      <legend>{role.label}{chosen.length ? ` (${chosen.length})` : ''}</legend>
      {role.hint ? <span className="hint">{role.hint}</span> : null}
      {columns.length > 12 ? <input type="search" value={find} placeholder={t('Buscar coluna', 'Find column')} aria-label={t(`Buscar em ${role.label}`, `Find in ${role.label}`)} onChange={(e) => setFind(e.target.value)} /> : null}
      <div className="checks">
        {shown.map((c) => (
          <label key={c}><input type="checkbox" checked={chosen.includes(c)} disabled={!chosen.includes(c) && chosen.length >= role.max} onChange={(e) => onChange(e.target.checked ? [...chosen, c] : chosen.filter((x) => x !== c))} />{c}</label>
        ))}
        {shown.length ? null : <span className="hint">{t('Nenhuma coluna encontrada.', 'No column found.')}</span>}
      </div>
    </fieldset>
  )
}

/** Colunas que cabem em um papel: categorias precisam de poucos valores. */
const fits = (role: Role, c: Column, levels: number) => levels > 1 && (role.kind === 'cluster' ? levels >= 5 && levels <= c.values.length / 2 : role.kind === 'any' || (role.kind === 'number' ? c.kind === 'number' : levels <= 12))

function useColumns(dataset: Dataset) {
  return useMemo(() => dataset.columns.map((c) => ({ c, levels: levelsOf(dataset, c).length })), [dataset])
}

/** Janela única das análises só com os dados: o que cada uma pede vem da definição dela. */
export function DataAnalysisDialog({ id, run }: { id: DataAnalysisId; run?: string }) {
  const { t } = useT()
  const set = useUi((s) => s.set)
  const toast = useUi((s) => s.toast)
  const dataset = useProject((s) => s.project!.dataset!)
  const before = useProject((s) => s.project!.dataRuns?.find((r) => r.uid === run))
  const constructs = useModel()?.constructs ?? []
  const items = constructs.flatMap((c) => c.items)
  const d = dataDefinition(id, t)
  const [o, setO] = useState<DataOptions>(() => {
    const start = before?.options ?? { ...d.defaults, roles: d.start?.(items) ?? d.defaults.roles }
    // Uma coluna pode ter saído dos dados desde a última vez.
    const there = new Set(dataset.columns.map((c) => c.name))
    return { ...start, roles: Object.fromEntries(d.roles.map((r) => [r.key, (start.roles[r.key] ?? []).filter((n) => there.has(n))])) }
  })
  const columns = useColumns(dataset)
  const pick = (key: string, names: string[]) =>
    // Uma coluna só ocupa um lugar.
    setO({ ...o, roles: Object.fromEntries(Object.entries(o.roles).map(([k, v]) => [k, k === key ? names : v.filter((n) => !names.includes(n))])) })
  const plan = d.plan?.(o, dataset) ?? null
  const ready = d.roles.every((r) => o.roles[r.key].length >= r.min) && !plan?.blocked
  const used = (d.categories ?? []).flatMap((k) => o.roles[k])
  const codes = d.categories ? columns.filter(({ c, levels }) => c.kind === 'number' && levels > 2 && levels <= 12 && used.includes(c.name)).map(({ c }) => c.name) : []
  const field = (role: Role) => {
    // O resultado já escolhido não aparece entre as explicações.
    const single = d.roles.filter((r) => r.max === 1 && r.key !== role.key).flatMap((r) => o.roles[r.key])
    const list = columns.filter(({ c, levels }) => fits(role, c, levels) && !single.includes(c.name)).map(({ c }) => c.name)
    if (role.max > 1) return <Checks key={role.key} role={role} columns={list} chosen={o.roles[role.key]} onChange={(v) => pick(role.key, v)} />
    return (
      <label key={role.key} className="field">{role.label}
        <select value={o.roles[role.key][0] ?? ''} onChange={(e) => pick(role.key, e.target.value ? [e.target.value] : [])}>
          <option value="">{t('Escolha a coluna', 'Choose the column')}</option>
          {columns.filter(({ c, levels }) => fits(role, c, levels)).map(({ c }) => <option key={c.name} value={c.name}>{c.name}</option>)}
        </select>
        {role.hint ? <span className="hint">{role.hint}</span> : null}
      </label>
    )
  }
  const choice = (c: Choice) => (
    <label key={c.key} className="field">{c.label}
      <select value={String(o[c.key])} onChange={(e) => setO({ ...o, [c.key]: e.target.value })}>
        {c.options.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
      </select>
      {c.hint ? <span className="hint">{c.hint}</span> : null}
    </label>
  )
  const start = async () => {
    set({ dialog: null })
    const numbers = Object.fromEntries(d.fields.map((f) => [f.key, Math.min(f.max, Math.max(f.min, Math.round(Number(o[f.key]) || f.min)))]))
    const clean = { ...o, ...numbers, ...(o.categorical ? { categorical: o.categorical.filter((c) => codes.includes(c)) } : {}) }
    const blocks = d.blocks ? Object.fromEntries(constructs.flatMap((c) => c.items.map((i) => [i, c.name]))) : undefined
    const at = await runData(id, { ...clean, ...(blocks ? { blocks } : {}) }, run)
    if (at) {
      set({ view: 'report', section: runSection(at) })
      toast(t(`${d.name}: concluído.`, `${d.name}: finished.`), 'ok')
    }
  }
  return (
    <Modal
      title={d.name} lead={d.lead}
      footer={
        <>
          <button className="button" onClick={() => set({ dialog: null })}>{t('Cancelar', 'Cancel')}</button>
          <button className="button primary" disabled={!ready} onClick={() => void start()}>{t('Iniciar', 'Start')}</button>
        </>
      }
    >
      <div className="fields">
        {d.roles.filter((r) => !r.more).map(field)}
        {d.choices?.filter((c) => c.when?.(o)).map(choice)}
        {plan ? <p className="notice" aria-live="polite">{plan.text}</p> : null}
        {d.fields.length || d.choices?.length || codes.length || d.roles.some((r) => r.more) ? <details className="more"><summary>{t('Mais opções', 'More options')}</summary>
          {d.choices?.filter((c) => !c.when).map(choice)}
          {d.roles.filter((r) => r.more).map(field)}
          {codes.length ? (
            <Checks
              role={{ key: 'categorical', label: t('Números que são códigos de categorias', 'Numbers that are category codes'), hint: t('Marque se 1, 2, 3… são só rótulos, como região ou curso.', 'Check if 1, 2, 3… are only labels, such as region or course.'), kind: 'any', min: 0, max: 99 }}
              columns={codes} chosen={(o.categorical ?? []).filter((c) => codes.includes(c))} onChange={(categorical) => setO({ ...o, categorical })}
            />
          ) : null}
          {d.fields.map((f) => (
            <label key={f.key} className="field">{f.label}
              <input type="number" value={Number(o[f.key])} min={f.min} max={f.max} step={f.step} onChange={(e) => setO({ ...o, [f.key]: Number(e.target.value) })} />
              <span className="hint">{f.hint}</span>
            </label>
          ))}
        </details> : null}
      </div>
    </Modal>
  )
}

/** Todas as análises que só precisam dos dados, cada uma pela pergunta que responde. */
export function OtherAnalyses() {
  const { t } = useT()
  const set = useUi((s) => s.set)
  const themes: { id: Theme; name: string }[] = [
    { id: 'prepare', name: t('As perguntas e as respostas estão boas?', 'Are the questions and the answers good?') },
    { id: 'groups', name: t('Há diferença entre grupos ou momentos?', 'Is there a difference between groups or moments?') },
    { id: 'relations', name: t('O que se relaciona com o quê?', 'What is related to what?') },
    { id: 'network', name: t('Como as perguntas se ligam umas às outras?', 'How do the questions link to each other?') },
    { id: 'measure', name: t('Avaliadores, tempo e outros estudos', 'Raters, time and other studies') },
  ]
  return (
    <Modal wide title={t('Outras análises', 'Other analyses')} lead={t('Só com as colunas dos seus dados, sem desenhar um modelo.', 'With the columns of your data only, without drawing a model.')}>
      {themes.map((theme) => <section key={theme.id} className="theme"><h3>{theme.name}</h3><ul className="cards">
        {dataAnalysisIds.filter((id) => dataDefinition(id, t).theme === theme.id).map((id) => {
          const d = dataDefinition(id, t)
          return (
            <li key={id}>
              <button onClick={() => set({ dialog: { id: 'data-analysis', analysis: id } })}>
                <b>{d.question}</b><span>{d.lead}</span><span className="card-action">{d.name}</span>
              </button>
            </li>
          )
        })}
      </ul></section>)}
    </Modal>
  )
}
