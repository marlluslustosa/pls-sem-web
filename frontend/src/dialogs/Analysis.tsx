import { useMemo, useState } from 'react'
import { canWeaken } from '../analyses/simulation.ts'
import { fitsCbsem } from '../analyses/cbsem.ts'
import { clusters, groupings } from '../analyses/groupings.ts'
import { definitionOf, sectionOf, type AnalysisId } from '../analyses/index.ts'
import { triples } from '../analyses/pcm.ts'
import { outcomesOf } from '../analyses/qca.ts'
import { REBUS_LIMIT } from '../analyses/rebus.ts'
import { rivalsOf } from '../analyses/rivals.ts'
import { useT } from '../i18n.ts'
import type { Fimix } from '../analyses/fimix.ts'
import { currentResults, runAnalysis, useAnalysis, WEIGHTED } from '../state/analysis.ts'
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

/** Constructos formativos com indicadores e colunas numéricas que estão fora do modelo. */
function useRedundancy() {
  const dataset = useProject((s) => s.project?.dataset ?? null)
  const model = useModel()
  const input = useAnalysis((s) => s.input)
  return useMemo(() => {
    const used = new Set(model?.constructs.flatMap((c) => c.items))
    return {
      constructs: (input?.spec.constructs ?? []).filter((c) => c.mode === 'B' && c.items.length > 1 && c.items[0].startsWith('x')).map((c) => ({ id: c.id, name: input!.label[c.id] })),
      columns: dataset?.columns.filter((c) => c.kind === 'number' && !used.has(c.name)).map((c) => c.name) ?? [],
    }
  }, [dataset, model, input])
}
function RedundancyFields({ options, change }: FormProps) {
  const { t } = useT()
  const { constructs, columns } = useRedundancy()
  if (!columns.length)
    return <p className="notice">{t('Os dados não têm outra pergunta além das que já estão no modelo. Esta análise precisa de uma pergunta geral sobre o mesmo conceito.', 'The data have no question other than those already in the model. This analysis needs an overall question on the same concept.')}</p>
  return (
    <>
      <label className="field">{t('Constructo formativo', 'Formative construct')}
        <select value={String(options.construct)} onChange={(e) => change({ ...options, construct: e.target.value })}>
          {constructs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label className="field">{t('Pergunta geral sobre o mesmo conceito', 'Overall question on the same concept')}
        <select value={String(options.column)} onChange={(e) => change({ ...options, column: e.target.value })}>
          <option value="">{t('Escolha a coluna', 'Choose the column')}</option>
          {columns.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <span className="hint">{t('Uma pergunta que resuma o conceito, respondida pelas mesmas pessoas.', 'A question that summarizes the concept, answered by the same people.')}</span>
      </label>
    </>
  )
}

/** O REBUS só existe para constructos reflexivos; nos outros casos não há o que escolher. */
function MethodField({ options, change }: FormProps) {
  const { t } = useT()
  const spec = useAnalysis((s) => s.input?.spec)
  const rows = useProject((s) => s.project?.dataset?.rows ?? 0)
  if (!spec || spec.dimensions || rows > REBUS_LIMIT || spec.constructs.some((c) => c.mode === 'B' && c.items.length > 1)) return null
  return (
    <label className="field">{t('Como formar os segmentos', 'How to form the segments')}
      <select value={String(options.method ?? '')} onChange={(e) => change(Object.fromEntries([...Object.entries(options).filter(([k]) => k !== 'method'), ...(e.target.value ? [['method', e.target.value]] : [])]))}>
        <option value="">{t('Pela predição: PLS-POS (recomendado)', 'By prediction: PLS-POS (recommended)')}</option>
        <option value="rebus">{t('Pelos resíduos: REBUS-PLS', 'By residuals: REBUS-PLS')}</option>
      </select>
    </label>
  )
}

function useClusters() {
  const dataset = useProject((s) => s.project?.dataset ?? null)
  const model = useModel()
  return useMemo(() => (dataset ? clusters(dataset, new Set(model?.constructs.flatMap((c) => c.items))) : []), [dataset, model])
}
function ClusterField({ options, change }: FormProps) {
  const { t } = useT()
  const list = useClusters()
  return (
    <label className="field">{t('Coluna que diz o grupo de cada pessoa', 'Column that tells the group of each person')}
      <select value={String(options.column)} onChange={(e) => change({ ...options, column: e.target.value })}>
        <option value="">{t('Escolha a coluna', 'Choose the column')}</option>
        {list.map((c) => <option key={c.column} value={c.column}>{t(`${c.column} (${c.groups} grupos)`, `${c.column} (${c.groups} groups)`)}</option>)}
      </select>
      <span className="hint">{t('Turma, equipe, loja, cidade… Não use idade nem outra medida da própria pessoa.', 'Class, team, store, city… Do not use age or any other measure of the person.')}</span>
    </label>
  )
}
function useOutcomes() {
  const input = useAnalysis((s) => s.input)
  return useMemo(() => (input ? outcomesOf(input.spec).map((id) => ({ id, name: input.label[id] })) : []), [input])
}
function OutcomeField({ options, change }: FormProps) {
  const { t } = useT()
  const list = useOutcomes()
  if (!list.length)
    return <p className="notice">{t('Esta análise precisa de um constructo que receba de duas a oito setas.', 'This analysis needs a construct that receives two to eight arrows.')}</p>
  return (
    <label className="field">{t('Resultado que você quer explicar', 'Outcome you want to explain')}
      <select value={String(options.outcome)} onChange={(e) => change({ ...options, outcome: e.target.value })}>
        {list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <span className="hint">{t('As condições são os constructos ligados a ele por uma seta.', 'The conditions are the constructs linked to it by an arrow.')}</span>
    </label>
  )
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
  const formative = useRedundancy()
  const outcomes = useOutcomes()
  const people = useProject((s) => s.project?.dataset?.rows ?? 0)
  const [options, setOptions] = useState<Options>(() => ({
    ...d.defaults,
    ...((id === 'groups' || id === 'invariance') && list[0] ? firstGroups(list[0]) : {}),
    ...(id === 'redundancy' ? { construct: formative.constructs[0]?.id ?? '' } : {}),
    // O último constructo da cadeia é, em geral, o que a pesquisa quer explicar.
    ...(id === 'qca' ? { outcome: outcomes.at(-1)?.id ?? '', cases: people < 150 ? 2 : 3 } : {}),
    ...(id === 'pos' ? { segments: Math.max(2, (currentResults().analyses?.fimix as Fimix | undefined)?.chosen ?? 2) } : {}),
  }))
  const project = useProject((s) => s.project)
  const model = useModel()
  const rivals = useMemo(() => (id === 'models' && project?.dataset && model ? rivalsOf(model, project.models, project.dataset, project.settings) : []), [id, project, model])
  const paired = id === 'groups' || id === 'invariance'
  const ready = paired ? !!list.length : id === 'qca' ? !!options.outcome : id === 'redundancy' ? !!options.construct && !!options.column : id === 'nested' ? !!options.column : id !== 'models' || !!rivals.length
  const chosen = paired || id === 'cbsem' || id === 'models' || id === 'redundancy' || id === 'qca'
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
  const ranked = project?.settings.estimation === 'ordinal' || project?.settings.estimation === 'robust'
  const weighted = !!project?.settings.weights && !WEIGHTED.has(id)
  const input = useAnalysis((s) => s.input)
  const fields = d.fields.filter((f) => f.key !== 'strength' || !input || canWeaken(input.spec))
  const inputs = (list: typeof fields) => list.map((f) => (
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
        {weighted ? <p className="notice">{t('Esta análise não usa os pesos amostrais: cada caso conta uma vez.', 'This analysis does not use the sampling weights: each case counts once.')}</p> : null}
        {ranked ? <p className="notice">{t('Esta análise usa as correlações comuns entre os itens, não as do tipo de estimação escolhido.', 'This analysis uses the ordinary correlations between items, not those of the chosen estimation type.')}</p> : null}
        {paired ? <GroupFields options={options} change={setOptions} /> : null}
        {id === 'pos' ? <MethodField options={options} change={setOptions} /> : null}
        {id === 'qca' ? <OutcomeField options={options} change={setOptions} /> : null}
        {id === 'redundancy' ? <RedundancyFields options={options} change={setOptions} /> : null}
        {id === 'nested' ? <ClusterField options={options} change={setOptions} /> : null}
        {id === 'models' ? <RivalList names={rivals.map((r) => r.name)} /> : null}
        {chosen && ready && d.fields.length ? <details className="more"><summary>{t('Mais opções', 'More options')}</summary>{inputs(fields)}</details> : null}
        {chosen ? null : inputs(fields.filter((f) => !f.more))}
        {!chosen && fields.some((f) => f.more) ? <details className="more"><summary>{t('Mais opções', 'More options')}</summary>{inputs(fields.filter((f) => f.more))}</details> : null}
      </div>
    </Modal>
  )
}

/** Todas as análises do catálogo, cada uma apresentada pela pergunta que responde. */
export function MoreAnalyses() {
  const { t } = useT()
  const set = useUi((s) => s.set)
  // Só aparece o que serve ao modelo atual.
  const formative = useRedundancy().constructs.length > 0
  const clustered = useClusters().length > 0
  const factors = useAnalysis((s) => !!s.input && fitsCbsem(s.input.spec))
  const combined = useOutcomes().length > 0
  const mediated = useAnalysis((s) => !!s.input && triples(s.input.spec).length > 0)
  const sample = {
    question: t('Quantos respondentes eu preciso?', 'How many respondents do I need?'),
    lead: t('Diz o tamanho da amostra para perceber o menor efeito que importa.', 'Tells the sample size needed to detect the smallest effect that matters.'),
    name: t('Tamanho da amostra', 'Sample size'),
  }
  const topics: { title: string; ids: (AnalysisId | 'sample')[] }[] = [
    { title: t('Sobre as pessoas', 'About the people'), ids: ['groups', 'invariance', 'nested', 'tree', 'fimix', 'pos', 'sample', 'simulation'] },
    { title: t('Sobre os efeitos', 'About the effects'), ids: ['nca', 'curves', 'qca', 'copula', 'pcm'] },
    { title: t('Sobre os constructos', 'About the constructs'), ids: ['cta', 'redundancy'] },
    { title: t('Sobre o modelo inteiro', 'About the whole model'), ids: ['cbsem', 'models', 'exactFit'] },
  ]
  return (
    <Modal wide title={t('Mais análises', 'More analyses')} lead={t('O que você quer saber sobre o seu modelo?', 'What do you want to know about your model?')}>
      {topics.map(({ title, ids }) => (
        <section key={title} className="topic">
          <h3>{title}</h3>
          <ul className="cards">
            {ids.filter((id) => (id !== 'redundancy' || formative) && (id !== 'nested' || clustered) && (id !== 'pcm' || mediated) && (id !== 'qca' || combined) && ((id !== 'cbsem' && id !== 'invariance') || factors)).map((id) => {
              const d = id === 'sample' ? sample : definitionOf(id, t)
              return (
                <li key={id}>
                  <button onClick={() => set({ dialog: id === 'sample' ? { id } : { id: 'analysis', analysis: id } })}>
                    <b>{d.question}</b>
                    <span>{d.lead}</span>
                    <span className="card-action">{d.name}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </Modal>
  )
}
