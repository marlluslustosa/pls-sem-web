import { useMemo, useState } from 'react'
import { constructScores } from '../core/estimate.ts'
import { freeName, prepareData, type Recipe } from '../data/prepare.ts'
import { parseNumber } from '../data/import.ts'
import { useT, type T } from '../i18n.ts'
import { useModel, useProject } from '../state/project.ts'
import { currentResults } from '../state/analysis.ts'
import { useUi } from '../state/ui.ts'
import { levelsOf } from '../stats/columns.ts'
import { Modal } from '../ui/Modal.tsx'
import { Checks } from './DataAnalysis.tsx'

type Task = 'reverse' | 'combine' | 'values' | 'fill' | 'cases' | 'labels' | 'scores'
const tasks = (t: T): { id: Task; question: string; lead: string; name: string }[] => [
  { id: 'reverse', question: t('Uma pergunta foi escrita ao contrário?', 'Is a question worded in reverse?'), lead: t('Em “não gosto do serviço”, concordar é ruim. Inverta a escala para ela apontar para o mesmo lado das outras.', 'In “I do not like the service”, agreeing is bad. Reverse the scale so that it points the same way as the others.'), name: t('Inverter a escala', 'Reverse the scale') },
  { id: 'fill', question: t('Há respostas em branco?', 'Are there blank answers?'), lead: t('Preenche cada uma com o valor previsto pelas outras respostas da mesma pessoa.', 'Fills each one with the value predicted from the other answers of the same person.'), name: t('Preencher respostas em branco', 'Fill blank answers') },
  { id: 'cases', question: t('Quer usar só parte das pessoas?', 'Do you want to use only some of the people?'), lead: t('Deixa casos de fora do cálculo, sem apagar. Eles podem voltar quando quiser.', 'Leaves cases out of the calculation, without deleting. They can come back whenever you want.'), name: t('Escolher os casos', 'Choose the cases') },
  { id: 'values', question: t('Quer juntar respostas ou criar faixas?', 'Do you want to merge answers or create ranges?'), lead: t('Junta categorias, troca códigos por nomes ou divide a idade e a renda em faixas.', 'Merges categories, changes codes to names or splits age and income into ranges.'), name: t('Trocar valores', 'Change values') },
  { id: 'combine', question: t('Quer um número só para várias perguntas?', 'Do you want one number for several questions?'), lead: t('Cria uma coluna com a média ou a soma de outras.', 'Creates a column with the mean or the sum of others.'), name: t('Média ou soma de colunas', 'Mean or sum of columns') },
  { id: 'labels', question: t('Os nomes das colunas dizem pouco?', 'Do the column names say little?'), lead: t('Escreva o texto da pergunta de cada coluna. Ele aparece ao lado do nome.', 'Write the question text of each column. It appears next to the name.'), name: t('Escrever as perguntas', 'Write the questions') },
  { id: 'scores', question: t('Quer usar o resultado do modelo em outra análise?', 'Do you want to use the model result in another analysis?'), lead: t('Guarda a nota de cada pessoa em cada constructo como colunas novas.', 'Stores the score of each person on each construct as new columns.'), name: t('Guardar os escores', 'Store the scores') },
]

/** Escore de cada caso, com vazio em quem ficou fora do cálculo. */
function scoreColumns(suffix: string): { name: string; values: (number | null)[] }[] | null {
  const { input } = currentResults()
  if (!input) return null
  const { ids, scores } = constructScores(input.spec, input.data)
  const weight = input.spec.weighted ? input.data[input.spec.indicators.length] : null
  const used = input.spec.constructs.flatMap((c) => c.items).map((i) => input.data[input.spec.indicators.indexOf(i)])
  const enough = input.spec.missing === 'mean' && input.spec.correlations !== 'polychoric'
  const rows = input.data[0].flatMap((_, r) => ((!weight || (weight[r] ?? 0) > 0) && (enough || used.every((c) => c[r] !== null)) ? [r] : []))
  if (rows.length !== scores[0].length) return null
  return ids.map((id, k) => {
    const values = Array<number | null>(input.data[0].length).fill(null)
    rows.forEach((r, i) => { values[r] = scores[k][i] })
    return { name: `${input.label[id]} ${suffix}`, values }
  })
}

