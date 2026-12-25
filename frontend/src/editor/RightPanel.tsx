import { Plus, Trash2, X } from 'lucide-react'
import { Tabs } from 'radix-ui'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { formatNumber, formatP, useT } from '../i18n.ts'
import { dimensionOwners, type Construct, type Model, type Path, type Side } from '../model/types.ts'
import { record } from '../audit/record.ts'
import { useResults } from '../state/analysis.ts'
import { useModel, useProject } from '../state/project.ts'
import { useUi } from '../state/ui.ts'
import { IssueList, useIssues } from '../ui/CalculateButton.tsx'
import { useConnectFeedback } from './Canvas.tsx'
import { removeSelection } from './actions.ts'
import { stars } from './labels.ts'

export function RightPanel() {
  const { t } = useT()
  const { side, set } = useUi()
  const model = useModel()!
  const count = model.paths.length + model.moderations.length
  return (
    <aside className="panel right">
      <Tabs.Root value={side} onValueChange={(v) => set({ side: v as typeof side })}>
        <Tabs.List className="tabs" aria-label={t('Painel lateral', 'Side panel')}>
          <Tabs.Trigger value="properties">{t('Propriedades', 'Properties')}</Tabs.Trigger>
          <Tabs.Trigger value="hypotheses" data-tour="hypotheses">{t('Hipóteses', 'Hypotheses')}{count ? <small>{count}</small> : null}</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="properties"><Properties /></Tabs.Content>
        <Tabs.Content value="hypotheses"><Hypotheses /></Tabs.Content>
      </Tabs.Root>
    </aside>
  )
}

function Properties() {
  const { t } = useT()
  const model = useModel()!
  const selection = useUi((s) => s.selection)
  if (selection.length > 1)
    return (
      <div className="fields">
        <p>{t(`${selection.length} elementos selecionados.`, `${selection.length} elements selected.`)}</p>
        <button className="button danger" onClick={removeSelection}><Trash2 />{t('Excluir seleção', 'Delete selection')}</button>
      </div>
    )
  const c = model.constructs.find((x) => x.id === selection[0])
  if (c) return <ConstructFields key={c.id} c={c} />
  const m = model.moderations.find((x) => x.id === selection[0])
  const p = model.paths.find((x) => x.id === (m ? m.path : selection[0]))
  if (p) return <PathFields p={p} model={model} />
  return <ModelFields model={model} />
}

function ModelFields({ model }: { model: Model }) {
  const { t } = useT()
  const issues = useIssues()
  const { estimate, failure } = useResults()
  return (
    <div className="fields">
      <h3>{model.name}</h3>
      <dl className="facts">
        <dt>{t('Constructos', 'Constructs')}</dt><dd>{model.constructs.length}</dd>
        <dt>{t('Caminhos', 'Paths')}</dt><dd>{model.paths.length}</dd>
        {estimate ? <><dt>{t('Casos válidos', 'Valid cases')}</dt><dd>{estimate.n}</dd><dt>{t('Iterações', 'Iterations')}</dt><dd>{estimate.iterations}</dd></> : null}
      </dl>
      {failure ? <p className="notice error">{t('O modelo não tem solução com estes dados. Procure indicadores repetidos ou redundantes.', 'The model has no solution with these data. Look for repeated or redundant indicators.')}</p> : null}
      {issues.length ? (
        <><h4>{t('Verificações', 'Checks')}</h4><IssueList issues={issues} /></>
      ) : (
        <p className="notice ok">{t('Modelo pronto para calcular. Os números no desenho se atualizam sozinhos.', 'Model ready. The numbers on the canvas update by themselves.')}</p>
      )}
      <p className="hint">{t('Selecione um elemento para editar.', 'Select an element to edit it.')}</p>
    </div>
  )
}

