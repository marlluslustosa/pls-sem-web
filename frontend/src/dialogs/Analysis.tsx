import { useMemo, useState } from 'react'
import { groupings } from '../analyses/groupings.ts'
import { analysisIds, definitionOf, sectionOf, type AnalysisId } from '../analyses/index.ts'
import { rivalsOf } from '../analyses/rivals.ts'
import { useT } from '../i18n.ts'
import { runAnalysis } from '../state/analysis.ts'
import { useModel, useProject } from '../state/project.ts'
import { useUi } from '../state/ui.ts'
import { Modal } from '../ui/Modal.tsx'

type Options = Record<string, unknown>
interface FormProps {
  options: Options
  change(o: Options): void
}

/** Escolha da coluna e dos dois grupos, já preenchida com a opção mais provável. */
function GroupFields({ options, change }: FormProps) {
  const { t } = useT()
  const list = useGroupings()
  const g = list.find((x) => x.column === options.column)
  if (!list.length || !g)
    return (
      <p className="notice">
        {t('Nenhuma coluna livre separa os casos em grupos. Inclua nos dados uma coluna como gênero, turma ou tipo de cliente e importe de novo.', 'No free column splits the cases into groups. Add to the data a column such as gender, class or customer type and import again.')}
      </p>
    )
  const pick = (k: 'a' | 'b', name: string) => {
    const other = k === 'a' ? 'b' : 'a'
    // Escolher o mesmo grupo dos dois lados troca um pelo outro.
    change({ ...options, [k]: name, ...(options[other] === name ? { [other]: options[k] } : {}) })
  }
  const small = [options.a, options.b].map((n) => g.groups.find((x) => x.name === n)).find((x) => x && x.n < 50)
  return (
    <>
      <label className="field">{t('Coluna que separa os grupos', 'Column that splits the groups')}
        <select value={g.column} onChange={(e) => change({ ...options, ...firstGroups(list.find((x) => x.column === e.target.value)!) })}>
          {list.map((x) => <option key={x.column} value={x.column}>{x.column}</option>)}
        </select>
        {g.cut !== undefined ? <span className="hint">{t('Esta coluna tem muitos valores e foi dividida na mediana.', 'This column has many values and was split at the median.')}</span> : null}
      </label>
      {(['a', 'b'] as const).map((k) => (
        <label key={k} className="field">{k === 'a' ? t('Primeiro grupo', 'First group') : t('Segundo grupo', 'Second group')}
          <select value={String(options[k])} disabled={g.cut !== undefined} onChange={(e) => pick(k, e.target.value)}>
            {g.groups.map((x) => <option key={x.name} value={x.name}>{`${x.name} (n = ${x.n})`}</option>)}
          </select>
        </label>
      ))}
      {small ? <p className="notice">{t(`O grupo ${small.name} tem só ${small.n} casos. Com grupos pequenos, só diferenças muito grandes aparecem.`, `Group ${small.name} has only ${small.n} cases. With small groups, only very large differences show up.`)}</p> : null}
    </>
  )
}
const firstGroups = (g: ReturnType<typeof groupings>[number]): Options => {
  // Os dois maiores grupos, na ordem em que aparecem na coluna.
  const top = [...g.groups].sort((x, y) => y.n - x.n).slice(0, 2)
  const [a, b] = g.groups.filter((x) => top.includes(x))
  return { column: g.column, a: a.name, b: b.name, cut: g.cut }
}
function useGroupings() {
  const dataset = useProject((s) => s.project?.dataset ?? null)
  const model = useModel()
  return useMemo(() => (dataset ? groupings(dataset, new Set(model?.constructs.flatMap((c) => c.items))) : []), [dataset, model])
}

/** Quais modelos entram na comparação; não há nada a escolher. */
function RivalList({ names }: { names: string[] }) {
  const { t } = useT()
  const model = useModel()
  return names.length
    ? <p>{t(`“${model?.name}” será comparado com: ${names.join(', ')}.`, `“${model?.name}” will be compared with: ${names.join(', ')}.`)}</p>
    : <p className="notice">{t('Este projeto ainda não tem outro modelo que explique o mesmo resultado. No painel da esquerda, duplique este modelo, mude os caminhos na cópia e volte aqui.', 'This project has no other model that explains the same outcome yet. In the left panel, duplicate this model, change the paths in the copy and come back here.')}</p>
}

/** Janela única para as análises do catálogo: já abre pronta para calcular. */
export function AnalysisDialog({ id }: { id: AnalysisId }) {
  const { t } = useT()
  const set = useUi((s) => s.set)
  const d = definitionOf(id, t)
  const list = useGroupings()
  const [options, setOptions] = useState<Options>(() => ({ ...d.defaults, ...(id === 'groups' && list[0] ? firstGroups(list[0]) : {}) }))
  const project = useProject((s) => s.project)
  const model = useModel()
  const rivals = useMemo(() => (id === 'models' && project?.dataset && model ? rivalsOf(model, project.models, project.dataset, project.settings) : []), [id, project, model])
  const ready = id === 'groups' ? !!list.length : id !== 'models' || !!rivals.length
  const chosen = id === 'groups' || id === 'models'
  const start = async () => {
    set({ dialog: null })
    const o = Object.fromEntries(Object.entries(options).map(([k, v]) => {
      const f = d.fields.find((x) => x.key === k)
      return [k, f ? Math.min(f.max, Math.max(f.min, Math.round(Number(v) || f.min))) : v]
    }))
    if (await runAnalysis(id, o)) {
      set({ view: 'report', section: sectionOf[id] })
      useUi.getState().toast(t(`${d.name}: concluído.`, `${d.name}: finished.`), 'ok')
    }
  }
  const numbers = d.fields.map((f) => (
    <label key={f.key} className="field">{f.label}
      <input type="number" value={Number(options[f.key])} min={f.min} max={f.max} step={f.step} onChange={(e) => setOptions({ ...options, [f.key]: Number(e.target.value) })} />
      <span className="hint">{f.hint}</span>
    </label>
  ))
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
        {id === 'groups' ? <GroupFields options={options} change={setOptions} /> : null}
        {id === 'models' ? <RivalList names={rivals.map((r) => r.name)} /> : null}
        {chosen && ready ? <details className="more"><summary>{t('Mais opções', 'More options')}</summary>{numbers}</details> : null}
        {chosen ? null : numbers}
      </div>
    </Modal>
  )
}

/** Todas as análises do catálogo, cada uma apresentada pela pergunta que responde. */
export function MoreAnalyses() {
  const { t } = useT()
  const set = useUi((s) => s.set)
  return (
    <Modal wide title={t('Mais análises', 'More analyses')} lead={t('O que você quer saber sobre o seu modelo?', 'What do you want to know about your model?')}>
      <ul className="cards">
        {[...analysisIds].reverse().map((id) => {
          const d = definitionOf(id, t)
          return (
            <li key={id}>
              <button onClick={() => set({ dialog: { id: 'analysis', analysis: id } })}>
                <b>{d.question}</b>
                <span>{d.lead}</span>
                <span className="card-action">{d.name}</span>
              </button>
            </li>
          )
        })}
        <li>
          <button onClick={() => set({ dialog: { id: 'sample' } })}>
            <b>{t('Quantos respondentes eu preciso?', 'How many respondents do I need?')}</b>
            <span>{t('Diz o tamanho da amostra para perceber o menor efeito que importa.', 'Tells the sample size needed to detect the smallest effect that matters.')}</span>
            <span className="card-action">{t('Tamanho da amostra', 'Sample size')}</span>
          </button>
        </li>
      </ul>
    </Modal>
  )
}