const numbers = (s: string): number[] => s.split(/[;\s]+/).filter(Boolean).map(parseNumber).filter((v) => v !== null)
/** “3, 8, 12-15”: linhas soltas e intervalos. */
const cases = (s: string): number[] => [...new Set(s.split(/[;,\s]+/).flatMap((x) => {
  const [a, b] = x.split(/[-–]/).map(Number)
  return !a ? [] : b ? Array.from({ length: Math.max(0, Math.min(b - a + 1, 100000)) }, (_, i) => a + i) : [a]
}))]

export function Prepare({ task }: { task?: Task }) {
  const { t } = useT()
  const set = useUi((s) => s.set)
  const has = !!currentResults().input
  if (!task)
    return (
      <Modal wide title={t('Preparar os dados', 'Prepare the data')} lead={t('O arquivo original não muda, e Ctrl+Z desfaz.', 'The original file does not change, and Ctrl+Z undoes.')}>
        <ul className="cards">
          {tasks(t).filter((x) => x.id !== 'scores' || has).map((x) => (
            <li key={x.id}><button onClick={() => set({ dialog: { id: 'prepare', task: x.id } })}><b>{x.question}</b><span>{x.lead}</span><span className="card-action">{x.name}</span></button></li>
          ))}
        </ul>
      </Modal>
    )
  return <Form key={task} task={task} />
}