function ConstructFields({ c }: { c: Construct }) {
  const { t, lang } = useT()
  const { updateConstruct, removeItem } = useProject()
  const focusName = useUi((s) => s.focusName)
  const { estimate, input } = useResults()
  const field = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(c.name)
  const [seen, setSeen] = useState(c.name)
  if (seen !== c.name) {
    setSeen(c.name)
    setName(c.name)
  }
  useEffect(() => {
    if (focusName && Date.now() - focusName < 1000) {
      field.current?.focus()
      field.current?.select()
    }
  }, [focusName])
  const save = () => (name.trim() && name.trim() !== c.name ? updateConstruct(c.id, { name: name.trim() }) : setName(c.name))
  const model = useModel()!
  const owner = dimensionOwners(model).get(c.id)
  // As dimensões de um constructo de ordem superior são estimadas no primeiro estágio.
  const own = owner ? estimate?.lower : estimate
  const k = (item: string) => (input && own ? own.indicators.indexOf(input.itemId[item]) : -1)
  const at = input && own ? own.ids.indexOf(input.constructId[c.id]) : -1
  const sides: [Side, string][] = [['left', t('Esquerda', 'Left')], ['right', t('Direita', 'Right')], ['top', t('Em cima', 'Above')], ['bottom', t('Embaixo', 'Below')]]
  return (
    <div className="fields">
      <label className="field">{t('Nome', 'Name')}
        <input ref={field} value={name} onChange={(e) => setName(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
      </label>
      <fieldset className="field">
        <legend>{t('Mensuração', 'Measurement')}</legend>
        <div className="segmented">
          <label><input type="radio" name="mode" checked={c.mode === 'A'} onChange={() => updateConstruct(c.id, { mode: 'A' })} />{t('Reflexivo', 'Reflective')}</label>
          <label><input type="radio" name="mode" checked={c.mode === 'B'} onChange={() => updateConstruct(c.id, { mode: 'B' })} />{t('Formativo', 'Formative')}</label>
        </div>
        <p className="hint">
          {c.dimensions
            ? c.mode === 'A'
              ? t('As dimensões são manifestações do constructo (Modo A). Avalie as cargas.', 'The dimensions are manifestations of the construct (Mode A). Assess the loadings.')
              : t('As dimensões formam o constructo (Modo B). Avalie os pesos e o VIF.', 'The dimensions form the construct (Mode B). Assess weights and VIF.')
            : c.mode === 'A'
            ? t('Os indicadores são manifestações do constructo (Modo A). Avalie as cargas.', 'Indicators are manifestations of the construct (Mode A). Assess the loadings.')
            : t('Os indicadores formam o constructo (Modo B). Avalie os pesos e o VIF.', 'Indicators form the construct (Mode B). Assess weights and VIF.')}
        </p>
      </fieldset>
      {owner ? <p className="hint">{t(`Dimensão de ${owner.name}. Os caminhos do modelo saem de ${owner.name} ou chegam a ele.`, `Dimension of ${owner.name}. The paths of the model start from or reach ${owner.name}.`)}</p> : c.dimensions ? <MeasuredBy c={c} model={model} /> : null}
      {c.dimensions ? null : <>
      <label className="field">{t('Posição dos indicadores', 'Indicator position')}
        <select value={c.side} onChange={(e) => updateConstruct(c.id, { side: e.target.value as Side })}>
          {sides.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <table className="mini">
        <thead><tr><th>{t('Indicador', 'Indicator')}</th><th>{t('Carga', 'Loading')}</th><th>{t('Peso', 'Weight')}</th><th /></tr></thead>
        <tbody>
          {c.items.map((i) => (
            <tr key={i}>
              <th scope="row">{i}</th>
              <td>{k(i) >= 0 ? formatNumber(own!.loadings[k(i)], lang) : '–'}</td>
              <td>{k(i) >= 0 ? formatNumber(own!.weights[k(i)], lang) : '–'}</td>
              <td><button className="tool icon small" aria-label={t(`Retirar ${i}`, `Remove ${i}`)} onClick={() => removeItem(c.id, i)}><X /></button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {!c.items.length ? <p className="notice warning">{t('Arraste indicadores da lista para este constructo.', 'Drag indicators from the list onto this construct.')}</p> : null}
      </>}
      {owner || c.dimensions ? null : <MeasuredBy c={c} model={model} />}
      {at >= 0 && own ? (
        <dl className="facts">
          {!owner && own.r2[at] !== null ? <><dt>R²</dt><dd>{formatNumber(own.r2[at], lang)}</dd></> : null}
          {own.ave[at] !== null ? <><dt>AVE</dt><dd>{formatNumber(own.ave[at], lang)}</dd><dt>ρC</dt><dd>{formatNumber(own.rhoC[at], lang)}</dd></> : null}
        </dl>
      ) : null}
      <button className="button danger" onClick={removeSelection}><Trash2 />{t('Excluir constructo', 'Delete construct')}</button>
    </div>
  )
}

/** Indicadores ou outros constructos: a escolha que cria um constructo de ordem superior. */
function MeasuredBy({ c, model }: { c: Construct; model: Model }) {
  const { t, lang } = useT()
  const setDimensions = useProject((s) => s.setDimensions)
  const toast = useUi((s) => s.toast)
  const { estimate, input } = useResults()
  const owner = dimensionOwners(model)
  const name = (id: string) => model.constructs.find((x) => x.id === id)?.name ?? '?'
  const free = model.constructs.filter((x) => x.id !== c.id && !x.dimensions && !owner.has(x.id))
  const own = c.dimensions ?? []
  if (!c.dimensions && !free.length) return null
  const add = (id: string) => {
    const moved = model.paths.some((p) => p.source === id || p.target === id)
    const lost = setDimensions(c.id, [...own, id])
    const text = [
      ...(lost.items.length ? [t(`${lost.items.join(', ')} saíram de ${c.name}: ele agora é medido pelas dimensões.`, `${lost.items.join(', ')} left ${c.name}: it is now measured by its dimensions.`)] : []),
      ...(lost.paths.length ? [t(`Retirado, porque não cabe no novo desenho: ${lost.paths.join(', ')}.`, `Removed, because it does not fit the new drawing: ${lost.paths.join(', ')}.`)] : []),
      ...(moved && !lost.paths.length ? [t(`Os caminhos de ${name(id)} passaram para ${c.name}.`, `The paths of ${name(id)} moved to ${c.name}.`)] : []),
    ]
    if (text.length) toast(`${text.join(' ')} ${t('Ctrl+Z desfaz.', 'Ctrl+Z undoes it.')}`)
  }
  const k = (id: string) => (input && estimate ? estimate.indicators.indexOf(input.constructId[id]) : -1)
  const choice = (
      <fieldset className="field">
        <legend>{t('Medido por', 'Measured by')}</legend>
        <div className="segmented">
          <label><input type="radio" name="measured-by" checked={!c.dimensions} onChange={() => setDimensions(c.id, null)} />{t('Indicadores', 'Indicators')}</label>
          <label><input type="radio" name="measured-by" checked={!!c.dimensions} onChange={() => setDimensions(c.id, [])} />{t('Outros constructos', 'Other constructs')}</label>
        </div>
        {c.dimensions ? <p className="hint">{t('Constructo de ordem superior: um conceito amplo, visto por meio de partes. As partes são as dimensões.', 'Higher-order construct: a broad concept seen through its parts. The parts are the dimensions.')}</p> : null}
      </fieldset>
  )
  // Poucos modelos usam: fica recolhido até ser escolhido.
  if (!c.dimensions) return <details className="more"><summary>{t('Mais opções', 'More options')}</summary>{choice}</details>
  return (
    <>
      {choice}
      {own.length ? (
        <table className="mini">
          <thead><tr><th>{t('Dimensão', 'Dimension')}</th><th>{t('Carga', 'Loading')}</th><th>{t('Peso', 'Weight')}</th><th /></tr></thead>
          <tbody>
            {own.map((d) => (
              <tr key={d}>
                <th scope="row">{name(d)}</th>
                <td>{k(d) >= 0 ? formatNumber(estimate!.loadings[k(d)], lang) : '–'}</td>
                <td>{k(d) >= 0 ? formatNumber(estimate!.weights[k(d)], lang) : '–'}</td>
                <td><button className="tool icon small" aria-label={t(`Retirar a dimensão ${name(d)}`, `Remove dimension ${name(d)}`)} onClick={() => setDimensions(c.id, own.filter((x) => x !== d))}><X /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {c.dimensions && own.length < 2 ? <p className="notice warning">{t('Escolha pelo menos duas dimensões.', 'Choose at least two dimensions.')}</p> : null}
      {c.dimensions && free.length ? (
        <label className="field">{t('Adicionar dimensão', 'Add dimension')}
          <select value="" onChange={(e) => add(e.target.value)}>
            <option value="" disabled>{t('Escolha um constructo', 'Choose a construct')}</option>
            {free.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
      ) : null}
    </>
  )
}

function PathFields({ p, model }: { p: Path; model: Model }) {
  const { t, lang } = useT()
  const { moderate, remove } = useProject()
  const feedback = useConnectFeedback()
  const { estimate, input, bootstrap } = useResults()
  const name = (id: string) => model.constructs.find((c) => c.id === id)?.name ?? '?'
  const pair = input?.pathPair[p.id]
  const [i, j] = pair && estimate ? [estimate.ids.indexOf(pair[0]), estimate.ids.indexOf(pair[1])] : [-1, -1]
  const s = pair ? bootstrap?.paths.find((r) => r.from === pair[0] && r.to === pair[1])?.stat : undefined
  const mods = model.moderations.filter((m) => m.path === p.id)
  const owner = dimensionOwners(model)
  const free = model.constructs.filter((c) => !owner.has(c.id) && c.id !== p.source && c.id !== p.target && !mods.some((m) => m.moderator === c.id))
  return (
    <div className="fields">
      <h3>{name(p.source)} → {name(p.target)}</h3>
      {i >= 0 && estimate ? (
        <dl className="facts">
          <dt>{t('Coeficiente', 'Coefficient')}</dt><dd>{formatNumber(estimate.paths[i][j], lang)}{stars(s?.p)}</dd>
          <dt>f²</dt><dd>{formatNumber(estimate.f2[i][j], lang)}</dd>
          {s ? <><dt>t</dt><dd>{formatNumber(s.t, lang, 2)}</dd><dt>p</dt><dd>{formatP(s.p, lang)}</dd></> : null}
        </dl>
      ) : null}
      <h4>{t('Moderadores', 'Moderators')}</h4>
      {mods.length ? (
        <ul className="plain">
          {mods.map((m) => (
            <li key={m.id}>{name(m.moderator)}<button className="tool icon small" aria-label={t('Retirar moderador', 'Remove moderator')} onClick={() => remove([m.id])}><X /></button></li>
          ))}
        </ul>
      ) : <p className="hint">{t('Um moderador altera a força deste caminho. Também dá para arrastar com Conectar, do moderador até a seta.', 'A moderator changes the strength of this path. You can also drag with Connect, from the moderator to the arrow.')}</p>}
      {free.length ? (
        <label className="field">{t('Adicionar moderador', 'Add moderator')}
          <select value="" onChange={(e) => feedback(moderate(p.id, e.target.value))}>
            <option value="" disabled>{t('Escolha um constructo', 'Choose a construct')}</option>
            {free.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
      ) : null}
      <button className="button danger" onClick={removeSelection}><Trash2 />{t('Excluir', 'Delete')}</button>
    </div>
  )
}

/** Tabela sincronizada com o desenho: cada linha é uma seta. */
function Hypotheses() {
  const { t, lang } = useT()
  const model = useModel()!
  const { connect, moderate, remove } = useProject()
  const { set, selection } = useUi()
  const { estimate, input, bootstrap } = useResults()
  const feedback = useConnectFeedback()
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const name = (id: string) => model.constructs.find((c) => c.id === id)?.name ?? '?'
  const find = (s: string) => model.constructs.find((c) => c.name.trim().toLowerCase() === s.trim().toLowerCase())

  /** Aceita `A -> B`, `A → B` e `M * A -> B` (M modera A → B). */
  const add = () => {
    const reject = (reason: 'name' | 'format', message: string) => {
      record({ kind: 'rejected', label: t('Escreva uma hipótese', 'Type a hypothesis'), value: text, reason, place: t('Modelo', 'Model') })
      setError(message)
    }
    const m = /^\s*(?:h\d+\s*[:.]\s*)?(.+?)\s*(?:->|→|=>)\s*(.+?)\s*$/i.exec(text)
    if (!m) return reject('format', t('Escreva no formato ORIGEM -> DESTINO.', 'Use the format SOURCE -> TARGET.'))
    const parts = m[1].split(/\s*[*×]\s*/)
    const target = find(m[2])
    const missing = [...parts, m[2]].find((s) => !find(s))
    if (missing || !target) return reject('name', t(`Não há constructo chamado ${missing}.`, `There is no construct named ${missing}.`))
    if (parts.length === 2) {
      const [mod, iv] = parts.map((s) => find(s)!)
      if (!model.paths.some((p) => p.source === iv.id && p.target === target.id)) connect(iv.id, target.id)
      const path = useProject.getState().project!.models.find((x) => x.id === model.id)!.paths.find((p) => p.source === iv.id && p.target === target.id)
      if (path) feedback(moderate(path.id, mod.id))
    } else feedback(connect(find(parts[0])!.id, target.id))
    setText('')
    setError('')
  }
  const verdict = (pair: [string, string] | undefined) => {
    if (!pair || !estimate) return { coef: '', state: null }
    const [i, j] = [estimate.ids.indexOf(pair[0]), estimate.ids.indexOf(pair[1])]
    const s = bootstrap?.paths.find((r) => r.from === pair[0] && r.to === pair[1])?.stat
    return {
      coef: formatNumber(estimate.paths[i][j], lang) + stars(s?.p),
      state: s && s.p !== null ? (s.p < bootstrap!.alpha ? t('suportada', 'supported') : t('não suportada', 'not supported')) : null,
    }
  }
  const rows = [
    ...model.paths.map((p) => ({ id: p.id, from: name(p.source), to: name(p.target), v: verdict(input?.pathPair[p.id]) })),
    ...model.moderations.flatMap((m) => {
      const p = model.paths.find((q) => q.id === m.path)
      return p ? [{ id: m.id, from: `${name(m.moderator)} × ${name(p.source)}`, to: name(p.target), v: verdict(input?.moderationPair[m.id]) }] : []
    }),
  ]
  const key = (e: KeyboardEvent) => { if (e.key === 'Enter') add() }
  return (
    <div className="fields">
      <div className="field">
        <label htmlFor="hypothesis">{t('Escreva uma hipótese', 'Type a hypothesis')}</label>
        <div className="joined">
          <input id="hypothesis" data-private value={text} onChange={(e) => { setText(e.target.value); setError('') }} onKeyDown={key} placeholder="COMP -> CUSA" list="construct-names" />
          <button className="button" onClick={add} aria-label={t('Adicionar hipótese', 'Add hypothesis')}><Plus /></button>
        </div>
        {error ? <p className="field-error" role="alert">{error}</p> : <p className="hint">{t('Para moderação: MODERADOR * ORIGEM -> DESTINO', 'For moderation: MODERATOR * SOURCE -> TARGET')}</p>}
      </div>
      {rows.length ? (
        <ol className="hypotheses">
          {rows.map((r, i) => (
            <li key={r.id} className={selection.includes(r.id) ? 'is-active' : ''}>
              <button className="hypothesis" onClick={() => set({ selection: [r.id] })}>
                <b>H{i + 1}</b><span>{r.from} → {r.to}</span><code>{r.v.coef}</code>
                {r.v.state ? <small>{r.v.state}</small> : null}
              </button>
              <button className="tool icon small" aria-label={t(`Excluir H${i + 1}`, `Delete H${i + 1}`)} onClick={() => remove([r.id])}><X /></button>
            </li>
          ))}
        </ol>
      ) : <p className="hint">{t('Cada seta do desenho aparece aqui como uma hipótese.', 'Each arrow in the drawing appears here as a hypothesis.')}</p>}
      {rows.length && !bootstrap ? <p className="hint">{t('Rode o bootstrapping para saber quais hipóteses são suportadas.', 'Run bootstrapping to see which hypotheses are supported.')}</p> : null}
    </div>
  )
}