function Form({ task }: { task: Task }) {
  const { t } = useT()
  const set = useUi((s) => s.set)
  const toast = useUi((s) => s.toast)
  const d = useProject((s) => s.project!.dataset!)
  const items = useModel()?.constructs.flatMap((c) => c.items) ?? []
  const about = tasks(t).find((x) => x.id === task)!
  const info = useMemo(() => d.columns.map((c) => ({ c, levels: levelsOf(d, c) })), [d])
  const numeric = info.filter((x) => x.c.kind === 'number' && x.levels.length > 1)
  const blank = useMemo(() => new Set(d.columns.filter((c) => c.kind === 'number' && c.values.some((v) => v === null || d.missingCodes.includes(v as number))).map((c) => c.name)), [d])

  const [chosen, setChosen] = useState<string[]>(() => (task === 'fill' ? items.filter((i) => d.columns.some((c) => c.name === i)) : []))
  const [column, setColumn] = useState('')
  const [scale, setScale] = useState<[string, string] | null>(null)
  const [how, setHow] = useState<'mean' | 'sum'>('mean')
  const [fill, setFill] = useState<'em' | 'mean'>('em')
  const [by, setBy] = useState<'column' | 'row'>('column')
  const [name, setName] = useState('')
  const [map, setMap] = useState<Record<string, string>>({})
  const [text, setText] = useState('')
  const [keep, setKeep] = useState<string[]>([])
  const [range, setRange] = useState<[string, string]>(['', ''])
  const [labels, setLabels] = useState<Record<string, string>>(() => Object.fromEntries(d.columns.map((c) => [c.name, c.label ?? ''])))
  const [busy, setBusy] = useState(false)

  const levels = info.find((x) => x.c.name === column)?.levels ?? []
  const few = levels.length <= 12 || info.find((x) => x.c.name === column)?.c.kind === 'text'
  // A escala é a da pergunta, e não a do que as pessoas marcaram: 1 a 5 mesmo que ninguém tenha marcado 1.
  const ends = useMemo((): [string, string] => {
    const v = info.filter((x) => chosen.includes(x.c.name)).flatMap((x) => x.levels.map(Number))
    return v.length ? [String(Math.min(...v)), String(Math.max(...v))] : ['', '']
  }, [chosen, info])
  const [low, high] = (scale ?? ends).map((v) => parseNumber(v))

  const recipe = (): Recipe | null => {
    switch (task) {
      case 'reverse': return chosen.length && low !== null && high !== null && low < high && Number(ends[0]) >= low && Number(ends[1]) <= high ? { kind: 'reverse', columns: chosen, min: low, max: high } : null
      case 'combine': return chosen.length > 1 ? { kind: 'combine', columns: chosen, how, name: name.trim() || (how === 'mean' ? t('Média', 'Mean') : t('Soma', 'Sum')) } : null
      case 'fill': return chosen.length > (fill === 'em' ? 1 : 0) ? { kind: 'fill', columns: chosen, how: fill } : null
      case 'values':
        if (!column) return null
        if (few) return levels.some((l) => (map[l] ?? l).trim() !== l) ? { kind: 'recode', column, name: name.trim() || `${column}_rec`, map: levels.map((l) => [l, map[l] ?? l]) } : null
        return numbers(text).length ? { kind: 'cut', column, name: name.trim() || `${column}_${t('faixa', 'range')}`, limits: numbers(text) } : null
      case 'cases': {
        if (by === 'row') return cases(text).length ? { kind: 'drop', cases: cases(text) } : null
        if (!column) return null
        if (few) return keep.length && keep.length < levels.length ? { kind: 'keep', column, values: keep } : null
        const [a, b] = range.map(parseNumber)
        return a === null && b === null ? null : { kind: 'keep', column, range: [a, b] }
      }
      case 'labels': return { kind: 'labels', labels }
      case 'scores': { const columns = scoreColumns(t('(escore)', '(score)')); return columns ? { kind: 'scores', columns } : null }
    }
  }
  const ready = task === 'scores' || task === 'labels' || !!recipe()
  const preview = useMemo(() => {
    if (task !== 'cases') return null
    const r = recipe()
    const out = r ? prepareData(d, r) : null
    return out && typeof out === 'object' ? out.dataset.rows : null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, task, by, column, keep, range, text])

  const save = (r: Recipe) => {
    const out = prepareData(d, r)
    if (typeof out === 'string') {
      setBusy(false)
      return toast(
        out === 'none' ? t('Nada a mudar com essa escolha.', 'Nothing to change with this choice.')
        : out === 'all' ? t('Sobrariam menos de três casos. Reveja a escolha.', 'Fewer than three cases would remain. Review the choice.')
        : out === 'empty' ? t('Uma das colunas não tem nenhuma resposta. Tire-a da lista.', 'One of the columns has no answers. Remove it from the list.')
        : t('Duas colunas repetem a mesma informação, e a previsão não sai. Tire uma delas ou escolha a média em Mais opções.', 'Two columns repeat the same information, and the prediction cannot be made. Remove one of them or choose the mean in More options.'), 'error')
    }
    useProject.getState().setDataset(out.dataset)
    set({ dialog: null, view: 'data', ...(task === 'labels' ? { dataTab: 'stats' as const } : {}) })
    toast(
      out.made.length ? t(`${out.made.length === 1 ? 'Coluna criada' : 'Colunas criadas'}: ${out.made.join(', ')}.`, `${out.made.length === 1 ? 'Column created' : 'Columns created'}: ${out.made.join(', ')}.`)
      : r.kind === 'fill' ? t(`${out.count} respostas preenchidas. O modelo usa os novos valores.`, `${out.count} answers filled. The model uses the new values.`)
      : r.kind === 'labels' ? t('Perguntas guardadas.', 'Questions saved.')
      : t(`${out.count} casos ficaram de fora. O modelo usa ${out.dataset.rows}.`, `${out.count} cases were left out. The model uses ${out.dataset.rows}.`), 'ok')
  }
  const apply = () => {
    const r = recipe()
    if (!r) return toast(t('Calcule o modelo primeiro.', 'Calculate the model first.'), 'error')
    // O preenchimento pode levar alguns segundos: a tela avisa antes.
    if (r.kind !== 'fill') return save(r)
    setBusy(true)
    setTimeout(() => save(r), 30)
  }
  const checks = (label: string, columns: string[], hint = '') => <Checks role={{ key: 'c', label, hint, kind: 'any', min: 1, max: task === 'fill' ? 60 : 200 }} columns={columns} chosen={chosen} onChange={(v) => { setChosen(v); setScale(null) }} />
  const pickColumn = (list: string[]) => (
    <label className="field">{t('Coluna', 'Column')}
      <select value={column} onChange={(e) => { setColumn(e.target.value); setMap({}); setKeep([]); setText('') }}>
        <option value="">{t('Escolha a coluna', 'Choose the column')}</option>
        {list.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
    </label>
  )
  const nameField = (base: string) => (
    <label className="field">{t('Nome da nova coluna', 'Name of the new column')}
      <input value={name} placeholder={freeName(d, base)} onChange={(e) => setName(e.target.value)} />
    </label>
  )
  const usable = info.filter((x) => x.levels.length > 1 && (x.c.kind === 'number' || x.levels.length <= 60)).map((x) => x.c.name)
  return (
    <Modal
      title={about.name} lead={about.lead} wide={task === 'labels'}
      footer={
        <>
          <button className="button" onClick={() => set({ dialog: { id: 'prepare' } })}>{t('Voltar', 'Back')}</button>
          <button className="button primary" disabled={!ready || busy} onClick={apply}>{busy ? t('Preenchendo…', 'Filling…') : task === 'labels' ? t('Guardar', 'Save') : t('Aplicar', 'Apply')}</button>
        </>
      }
    >
      <div className="fields">
        {task === 'reverse' ? (
          <>
            {checks(t('Perguntas a inverter', 'Questions to reverse'), numeric.map((x) => x.c.name))}
            {chosen.length ? (
              <fieldset className="field"><legend>{t('A escala da pergunta vai de', 'The question scale goes from')}</legend>
                <span className="pair">
                  <input inputMode="decimal" aria-label={t('Menor valor da escala', 'Lowest scale value')} value={(scale ?? ends)[0]} onChange={(e) => setScale([e.target.value, (scale ?? ends)[1]])} />
                  {t('a', 'to')}
                  <input inputMode="decimal" aria-label={t('Maior valor da escala', 'Highest scale value')} value={(scale ?? ends)[1]} onChange={(e) => setScale([(scale ?? ends)[0], e.target.value])} />
                </span>
                <span className="hint">{t('Confira: se a escala vai de 1 a 7 e ninguém marcou 1, escreva 1 mesmo assim. As colunas originais ficam como estão.', 'Check: if the scale goes from 1 to 7 and nobody chose 1, write 1 anyway. The original columns stay as they are.')}</span>
              </fieldset>
            ) : null}
          </>
        ) : null}
        {task === 'combine' ? (
          <>
            {checks(t('Colunas', 'Columns'), numeric.map((x) => x.c.name))}
            <label className="field">{t('Juntar por', 'Combine by')}
              <select value={how} onChange={(e) => setHow(e.target.value as typeof how)}><option value="mean">{t('Média', 'Mean')}</option><option value="sum">{t('Soma', 'Sum')}</option></select>
              <span className="hint">{how === 'mean' ? t('Quem deixou mais da metade em branco fica sem valor.', 'Whoever left more than half blank gets no value.') : t('Quem deixou alguma resposta em branco fica sem valor.', 'Whoever left any answer blank gets no value.')}</span>
            </label>
            {nameField(how === 'mean' ? t('Média', 'Mean') : t('Soma', 'Sum'))}
            <p className="notice">{t('Para o PLS-SEM, não precisa: o constructo já junta as perguntas, com o peso de cada uma.', 'Not needed for PLS-SEM: the construct already combines the questions, with the weight of each one.')}</p>
          </>
        ) : null}
        {task === 'fill' ? blank.size ? (
          <>
            {checks(t('Colunas', 'Columns'), numeric.map((x) => x.c.name), t(`As perguntas do modelo já vêm marcadas. Quanto mais perguntas parecidas, melhor a previsão. Com respostas em branco: ${[...blank].slice(0, 12).join(', ')}${blank.size > 12 ? '…' : ''}.`, `The questions of the model are already checked. The more similar questions, the better the prediction. With blank answers: ${[...blank].slice(0, 12).join(', ')}${blank.size > 12 ? '…' : ''}.`))}
            <p className="notice">{t('Conte no trabalho quantas respostas foram preenchidas e como. O valor previsto pode ter casas decimais e passar um pouco da escala.', 'Tell in the paper how many answers were filled and how. The predicted value may have decimal places and go slightly beyond the scale.')}</p>
            <details className="more"><summary>{t('Mais opções', 'More options')}</summary>
              <label className="field">{t('Preencher com', 'Fill with')}
                <select value={fill} onChange={(e) => setFill(e.target.value as typeof fill)}><option value="em">{t('Valor previsto pelas outras respostas (recomendado)', 'Value predicted from the other answers (recommended)')}</option><option value="mean">{t('Média da coluna', 'Column mean')}</option></select>
              </label>
            </details>
          </>
        ) : <p className="notice">{t('Não há respostas em branco nas colunas numéricas.', 'There are no blank answers in the numeric columns.')}</p> : null}
        {task === 'values' ? (
          <>
            {pickColumn(usable)}
            {column && few ? (
              <>
                <table className="recode"><thead><tr><th>{t('Valor atual', 'Current value')}</th><th>{t('Passa a ser', 'Becomes')}</th></tr></thead>
                  <tbody>{levels.map((l) => <tr key={l}><th scope="row">{l}</th><td><input aria-label={t(`Novo valor de ${l}`, `New value of ${l}`)} value={map[l] ?? l} onChange={(e) => setMap({ ...map, [l]: e.target.value })} /></td></tr>)}</tbody>
                </table>
                <span className="hint">{t('Repita o mesmo texto para juntar valores. Vazio vira resposta em branco.', 'Repeat the same text to merge values. Empty becomes a blank answer.')}</span>
              </>
            ) : null}
            {column && !few ? (
              <label className="field">{t('Limites das faixas', 'Range limits')}
                <input value={text} placeholder="30 45 60" onChange={(e) => setText(e.target.value)} />
                <span className="hint">{t(`Os valores vão de ${levels[0]} a ${levels.at(-1)}. Com 30 45, saem três faixas: até 30, de 30 a 45 e acima de 45.`, `The values go from ${levels[0]} to ${levels.at(-1)}. With 30 45, there are three ranges: up to 30, from 30 to 45 and above 45.`)}</span>
              </label>
            ) : null}
            {column ? nameField(few ? `${column}_rec` : `${column}_${t('faixa', 'range')}`) : null}
          </>
        ) : null}
        {task === 'cases' ? (
          <>
            <label className="field">{t('Escolher por', 'Choose by')}
              <select value={by} onChange={(e) => { setBy(e.target.value as typeof by); setText('') }}><option value="column">{t('Resposta em uma coluna', 'Answer in a column')}</option><option value="row">{t('Número da linha', 'Row number')}</option></select>
            </label>
            {by === 'column' ? pickColumn(usable) : (
              <label className="field">{t('Linhas a deixar de fora', 'Rows to leave out')}
                <input value={text} placeholder="3, 18, 40-45" onChange={(e) => setText(e.target.value)} />
                <span className="hint">{t('Os números são os da aba Casos.', 'The numbers are those of the Cases tab.')}</span>
              </label>
            )}
            {by === 'column' && column && few ? <Checks role={{ key: 'k', label: t('Manter quem respondeu', 'Keep who answered'), hint: '', kind: 'any', min: 1, max: 99 }} columns={levels} chosen={keep} onChange={setKeep} /> : null}
            {by === 'column' && column && !few ? (
              <fieldset className="field"><legend>{t('Manter os valores de', 'Keep the values from')}</legend>
                <span className="pair">
                  <input inputMode="decimal" aria-label={t('Menor valor', 'Lowest value')} placeholder={levels[0]} value={range[0]} onChange={(e) => setRange([e.target.value, range[1]])} />
                  {t('a', 'to')}
                  <input inputMode="decimal" aria-label={t('Maior valor', 'Highest value')} placeholder={levels.at(-1)} value={range[1]} onChange={(e) => setRange([range[0], e.target.value])} />
                </span>
              </fieldset>
            ) : null}
            {preview === null ? null : <p className="notice" aria-live="polite">{t(`Ficam ${preview} dos ${d.rows} casos.`, `${preview} of the ${d.rows} cases remain.`)}</p>}
          </>
        ) : null}
        {task === 'labels' ? (
          <table className="recode"><thead><tr><th>{t('Coluna', 'Column')}</th><th>{t('Texto da pergunta', 'Question text')}</th></tr></thead>
            <tbody>{d.columns.map((c) => <tr key={c.name}><th scope="row">{c.name}</th><td><input aria-label={t(`Pergunta de ${c.name}`, `Question of ${c.name}`)} value={labels[c.name]} onChange={(e) => setLabels({ ...labels, [c.name]: e.target.value })} /></td></tr>)}</tbody>
          </table>
        ) : null}
        {task === 'scores' ? <p className="notice">{t('O escore é padronizado: zero é a média da amostra, e 1 é um desvio-padrão acima. As colunas não se atualizam se o modelo mudar.', 'The score is standardized: zero is the sample mean, and 1 is one standard deviation above. The columns do not update if the model changes.')}</p> : null}
      </div>
    </Modal>
  )
}
