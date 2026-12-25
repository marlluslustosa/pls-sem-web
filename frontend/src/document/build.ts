import { definitionOf } from '../analyses/index.ts'
import { describeEntry, engineFull, engineName, fileName, howText, jobName, listCodes, modeName, quote, settingName, intervalName, estimationName, settingValue, shown } from '../audit/phrases.ts'
import type { Cover, Entry, ModelState } from '../audit/log.ts'
import type { Snapshot } from '../audit/record.ts'
import { activeModel, toSteps, type Step } from '../audit/steps.ts'
import { openState } from '../audit/diff.ts'
import type { Prediction } from '../contract/engine.ts'
import { diagramLabels } from '../editor/labels.ts'
import { formatNumber, translator, type Lang } from '../i18n.ts'
import { toEngine } from '../model/toEngine.ts'
import type { Model } from '../model/types.ts'
import { validate } from '../model/validate.ts'
import { buildReport, significant } from '../report/build.ts'
import { figureSvg, slopeSvg } from '../report/figure.tsx'
import { scatterSvg } from '../report/ScatterChart.tsx'
import { graphSvg } from '../report/GraphChart.tsx'
import { barSvg } from '../report/BarChart.tsx'
import { rScript } from '../report/rcode.ts'
import { parenthesis, references, sortRefs, type RefKey } from '../report/references.ts'
import { cellText, isTextColumn } from '../report/render.ts'
import type { Criterion, Section, Table } from '../report/types.ts'
import type { Results } from '../state/analysis.ts'
import type { BootstrapSummary, Project } from '../state/project.ts'
import { flat, join, listing, marked, plain, rich as R, type Block, type Doc, type Grid, type Rich } from './blocks.ts'
import { isDataAnalysis } from '../stats/compute.ts'
import { dataDefinition, dataScript } from '../stats/index.ts'
import { dataIntro, sectionIntro, topicIntro, type Cite, type Intro } from './texts.ts'
import { TOOL, toolName } from './tool.ts'

export interface DocumentInput {
  project: Project
  cover: Cover
  lang: Lang
  now: Date
}
/** Um passo como aparece na tela, antes de exportar. */
export interface StepLine {
  number: string
  title: string
  when: string
  gist: string
}

const MONTHS = {
  pt: ['jan.', 'fev.', 'mar.', 'abr.', 'maio', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'],
  en: ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'],
}
const two = (n: number) => String(n).padStart(2, '0')
type Extra = Record<string, string>
const NONE: Results = { input: null, estimate: null, bootstrap: null, prediction: null, staleBootstrap: false, stalePrediction: false, failure: null }
/** Uma tabela com mais colunas que isto é dividida em partes. */
const MAX_COLUMNS = 10

function writer({ project, lang, now }: Pick<DocumentInput, 'project' | 'lang' | 'now'>) {
  const t = translator(lang)
  /** Escolhe entre dois textos com marcação. */
  const x = (pt: Rich, en: Rich): Rich => (lang === 'pt' ? pt : en)
  const and = t('e', 'and')
  const { entries, snapshots } = project.audit
  const steps = toSteps(entries)
  const used = new Set<RefKey>()
  const cite: Cite = (...refs) => {
    refs.forEach(([k]) => used.add(k))
    return marked(parenthesis(refs))
  }
  const toolCall = plain(`(${TOOL.call}, ${TOOL.year})`)
  const n = (v: number) => v.toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-US')
  const f = (v: number | null, d = 3) => formatNumber(v, lang, d)

  const date = (at: number | Date) => {
    const d = new Date(at)
    return lang === 'pt' ? `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}` : `${MONTHS.en[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`
  }
  const time = (at: number) => {
    const d = new Date(at)
    return lang === 'pt' ? `${two(d.getHours())}h${two(d.getMinutes())}` : `${two(d.getHours())}:${two(d.getMinutes())}`
  }
  const stamp = (at: number) => `${date(at)}\u00a0${time(at)}`
  const accessed = lang === 'pt' ? `${now.getDate()} ${MONTHS.pt[now.getMonth()]} ${now.getFullYear()}` : `${now.getDate()} ${MONTHS.en[now.getMonth()]} ${now.getFullYear()}`
  /** "Em 23/12/2026, às 15h40," ou, quando o passo durou, "entre 15h40 e 15h52,". */
  const during = (s: Step) => {
    const [a, b] = [s.entries[0].at, s.entries.at(-1)!.at]
    if (time(a) === time(b) && date(a) === date(b)) return t(`Em ${date(a)}, às ${time(a)}`, `On ${date(a)}, at ${time(a)}`)
    if (date(a) === date(b)) return t(`Em ${date(a)}, entre ${time(a)} e ${time(b)}`, `On ${date(a)}, between ${time(a)} and ${time(b)}`)
    return t(`Entre ${date(a)}, às ${time(a)}, e ${date(b)}, às ${time(b)}`, `Between ${date(a)}, at ${time(a)}, and ${date(b)}, at ${time(b)}`)
  }

  // ------------------------------------------------------------ resultados guardados
  const snap = (id: string) => snapshots[id] as Snapshot | undefined
  const boot = (id: string | null) => (id ? ((snapshots[id] as BootstrapSummary | undefined) ?? null) : null)
  const pred = (id: string | null) => (id ? ((snapshots[id] as Prediction | undefined) ?? null) : null)
  const resultsOf = (s: Snapshot, b: string | null, p: string | null, extra: Extra = {}): Results => ({ ...NONE, input: s.input, estimate: s.estimate, bootstrap: boot(b), prediction: pred(p), analyses: Object.fromEntries(Object.entries(extra).map(([k, id]) => [k, snapshots[id]])) })
  const reports = new Map<string, Section[]>()
  const reportOf = (id: string, b: string | null, p: string | null, extra: Extra = {}): Section[] => {
    const key = [id, b, p, JSON.stringify(extra)].join('|')
    const s = snap(id)
    if (!s) return []
    if (!reports.has(key)) reports.set(key, buildReport({ model: s.model, facts: s.facts, settings: s.settings, results: resultsOf(s, b, p, extra), lang }).sections)
    return reports.get(key)!
  }

  // -------------------------------------------------------------- tabelas e figuras
  const count = { grid: 0, frame: 0, figure: 0 }
  const source = t('Fonte: elaboração própria, com o ', 'Source: prepared by the author, with ') + `${toolName(t)} (${TOOL.call}, ${TOOL.year}).`
  /** Tabela traz números; quadro, texto. */
  function grid(g: Omit<Grid, 'kind' | 'id' | 'label' | 'source'>): Grid {
    const k = g.closed ? ++count.frame : ++count.grid
    return { ...g, kind: 'grid', id: `${g.closed ? 'quadro' : 'tabela'}${k}`, label: `${g.closed ? t('Quadro', 'Chart') : t('Tabela', 'Table')} ${k}`, source }
  }
  function figure(caption: string, f: { svg: string; width: number; height: number }): Block {
    const k = ++count.figure
    return { kind: 'figure', id: `figura${k}`, label: `${t('Figura', 'Figure')} ${k}`, caption, ...f, source }
  }
  const p = (text: Rich): Block => ({ kind: 'p', text })
  /** "na Tabela 5", "nas Tabelas 3 e 4 e no Quadro 2". */
  function where(labels: string[]): string {
    const of = (word: string) => labels.filter((l) => l.startsWith(word)).map((l) => l.slice(word.length + 1))
    const say = (word: string, one: string, many: string) => {
      const k = of(word)
      return k.length ? [k.length > 1 ? `${many} ${word}s ${listing(k, and)}` : `${one} ${word} ${k[0]}`] : []
    }
    return (lang === 'pt' ? [...say('Tabela', 'na', 'nas'), ...say('Quadro', 'no', 'nos')] : [...say('Table', 'in', 'in'), ...say('Chart', 'in', 'in')]).join(` ${and} `)
  }
  const upFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
  /** Minúscula no início da alínea, sem mexer em siglas nem em nomes do usuário. */
  const downFirst = (s: string) => (/^[\p{Lu}][\p{Ll}]/u.test(s) && !/^(Bootstrapping|PLSpredict)/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s)

  /** Uma tabela do relatório, com os sinais em nota de rodapé. */
  function reportTable(tb: Table, title: string): Grid[] {
    const mark = (r: Table['rows'][number], i: number) => {
      const c = r.cells[i]
      return c.status && c.status !== 'ok' && c.tag === undefined && c.v !== null ? (c.status === 'bad' ? ' †' : ' ‡') : ''
    }
    const parts: number[][] = []
    for (let i = 0; i < tb.columns.length; i += MAX_COLUMNS) parts.push(tb.columns.map((_, k) => k).slice(i, i + MAX_COLUMNS))
    /** Um "não se aplica" no meio dos números não faz a coluna virar texto. */
    const wordy = (i: number) => isTextColumn(tb, i) && tb.rows.filter((r) => typeof r.cells[i].v === 'string').length * 2 > tb.rows.length
    const numeric = tb.rows.some((r) => r.cells.some((c) => typeof c.v === 'number'))
    return parts.map((cols, k) => {
      const rows = tb.rows.map((r) => [r.head, ...cols.map((i) => cellText(r.cells[i], lang).replace(/^< /, '<\u00a0') + mark(r, i))])
      const all = rows.flat().join('')
      const notes = [
        all.includes('†') ? t('† não atende ao critério.', '† criterion not met.') : '', all.includes('‡') ? t('‡ ponto de atenção.', '‡ needs attention.') : '', tb.note ?? '',
      ].filter(Boolean)
      const strong = new Set(tb.rows.flatMap((r, i) => cols.flatMap((c, j) => (r.cells[c].strong ? [`${i},${j + 1}`] : []))))
      const name = tb.title && tb.title !== title ? `${title}: ${tb.title}` : title
      return grid({
        closed: !numeric, caption: parts.length > 1 ? `${name} (${t('parte', 'part')} ${k + 1})` : name, head: [tb.corner, ...cols.map((i) => tb.columns[i])],
        rows, left: [true, ...cols.map(wordy)], strong, note: notes.join(' ') || undefined,
      })
    })
  }
  const criterion = (c: Criterion): Rich => {
    if (!c.ref) return plain(c.text)
    const body = c.text.replace(/\.$/, '')
    return x(R`${body} ${cite([c.ref, c.page, c.via])}.`, R`${body} ${cite([c.ref, c.page, c.via])}.`)
  }
  function criteria(s: Section): Block[] {
    const main = s.criteria.filter((c) => c.ref && !c.other)
    const others = s.criteria.filter((c) => c.other)
    const notes = s.criteria.filter((c) => !c.ref)
    return [
      ...(main.length ? [p(plain(t('Critérios adotados na leitura:', 'Criteria used in the reading:'))), { kind: 'items' as const, items: main.map(criterion) }] : []),
      ...(others.length ? [p(plain(t('Outras fontes trazem limites diferentes, citados para comparação:', 'Other sources bring different cutoffs, cited for comparison:'))), { kind: 'items' as const, items: others.map(criterion) }] : []),
      ...notes.map((c) => p(plain(c.text))),
    ]
  }

  /** Critérios, tabelas, figuras e avisos de uma parte do relatório. */
  function partOf(sec: Section, first: boolean): { names: string[]; blocks: Block[] } {
    const tables = sec.tables.flatMap((tb) => reportTable(tb, sec.title))
    const plots = (sec.plots ?? []).map((k) => figure(t(`Efeito de ${k.x} em ${k.y} conforme ${k.moderator}`, `Effect of ${k.x} on ${k.y} by ${k.moderator}`), slopeSvg(k, lang)))
    plots.push(...(sec.graphs ?? []).map((k) => figure(k.title, graphSvg(k, lang))))
    if (sec.group === 'data') plots.push(...(sec.bars ?? []).map((k) => figure(k.title, barSvg(k, lang))))
    plots.push(...(sec.scatters ?? []).map((k) => figure(k.title, scatterSvg(k, lang))))
    return {
      names: tables.map((g) => g.label),
      blocks: [
        ...(first ? criteria(sec) : []),
        ...(sec.text ?? []).flatMap((k) => k.text.map((r) => p([{ text: `${k.title}. `, bold: true }, ...r]))),
        ...tables, ...plots,
        ...(sec.advice.length ? [p(plain(t('A ferramenta assinalou:', 'The tool pointed out:'))), { kind: 'items' as const, items: sec.advice.map(plain) }] : []),
      ],
    }
  }

  // ------------------------------------------------------------------- modelo
  function modelGrids(m: ModelState): Block[] {
    const name = quote(m.name)
    const out: Block[] = []
    if (m.constructs.length)
      out.push(grid({
        closed: true, caption: t(`Constructos e indicadores do modelo ${name}`, `Constructs and indicators of the model ${name}`),
        head: [t('Constructo', 'Construct'), t('Mensuração', 'Measurement'), t('Indicadores', 'Indicators')], left: [true, true, true],
        rows: m.constructs.map((c) => [c.name, c.items.length === 1 ? t('item único', 'single item') : modeName(c.mode, t), c.dimensions?.length ? `${t('dimensões', 'dimensions')}: ${c.dimensions.join(', ')}` : c.items.join(', ') || t('nenhum', 'none')]),
      }))
    if (m.paths.length) {
      const all: [string, string][] = [
        ...m.paths.map(([a, b]): [string, string] => [`${a} → ${b}`, t('efeito direto', 'direct effect')]),
        ...m.moderations.map(([w, a, b]): [string, string] => [`${w} × (${a} → ${b})`, t('moderação', 'moderation')]),
      ]
      out.push(grid({
        closed: true, caption: t(`Hipóteses do modelo ${name}`, `Hypotheses of the model ${name}`), head: [t('Hipótese', 'Hypothesis'), t('Relação', 'Relationship'), t('Tipo', 'Type')],
        left: [true, true, true], rows: all.map(([r, k], i) => [`H${i + 1}`, r, k]),
      }))
    }
    return out
  }
  /** Só o desenho atual e os guardados em um cálculo têm posição conhecida. */
  function drawing(m: ModelState, from: number): Model | null {
    const same = (d: Model) => d.name === m.name && d.constructs.map((c) => c.name).join('|') === m.constructs.map((c) => c.name).join('|') && d.paths.length === m.paths.length
    const later = steps.slice(from).flatMap((s) => (s.section ? [s.section.snap] : s.entries.flatMap((e) => (e.kind === 'estimate' ? [e.snap] : []))))
    return later.map((id) => snap(id)?.model).find((d): d is Model => !!d && same(d)) ?? project.models.find(same) ?? null
  }

  /** Ações do desenho em alíneas, com as seguidas de mesmo tipo reunidas. */
  function modelItems(list: Entry[]): Rich[] {
    const out: string[] = []
    const prefix = (e: Entry) => (e.via === 'undo' ? `${t('desfazer', 'undo')}: ` : e.via === 'redo' ? `${t('refazer', 'redo')}: ` : '')
    for (let i = 0; i < list.length; ) {
      const e = list[i]
      let j = i + 1
      if ((e.kind === 'construct' || e.kind === 'path') && e.what) while (j < list.length && list[j].kind === e.kind && (list[j] as typeof e).what === e.what && list[j].via === e.via) j++
      const run = list.slice(i, j)
      if (run.length > 1 && e.kind === 'construct') {
        const all = run as (typeof e)[]
        out.push(prefix(e) + (e.what === 'add'
          ? `${t('constructos criados', 'constructs created')}: ${all.map((c) => `${c.name} (${modeName(c.mode, t)}${c.items.length ? `: ${c.items.join(', ')}` : ''})`).join(', ')}`
          : `${t('constructos excluídos', 'constructs deleted')}: ${all.map((c) => c.name).join(', ')}`))
      } else if (run.length > 1 && e.kind === 'path') {
        const all = run as (typeof e)[]
        out.push(`${prefix(e)}${e.what === 'add' ? t('caminhos ligados', 'paths linked') : t('caminhos excluídos', 'paths deleted')}: ${all.map((c) => `${c.from} → ${c.to}`).join(', ')}`)
      } else out.push(prefix(e) + downFirst(describeEntry({ ...e, via: undefined }, lang)))
      i = j
    }
    return out.map((s, i) => plain(`${s}${i === out.length - 1 ? '.' : ';'}`))
  }

  const settingsText = (s: Project['settings']) =>
    t(
      `${s.estimation === 'pls' ? '' : `${estimationName(s.estimation, t)}, `}esquema de ponderação por ${settingValue('scheme', s.scheme, t)}, ${settingValue('missing', s.missing, t)} nos ausentes, até ${s.maxIterations} iterações e critério de parada ${settingValue('stopCriterion', s.stopCriterion, t)}`,
      `${s.estimation === 'pls' ? '' : `${estimationName(s.estimation, t)}, `}${settingValue('scheme', s.scheme, t)} weighting scheme, ${settingValue('missing', s.missing, t)} for missing values, up to ${s.maxIterations} iterations and stop criterion ${settingValue('stopCriterion', s.stopCriterion, t)}`,
    )
  const bootText = (b: BootstrapSummary) =>
    t(
      `${n(b.samples)} subamostras, semente ${b.seed}, teste ${b.tails === 2 ? 'bicaudal' : 'unicaudal'}, nível de ${b.alpha * 100}% e ${intervalName(b.interval, t)}`,
      `${n(b.samples)} subsamples, seed ${b.seed}, ${b.tails === 2 ? 'two' : 'one'}-tailed test, ${b.alpha * 100}% level and ${intervalName(b.interval, t)}`,
    )
  const predText = (r: Prediction) =>
    t(
      `${r.folds} grupos, ${r.reps} ${r.reps === 1 ? 'repetição' : 'repetições'}, semente ${r.seed} e predição a partir dos antecedentes ${r.technique === 'direct' ? 'diretos' : 'mais remotos'}`,
      `${r.folds} folds, ${r.reps} ${r.reps === 1 ? 'repetition' : 'repetitions'}, seed ${r.seed} and prediction from the ${r.technique === 'direct' ? 'direct' : 'earliest'} antecedents`,
    )
  const explained = (s: Snapshot) => {
    const e = s.estimate
    const ends = s.input.spec.constructs.map((c) => c.id).filter((id) => s.input.spec.paths.some(([, to]) => to === id))
    return listing(ends.map((id) => t(`${f((e.r2[e.ids.indexOf(id)] ?? 0) * 100, 1)}% da variância de ${s.input.label[id]}`, `${f((e.r2[e.ids.indexOf(id)] ?? 0) * 100, 1)}% of the variance of ${s.input.label[id]}`)), and)
  }
  const verdicts = (s: Snapshot, b: BootstrapSummary): [string[], string[]] => {
    const name = (r: BootstrapSummary['paths'][number]) => `${s.input.label[r.from] ?? r.from}\u00a0→ ${s.input.label[r.to] ?? r.to}`
    return [b.paths.filter((r) => significant(r.stat, b.alpha)).map(name), b.paths.filter((r) => !significant(r.stat, b.alpha)).map(name)]
  }

  // ------------------------------------------------------------- síntese de um passo
  function gist(s: Step): string {
    const e = s.entries[0]
    const m = activeModel(s.state)
    switch (s.topic) {
      case 'open': return e.kind === 'open' ? howText(e.how, e.name, t) : ''
      case 'data': return s.entries.map((d) => (d.kind === 'data' ? t(`${quote(d.name)}, ${n(d.rows)} casos e ${d.columns} colunas`, `${quote(d.name)}, ${n(d.rows)} cases and ${d.columns} columns`) : '')).join('; ')
      case 'column': return s.entries.map((k) => (k.kind === 'column' ? quote(k.name) : '')).join('; ')
      case 'prepare': return s.entries.length === 1 ? describeEntry(e, lang) : t(`${s.entries.length} preparos; ${n(s.state.data?.rows ?? 0)} casos no cálculo`, `${s.entries.length} preparations; ${n(s.state.data?.rows ?? 0)} cases in the calculation`)
      case 'codes': return t(`Códigos: ${listCodes(s.state.data?.codes ?? [], lang)}`, `Codes: ${listCodes(s.state.data?.codes ?? [], lang)}`)
      case 'cells': return s.entries.length === 1 ? describeEntry(e, lang) : t(`${s.entries.length} alterações de células`, `${s.entries.length} cell changes`)
      case 'explore': return e.kind === 'explore' ? t(`${e.stats.length} colunas examinadas`, `${e.stats.length} columns examined`) : ''
      case 'model': case 'revision':
        return m ? t(`${quote(m.name)}: ${m.constructs.length} constructos, ${m.paths.length} caminhos${m.moderations.length ? `, ${m.moderations.length} ${m.moderations.length === 1 ? 'moderação' : 'moderações'}` : ''}`, `${quote(m.name)}: ${m.constructs.length} constructs, ${m.paths.length} paths${m.moderations.length ? `, ${m.moderations.length} ${m.moderations.length === 1 ? 'moderation' : 'moderations'}` : ''}`) : ''
      case 'settings': return s.entries.map((k) => (k.kind === 'setting' ? `${settingName(k.key, t)}: ${settingValue(k.key, k.after, t)}` : '')).join('; ')
      case 'engine': { const k = s.entries.at(-1)!; return k.kind === 'engine' ? engineName(k.engine, t) : '' }
      case 'estimate': { const k = s.entries.at(-1)!; const q = k.kind === 'estimate' ? snap(k.snap) : undefined; return q ? t(`Explica ${explained(q)}`, `Explains ${explained(q)}`) : '' }
      case 'bootstrap': { const k = s.entries.at(-1)!; const b = k.kind === 'bootstrap' ? boot(k.result) : null; return b ? t(`${n(b.samples)} subamostras, semente ${b.seed}`, `${n(b.samples)} subsamples, seed ${b.seed}`) : '' }
      case 'predict': { const k = s.entries.at(-1)!; const r = k.kind === 'predict' ? pred(k.result) : null; return r ? t(`${r.folds} grupos, ${r.reps} ${r.reps === 1 ? 'repetição' : 'repetições'}, semente ${r.seed}`, `${r.folds} folds, ${r.reps} ${r.reps === 1 ? 'repetition' : 'repetitions'}, seed ${r.seed}`) : '' }
      case 'section': {
        const k = s.section!
        const tables = reportOf(k.snap, k.boot, k.pred, k.extra).find((q) => q.id === k.id)?.tables ?? []
        const at = snap(k.snap)
        if (k.id === 'predict-items' && tables.length)
          return `${t('Poder preditivo', 'Predictive power')}: ${tables[0].rows.map((r) => `${r.head}, ${cellText(r.cells[1], lang)}`).join('; ')}`
        if (/^boot-(paths|indirect|totals|measurement)$/.test(k.id)) {
          const verdict = tables.filter((q) => q.columns.at(-1) === t('Resultado', 'Result')).flatMap((q) => q.rows.map((r) => r.cells.at(-1)!.v))
          return t(`${verdict.filter((v) => v === 'significativo').length} de ${verdict.length} significativos`, `${verdict.filter((v) => v === 'significant').length} of ${verdict.length} significant`)
        }
        if (k.id === 'r2' && at) return t(`Explica ${explained(at)}`, `Explains ${explained(at)}`)
        const cells = tables.flatMap((q) => q.rows.flatMap((r) => r.cells)).filter((c) => c.status)
        const [bad, warn] = [cells.filter((c) => c.status === 'bad').length, cells.filter((c) => c.status === 'warn').length]
        if (!cells.length || k.id === 'summary') return t(`Modelo ${quote(snap(k.snap)?.model.name ?? '')}`, `Model ${quote(snap(k.snap)?.model.name ?? '')}`)
        return bad || warn
          ? `${t(`${cells.length} valores avaliados`, `${cells.length} values assessed`)}: ${listing([...(bad ? [t(`${bad} ${bad === 1 ? 'não atende' : 'não atendem'}`, `${bad} not met`)] : []), ...(warn ? [t(`${warn} em atenção`, `${warn} needing attention`)] : [])], and)}`
          : t(`${cells.length} valores avaliados, todos atendem`, `${cells.length} values assessed, all met`)
      }
      case 'analysis': return listing([...new Set(s.entries.flatMap((k) => (k.kind === 'analysis' ? [jobName(k.id, t)] : [])))], and)
      case 'data-analysis': return e.kind === 'data-analysis' ? e.title : ''
      case 'stopped': return s.entries.map((k) => (k.kind === 'stopped' ? jobName(k.job, t) : '')).join('; ')
      case 'files': case 'code': return upFirst(listing([...new Set(s.entries.map((k) => (k.kind === 'file' ? fileName(k.what, t) : k.kind === 'copy' ? (k.what === 'table' ? t(`tabela ${quote(k.title)}`, `table ${quote(k.title)}`) : t('código R copiado', 'R code copied')) : '')))], and))
      case 'console': return s.entries.length === 1 ? t('1 execução', '1 run') : t(`${s.entries.length} execuções`, `${s.entries.length} runs`)
      case 'verify': { const k = s.entries.at(-1)!; return k.kind === 'verify' ? (k.same ? t(`Coincide com ${k.version}`, `Matches ${k.version}`) : t(`Difere de ${k.version}`, `Differs from ${k.version}`)) : '' }
    }
  }

  // ---------------------------------------------------------------- o que foi feito
  function done(s: Step, index: number): Block[] {
    const when = during(s)
    const e = s.entries[0]
    const m = activeModel(s.state)
    switch (s.topic) {
      case 'open': {
        const { data, models } = s.state
        const what = e.kind === 'open' ? howText(e.how, e.name, t) : ''
        const state = data
          ? t(` Trazia a base ${quote(data.name)}, com ${n(data.rows)} casos e ${data.columns} colunas, e ${models.length === 1 ? 'um modelo' : `${models.length} modelos`}: ${listing(models.map((q) => quote(q.name)), 'e')}.`,
              ` It held the data ${quote(data.name)}, with ${n(data.rows)} cases and ${data.columns} columns, and ${models.length === 1 ? 'one model' : `${models.length} models`}: ${listing(models.map((q) => quote(q.name)), 'and')}.`)
          : t(' Ainda não tinha dados.', ' It had no data yet.')
        return [p(plain(`${what} ${t('em', 'on')} ${date(e.at)}, ${t('às', 'at')} ${time(e.at)}.${state}`)), ...(m && data ? modelGrids(m) : [])]
      }
      case 'data':
        return s.entries.flatMap((d) => d.kind !== 'data' ? [] : d.matrix ? [p(plain(t(
          `Em ${date(d.at)}, às ${time(d.at)}, foi importada a matriz ${quote(d.name)}${d.replaced ? `, no lugar de ${quote(d.replaced)}` : ''}, com ${d.columns} variáveis e ${n(d.rows)} casos. A ferramenta criou casos fictícios, de curva normal, que reproduzem exatamente essa matriz.`,
          `On ${date(d.at)}, at ${time(d.at)}, the matrix ${quote(d.name)} was imported${d.replaced ? `, replacing ${quote(d.replaced)}` : ''}, with ${d.columns} variables and ${n(d.rows)} cases. The tool created fictitious cases, on a normal curve, that reproduce that matrix exactly.`)))] : [p(plain(t(
          `Em ${date(d.at)}, às ${time(d.at)}, foi importada a base ${quote(d.name)}${d.replaced ? `, no lugar de ${quote(d.replaced)}` : ''}, com ${n(d.rows)} casos e ${d.columns} colunas, das quais ${d.numeric} numéricas. Códigos de ausente informados: ${listCodes(d.codes, lang)}.`,
          `On ${date(d.at)}, at ${time(d.at)}, the data ${quote(d.name)} were imported${d.replaced ? `, replacing ${quote(d.replaced)}` : ''}, with ${n(d.rows)} cases and ${d.columns} columns, ${d.numeric} of them numeric. Missing value codes: ${listCodes(d.codes, lang)}.`)))])
      case 'prepare':
        return [...s.entries.map((k) => p(plain(`${describeEntry(k, lang)}.`))), p(plain(t(`A base ficou com ${n(s.state.data?.rows ?? 0)} casos e ${s.state.data?.columns ?? 0} colunas.`, `The data now have ${n(s.state.data?.rows ?? 0)} cases and ${s.state.data?.columns ?? 0} columns.`)))]
      case 'column': return [p(plain(`${when}: ${s.entries.map((k) => describeEntry(k, lang)).join('; ')}.`))]
      case 'codes':
        return s.entries.flatMap((d) => d.kind !== 'codes' ? [] : [p(plain(t(
          `Em ${date(d.at)}, às ${time(d.at)}, os códigos de ausente passaram de ${listCodes(d.before, lang)} para ${listCodes(d.after, lang)}.`,
          `On ${date(d.at)}, at ${time(d.at)}, the missing value codes changed from ${listCodes(d.before, lang)} to ${listCodes(d.after, lang)}.`)))])
      case 'cells': {
        const via = s.entries.some((q) => q.via)
        const g = grid({
          closed: false, caption: t('Valores alterados na base', 'Values changed in the data'), left: [true, false, false, false, ...(via ? [true] : [])],
          head: [t('Coluna', 'Column'), t('Caso', 'Case'), t('Valor anterior', 'Previous value'), t('Valor novo', 'New value'), ...(via ? [t('Origem', 'Origin')] : [])],
          rows: s.entries.flatMap((q) => (q.kind === 'cell' ? [[q.column, String(q.row), shown(q.before, lang), shown(q.after, lang), ...(via ? [q.via === 'undo' ? t('desfazer', 'undo') : q.via === 'redo' ? t('refazer', 'redo') : t('edição', 'edit')] : [])]] : [])),
        })
        const k = s.entries.length
        return [p(plain(t(`${when}, ${k === 1 ? 'foi alterado um valor' : `foram feitas ${k} alterações`} na base ${quote(s.state.data?.name ?? '')}, conforme a ${g.label}.`, `${when}, ${k === 1 ? 'one value was changed' : `${k} changes were made`} in the data ${quote(s.state.data?.name ?? '')}, as shown in ${g.label}.`))), g]
      }
      case 'explore':
        return s.entries.flatMap((d) => {
          if (d.kind !== 'explore') return []
          const inUse = new Set(s.state.models.flatMap((q) => q.constructs.flatMap((c) => c.items)))
          const some = d.stats.length > 60 && d.stats.some((c) => inUse.has(c.name))
          const rows = some ? d.stats.filter((c) => inUse.has(c.name)) : d.stats
          const g = grid({
            closed: false, caption: t(`Estatísticas descritivas da base ${quote(d.name)}`, `Descriptive statistics of the data ${quote(d.name)}`),
            head: [t('Coluna', 'Column'), t('Válidos', 'Valid'), t('Ausentes', 'Missing'), t('Média', 'Mean'), t('Desvio-padrão', 'Standard deviation'), t('Mínimo', 'Min.'), t('Máximo', 'Max.'), t('Assimetria', 'Skewness'), t('Curtose', 'Kurtosis')],
            left: [true, false, false, false, false, false, false, false, false],
            rows: rows.map((c) => [c.name, String(c.valid), String(c.missing), f(c.mean), f(c.sd), shown(c.min, lang).replace(/^(vazio|empty)$/, '–'), shown(c.max, lang).replace(/^(vazio|empty)$/, '–'), f(c.skewness), f(c.kurtosis)]),
            note: `${t('Curtose em excesso: a distribuição normal vale zero.', 'Excess kurtosis: the normal distribution equals zero.')}${some ? ` ${t('Só as colunas usadas nos modelos.', 'Only the columns used in the models.')}` : ''}`,
          })
          return [p(plain(t(`Em ${date(d.at)}, às ${time(d.at)}, foram examinadas as ${d.stats.length} colunas da base, com ${n(d.rows)} casos. A ${g.label} traz os valores.`, `On ${date(d.at)}, at ${time(d.at)}, the ${d.stats.length} columns of the data were examined, with ${n(d.rows)} cases. ${g.label} shows the values.`))), g]
        })
      case 'model': case 'revision': {
        const grids = m ? modelGrids(m) : []
        const d = m && drawing(m, index)
        return [
          p(plain(t(`${when}, foram feitas estas ações no desenho, nesta ordem:`, `${when}, these actions were taken on the drawing, in this order:`))),
          { kind: 'items', items: modelItems(s.entries) },
          ...(grids.length ? [p(plain(t(`Ao fim do passo, o modelo ${quote(m!.name)} tinha ${m!.constructs.length} constructos e ${m!.paths.length} caminhos.`, `At the end of the step, the model ${quote(m!.name)} had ${m!.constructs.length} constructs and ${m!.paths.length} paths.`)))] : []),
          ...(d && m!.constructs.length ? [figure(t(`Modelo ${quote(m!.name)}, sem estimação`, `Model ${quote(m!.name)}, before estimation`), figureSvg(d, diagramLabels(NONE, { edge: 'none', node: 'none', item: 'none' }, lang), null))] : []),
          ...grids,
        ]
      }
      case 'settings':
        return [
          p(plain(t(`${when}, foram alteradas as opções a seguir.`, `${when}, the following options were changed.`))),
          grid({
            closed: true, caption: t('Opções alteradas', 'Changed options'), head: [t('Opção', 'Option'), t('Antes', 'Before'), t('Depois', 'After')], left: [true, true, true],
            rows: s.entries.flatMap((q) => (q.kind === 'setting' ? [[settingName(q.key, t), settingValue(q.key, q.before, t), settingValue(q.key, q.after, t)]] : [])),
          }),
        ]
      case 'engine':
        return [p(plain(t(`${when}, o motor de cálculo passou a ser: ${listing(s.entries.flatMap((q) => (q.kind === 'engine' ? [engineName(q.engine, t)] : [])), 'e, depois,')}.`, `${when}, the calculation engine became: ${listing(s.entries.flatMap((q) => (q.kind === 'engine' ? [engineName(q.engine, t)] : [])), 'and then')}.`)))]
      case 'estimate':
        return s.entries.flatMap((q) => {
          const r = q.kind === 'estimate' ? snap(q.snap) : undefined
          if (q.kind !== 'estimate' || !r) return []
          const { estimate: a } = r
          return [
            p(plain(t(
              `Em ${date(q.at)}, às ${time(q.at)}, o modelo ${quote(r.model.name)} foi estimado com ${n(a.n)} casos, no motor ${engineFull(q.engine, q.version, t)}, com ${settingsText(r.settings)}. O algoritmo ${a.converged ? `convergiu em ${a.iterations} iterações` : `não convergiu em ${a.iterations} iterações`}. O modelo explica ${explained(r)}.`,
              `On ${date(q.at)}, at ${time(q.at)}, the model ${quote(r.model.name)} was estimated with ${n(a.n)} cases, with the engine ${engineFull(q.engine, q.version, t)}, with ${settingsText(r.settings)}. The algorithm ${a.converged ? `converged in ${a.iterations} iterations` : `did not converge in ${a.iterations} iterations`}. The model explains ${explained(r)}.`))),
            figure(t(`Modelo ${quote(r.model.name)} estimado`, `Model ${quote(r.model.name)}, estimated`), figureSvg(r.model, diagramLabels(resultsOf(r, null, null), { edge: 'coef', node: 'r2', item: 'auto' }, lang), r.input)),
          ]
        })
      case 'bootstrap':
        return s.entries.flatMap((q) => {
          const [r, b] = q.kind === 'bootstrap' ? [snap(q.snap), boot(q.result)] : []
          if (!r || !b) return []
          const [yes, no] = verdicts(r, b)
          return [p(plain(t(
            `Em ${date(q.at)}, às ${time(q.at)}, terminou o bootstrapping do modelo ${quote(r.model.name)}, com ${bootText(b)}, no motor ${engineName(b.engine, t)}.${b.failed ? ` ${n(b.failed)} subamostras não tiveram solução e ficaram de fora.` : ''} ${yes.length ? `Foram significativos os caminhos ${listing(yes, 'e')}.` : 'Nenhum caminho foi significativo.'}${no.length ? ` Não foram significativos: ${listing(no, 'e')}.` : ''}`,
            `On ${date(q.at)}, at ${time(q.at)}, bootstrapping of the model ${quote(r.model.name)} finished, with ${bootText(b)}, with the engine ${engineName(b.engine, t)}.${b.failed ? ` ${n(b.failed)} subsamples had no solution and were left out.` : ''} ${yes.length ? `The significant paths were ${listing(yes, 'and')}.` : 'No path was significant.'}${no.length ? ` Not significant: ${listing(no, 'and')}.` : ''}`)))]
        })
      case 'predict':
        return s.entries.flatMap((q) => {
          const [r, o] = q.kind === 'predict' ? [snap(q.snap), pred(q.result)] : []
          if (!r || !o) return []
          const beats = o.items.filter((i) => (i.plsRmse ?? Infinity) < (i.lmRmse ?? Infinity)).length
          return [p(plain(t(
            `Em ${date(q.at)}, às ${time(q.at)}, terminou o PLSpredict do modelo ${quote(r.model.name)}, com ${predText(o)}, no motor ${engineName(o.engine, t)}.${o.items.length ? ` O modelo errou menos que a regressão linear em ${beats} de ${o.items.length} indicadores, pelo RMSE.` : ''}`,
            `On ${date(q.at)}, at ${time(q.at)}, PLSpredict of the model ${quote(r.model.name)} finished, with ${predText(o)}, with the engine ${engineName(o.engine, t)}.${o.items.length ? ` The model erred less than the linear regression in ${beats} of ${o.items.length} indicators, by RMSE.` : ''}`)))]
        })
      case 'analysis':
        return s.entries.flatMap((q) => {
          const r = q.kind === 'analysis' ? snap(q.snap) : undefined
          if (q.kind !== 'analysis' || !r) return []
          return [p(plain(t(`Em ${date(q.at)}, às ${time(q.at)}, terminou a análise ${quote(jobName(q.id, t))} do modelo ${quote(r.model.name)}. ${definitionOf(q.id, t).lead}`, `On ${date(q.at)}, at ${time(q.at)}, the analysis ${quote(jobName(q.id, t))} of the model ${quote(r.model.name)} finished. ${definitionOf(q.id, t).lead}`)))]
        })
      case 'section': {
        const q = s.section!
        const r = snap(q.snap)
        const sec = reportOf(q.snap, q.boot, q.pred, q.extra).find((k) => k.id === q.id)
        if (!r || !sec) return [p(plain(t(`${when}, foi consultada a parte ${quote(q.title)} do relatório.`, `${when}, the ${quote(q.title)} part of the report was viewed.`)))]
        const { names, blocks } = partOf(sec, s.earlier === undefined)
        return [
          p(plain(t(
            `${when}, foi consultada a parte ${quote(sec.title)} do relatório do modelo ${quote(r.model.name)}${s.revisits ? `, vista depois mais ${s.revisits === 1 ? 'uma vez' : `${s.revisits} vezes`} com os mesmos números` : ''}. ${names.length ? `Os valores estão ${where(names)}.` : ''}`,
            `${when}, the ${quote(sec.title)} part of the report of the model ${quote(r.model.name)} was viewed${s.revisits ? `, and later viewed again ${s.revisits === 1 ? 'once' : `${s.revisits} times`} with the same numbers` : ''}. ${names.length ? `The values are ${where(names)}.` : ''}`))),
          ...blocks,
        ]
      }
      case 'data-analysis': {
        const run = e.kind === 'data-analysis' ? (snapshots[e.result] as { id: string; value: unknown } | undefined) : undefined
        if (!run || !isDataAnalysis(run.id)) return []
        return dataDefinition(run.id, t).sections(run.value).flatMap((sec, i) => {
          const { names, blocks } = partOf(sec, s.earlier === undefined)
          return [
            p(plain(`${i ? '' : t(`${when}, foi feita a análise ${quote(sec.title)}, só com os dados. `, `${when}, the analysis ${quote(sec.title)} was done, with the data only. `)}${sec.lead}${names.length ? t(` Os valores estão ${where(names)}.`, ` The values are ${where(names)}.`) : ''}`)),
            ...blocks,
          ]
        })
      }
      case 'stopped': case 'files': case 'code':
        return [
          p(plain(`${when}${{
            stopped: t(', houve esta ocorrência:', ', this took place:'), files: t(', foram gerados ou copiados:', ', the following were generated or copied:'), code: t(', foi gerado o código do modelo:', ', the code of the model was generated:'),
          }[s.topic]}`)),
          { kind: 'items', items: s.entries.map((q, i) => plain(`${downFirst(describeEntry(q, lang)).replace(/\.$/, '')}${i === s.entries.length - 1 ? '.' : ';'}`)) },
          ...(s.topic === 'code' ? [p(plain(t('O código está no Apêndice B.', 'The code is in Appendix B.')))] : []),
        ]
      case 'console':
        return s.entries.flatMap((q): Block[] => q.kind !== 'console' ? [] : [
          p(plain(t(`Em ${date(q.at)}, às ${time(q.at)}, foi executado, em ${engineName(q.engine, t)}, o código:`, `On ${date(q.at)}, at ${time(q.at)}, this code was run in ${engineName(q.engine, t)}:`))),
          { kind: 'code', text: q.code },
          p(plain(q.error ? t('O R respondeu com um erro:', 'R answered with an error:') : t('Resposta do R:', 'Answer from R:'))),
          { kind: 'code', text: q.output || t('(sem saída)', '(no output)') },
        ])
      case 'verify':
        return s.entries.flatMap((q) => q.kind !== 'verify' ? [] : [p(plain(t(
          `Em ${date(q.at)}, às ${time(q.at)}, ${n(q.values)} números do modelo foram comparados com os de ${q.version}. ${q.same ? `Todos coincidiram; a maior diferença foi ${q.max.toExponential(1).replace('.', ',').replace('-', '−')}.` : 'Houve diferenças.'}`,
          `On ${date(q.at)}, at ${time(q.at)}, ${n(q.values)} numbers of the model were compared with those of ${q.version}. ${q.same ? `All of them matched; the largest difference was ${q.max.toExponential(1).replace('-', '−')}.` : 'There were differences.'}`)))])
    }
  }

  const number = (i: number) => `2.${i + 1}`
  const introOf = (s: Step, c: Cite = cite): Intro =>
    (s.section ? sectionIntro(s.section.id, lang, c) : s.entries[0].kind === 'data-analysis' ? dataIntro(s.entries[0].id, lang, c) : null) ??
    (s.topic === 'section' ? { title: s.section!.title, solves: plain(t('Este passo consulta uma parte do relatório.', 'This step views a part of the report.')), why: [], use: [] } : topicIntro(s.topic as Exclude<typeof s.topic, 'data-analysis'>, lang, c))
  /** Título, com a ordem quando o assunto se repete: "Revisão do modelo (2)". */
  const titles = (() => {
    const times = new Map<string, number>()
    const silent: Cite = () => []
    return steps.map((s) => {
      const { title } = introOf(s, silent)
      const k = (times.get(title) ?? 0) + 1
      times.set(title, k)
      return k > 1 ? `${title} (${k})` : title
    })
  })()
  const lines = (): StepLine[] => steps.map((s, i) => ({ number: number(i), title: titles[i], when: stamp(s.entries[0].at), gist: gist(s) }))

  return { t, x, n, f, and, steps, used, cite, toolCall, date, time, stamp, accessed, p, grid, snap, boot, pred, number, titles, introOf, done, lines, explained, verdicts, settingsText, bootText, predText, entries, where }
}

/** Os passos, para a janela que antecede a exportação. */
export const stepLines = (project: Project, lang: Lang): StepLine[] => writer({ project, lang, now: new Date() }).lines()

export function buildDocument({ project, cover, lang, now }: DocumentInput): Doc {
  const w = writer({ project, lang, now })
  const { t, x, n, steps, p, cite, entries } = w
  const body: Block[] = []
  const h1 = (id: string, number: string | undefined, text: string, newPage = true) => body.push({ kind: 'heading', level: 1, number, text, id, newPage })
  const [firstAt, lastAt] = [entries[0]?.at ?? now.getTime(), entries.at(-1)?.at ?? now.getTime()]
  const period = w.date(firstAt) === w.date(lastAt) ? t(`em ${w.date(firstAt)}`, `on ${w.date(firstAt)}`) : t(`entre ${w.date(firstAt)} e ${w.date(lastAt)}`, `between ${w.date(firstAt)} and ${w.date(lastAt)}`)
  const end = openState(project)
  const model = activeModel(end)
  const data = end.data

  // ------------------------------------------------------------------ 1 Introdução
  h1('introducao', '1', t('Introdução', 'Introduction'))
  body.push(
    p(x(
      R`Este documento registra os passos executados na análise do projeto ${quote(project.name)}, feita ${period} com a ferramenta ${toolName(t)}, versão ${TOOL.version} ${w.toolCall}. O método é a modelagem de equações estruturais por mínimos quadrados parciais (PLS-SEM), que estima relações entre constructos medidos por vários indicadores ${cite(['hair2021'])}.`,
      R`This document records the steps taken in the analysis of the project ${quote(project.name)}, carried out ${period} with the tool ${toolName(t)}, version ${TOOL.version} ${w.toolCall}. The method is partial least squares structural equation modeling (PLS-SEM), which estimates relationships between constructs measured by several indicators ${cite(['hair2021'])}.`)),
    p(x(
      R`Quem analisa dados costuma testar opções, corrigir valores e rever o modelo, e depois não consegue repetir exatamente o que fez. Um registro completo resolve esse problema: permite refazer a análise, conferir cada número e relatar o método com precisão ${cite(['peng2011'])}.`,
      R`People who analyze data often test options, correct values and revise the model, and are later unable to repeat exactly what they did. A complete record solves this problem: it makes it possible to redo the analysis, check every number and report the method precisely ${cite(['peng2011'])}.`)),
    p(plain(t(
      'Os passos aparecem na ordem em que foram executados, mesmo quando a literatura sugere outra. Para cada um, o texto diz o que o passo resolve, por que se executa e para que serve no trabalho; em seguida, descreve o que foi feito, com os dados, os nomes e os números daquele momento. A seção 2 traz os passos; a seção 3, o roteiro para repetir a análise; a seção 4, as considerações finais; e a seção 5, como citar a ferramenta. O Apêndice A lista todas as ações, uma a uma, e o Apêndice B traz o código R equivalente.',
      'The steps appear in the order in which they were taken, even when the literature suggests another. For each one, the text says what the step solves, why it is done and what it is for in the paper; it then describes what was done, with the data, the names and the numbers of that moment. Section 2 brings the steps; section 3, the script to repeat the analysis; section 4, the final remarks; and section 5, how to cite the tool. Appendix A lists every action, one by one, and Appendix B brings the equivalent R code.'))),
  )

  // --------------------------------------------------------------------- 2 Passos
  h1('passos', '2', t('Passos executados', 'Steps taken'))
  if (steps.length) {
    const g = w.grid({
      closed: true, caption: t('Síntese dos passos', 'Summary of the steps'), head: [t('Seção', 'Section'), t('Passo', 'Step'), t('Data e hora', 'Date and time'), t('Síntese', 'Summary')], left: [true, true, true, true],
      rows: w.lines().map((l) => [l.number, l.title, l.when, l.gist]),
    })
    body.push(p(plain(t(`Foram executados ${steps.length} passos. O ${g.label} os resume, e as seções seguintes detalham cada um.`, `${steps.length} steps were taken. ${g.label} summarizes them, and the following sections detail each one.`))), g)
  } else body.push(p(plain(t('Nenhum passo foi registrado ainda.', 'No step has been recorded yet.'))))
  /** Tabelas de correções feitas na base atual. */
  let corrections: string[] = []
  let modelFrame = ''
  steps.forEach((s, i) => {
    body.push({ kind: 'heading', level: 2, number: w.number(i), text: w.titles[i], id: `passo${i + 1}` })
    const intro = w.introOf(s)
    if (s.earlier === undefined) body.push(p(join([intro.solves, intro.why])), ...(intro.use.length ? [p(intro.use)] : []))
    else {
      const before = w.number(s.earlier)
      const same = s.section && steps[s.earlier].section?.snap === s.section.snap
      body.push(p(join([intro.solves, s.section
        ? plain(same
          ? t(`O motivo e a utilidade são os da seção ${before}; a consulta se repete com o mesmo modelo, depois de um novo cálculo.`, `The reason and the use are those of section ${before}; the view is repeated with the same model, after a new calculation.`)
          : t(`O motivo e a utilidade são os da seção ${before}; a consulta se repete porque o modelo, os dados ou as opções mudaram desde então.`, `The reason and the use are those of section ${before}; the view is repeated because the model, the data or the options have changed since then.`))
        : plain(t(`O motivo e a utilidade são os da seção ${before}.`, `The reason and the use are those of section ${before}.`))])))
    }
    const blocks = w.done(s, i)
    body.push(...blocks)
    if (s.topic === 'data') corrections = []
    if (s.topic === 'cells') corrections.push(blocks.find((b): b is Grid => b.kind === 'grid')!.label)
    if (s.state.active === end.active) modelFrame = blocks.find((b): b is Grid => b.kind === 'grid' && b.closed && /onstru/.test(b.head[0]))?.label ?? modelFrame
  })

  // -------------------------------------------------------------------- 3 Roteiro
  h1('roteiro', '3', t('Roteiro para repetir a análise', 'Script to repeat the analysis'))
  /** Só cálculos do modelo ativo entram no roteiro e nas considerações. */
  const mine = entries.filter((e): e is Extract<Entry, { snap: string }> => 'snap' in e && w.snap(e.snap)?.model.id === project.activeModel)
  const lastBoot = mine.findLast((e) => e.kind === 'bootstrap')
  const lastPred = mine.findLast((e) => e.kind === 'predict')
  const lastEstimate = mine.findLast((e) => e.kind === 'estimate')
  const lastSnap = mine.length ? w.snap(mine.at(-1)!.snap) : undefined
  const drawn = project.models.find((m) => m.id === project.activeModel)!
  const key = project.dataset && validate(drawn, project.dataset, (pt) => pt, project.settings).every((i) => i.level !== 'error') ? toEngine(drawn, project.dataset, project.settings).key : null
  /** Os números de um cálculo valem para a versão final? */
  const current = (s: Snapshot | undefined): boolean => !!s && s.input.key === key
  const stale = t(' Depois disso, o modelo, os dados ou as opções mudaram; esses números não valem para a versão final.', ' After that, the model, the data or the options changed; those numbers do not apply to the final version.')
  const b = lastBoot && w.boot(lastBoot.result)
  const r = lastPred && w.pred(lastPred.result)
  const script: string[] = []
  if (data) script.push(t(`importar a base ${quote(data.name)}, com ${n(data.rows)} casos e ${data.columns} colunas`, `import the data ${quote(data.name)}, with ${n(data.rows)} cases and ${data.columns} columns`))
  if (corrections.length) script.push(t(`aplicar as alterações de valores listadas ${w.where(corrections)}, na ordem em que aparecem`, `apply the value changes listed ${w.where(corrections)}, in the order in which they appear`))
  if (data) script.push(t(`informar os códigos de ausente: ${listCodes(data.codes, lang)}`, `enter the missing value codes: ${listCodes(data.codes, lang)}`))
  if (model?.constructs.length) script.push(t(`montar o modelo ${quote(model.name)}, com ${model.constructs.length} constructos e ${model.paths.length} caminhos${modelFrame ? `, conforme o ${modelFrame}` : ''}`, `build the model ${quote(model.name)}, with ${model.constructs.length} constructs and ${model.paths.length} paths${modelFrame ? `, as shown in ${modelFrame}` : ''}`))
  script.push(t(`usar as opções finais: ${w.settingsText(project.settings)}`, `use the final options: ${w.settingsText(project.settings)}`))
  if (lastEstimate) script.push(t('clicar em Calcular', 'click Calculate'))
  if (b) script.push(t(`rodar o bootstrapping com ${w.bootText(b)}`, `run bootstrapping with ${w.bootText(b)}`))
  if (r) script.push(t(`rodar o PLSpredict com ${w.predText(r)}`, `run PLSpredict with ${w.predText(r)}`))
  script.push(t('comparar os números com os das tabelas da seção 2', 'compare the numbers with those of the tables in section 2'))
  body.push(
    p(plain(t('Quem quiser chegar ao estado final da análise, sem passar pelas tentativas do caminho, pode seguir este roteiro:', 'Anyone who wants to reach the final state of the analysis, without going through the attempts along the way, can follow this script:'))),
    { kind: 'items', items: script.map((s, i) => plain(`${s}${i === script.length - 1 ? '.' : ';'}`)) },
    p(plain(t(
      `Com a mesma base, as mesmas opções e a mesma semente aleatória, os números se repetem. O modo mais simples de reabrir tudo é o arquivo do projeto (Exportar, Projeto completo), que guarda dados, desenho, resultados e este registro; na ferramenta, o botão Importar continua a análise de onde ela parou.`,
      `With the same data, the same options and the same random seed, the numbers repeat. The simplest way to reopen everything is the project file (Export, Whole project), which keeps data, drawing, results and this record; in the tool, the Import button continues the analysis where it stopped.`))),
  )

  // --------------------------------------------------------------- 4 Considerações
  h1('consideracoes', '4', t('Considerações finais', 'Final remarks'))
  const actions = entries.reduce((s, e) => s + (e.n ?? 1), 0)
  body.push(p(plain(t(
    `A análise passou por ${steps.length} passos e ${n(actions)} ações registradas, ${period}.${model && lastSnap ? ` O último cálculo consultado do modelo ${quote(model.name)} explica ${w.explained(lastSnap)}.${current(lastSnap) ? '' : stale}` : ''}`,
    `The analysis went through ${steps.length} steps and ${n(actions)} recorded actions, ${period}.${model && lastSnap ? ` The last calculation viewed for the model ${quote(model.name)} explains ${w.explained(lastSnap)}.${current(lastSnap) ? '' : stale}` : ''}`))))
  const bootSnap = lastBoot && w.snap(lastBoot.snap)
  if (b && bootSnap) {
    const [yes, no] = w.verdicts(bootSnap, b)
    const note = current(bootSnap) ? '' : stale
    body.push(p(plain(t(
      `No último bootstrapping, com ${n(b.samples)} subamostras, ${yes.length} de ${yes.length + no.length} caminhos foram significativos ao nível de ${b.alpha * 100}%.${note}`,
      `In the last bootstrapping, with ${n(b.samples)} subsamples, ${yes.length} of ${yes.length + no.length} paths were significant at the ${b.alpha * 100}% level.${note}`))))
  }
  body.push(p(plain(t(
    'Este registro descreve o que foi feito; não avalia se a ordem seguida foi a melhor nem substitui a interpretação dos resultados à luz da teoria, que cabe a quem assina o trabalho.',
    'This record describes what was done; it does not assess whether the order followed was the best, nor does it replace the interpretation of the results in light of theory, which is up to whoever signs the paper.'))))

  // --------------------------------------------------------------- 5 Como citar
  h1('citar', '5', t('Como citar esta ferramenta', 'How to cite this tool'))
  const access = (url: string) => t(` Disponível em: ${url}. Acesso em: ${w.accessed}.`, ` Available at: ${url}. Accessed on: ${w.accessed}.`)
  const toolRef: Rich = [
    { text: `${TOOL.author}. ` }, { text: toolName(t), bold: true }, { text: `. ${t('Versão', 'Version')} ${TOOL.version}. [S. l.], ${TOOL.year}.${access(TOOL.url)}` },
  ]
  const seminrUsed = entries.some((e) => e.kind === 'verify' || (e.kind === 'estimate' && e.engine !== 'core') || (e.kind === 'console' && !e.error)) || w.used.has('ray2026')
  body.push(
    p(plain(t(`Se os resultados forem usados em um trabalho, cite a ferramenta. Na lista de referências, conforme a NBR 6023:`, `If the results are used in a paper, cite the tool. In the reference list, following the Brazilian standard NBR 6023:`))),
    { kind: 'ref', text: toolRef },
    p(plain(t(`No texto, a chamada é (${TOOL.call}, ${TOOL.year}). Uma frase possível para a seção de método é:`, `In the text, the citation is (${TOOL.call}, ${TOOL.year}). A possible sentence for the method section is:`))),
    p(plain(t(
      `“Os dados foram analisados por modelagem de equações estruturais por mínimos quadrados parciais (PLS-SEM) no ${toolName(t)}, versão ${TOOL.version} (${TOOL.call}, ${TOOL.year})${b ? `, com ${w.bootText(b)}` : ''}.”`,
      `“The data were analyzed with partial least squares structural equation modeling (PLS-SEM) in ${toolName(t)}, version ${TOOL.version} (${TOOL.call}, ${TOOL.year})${b ? `, with ${w.bootText(b)}` : ''}.”`))),
    ...(seminrUsed ? [p(x(
      R`Como o pacote _seminr_ também foi usado ou citado, convém referenciá-lo ${cite(['ray2026'])}.`,
      R`As the _seminr_ package was also used or cited, it should be referenced too ${cite(['ray2026'])}.`))] : []),
  )

  // ------------------------------------------------------------------ Referências
  h1('referencias', undefined, t('Referências', 'References'))
  const entriesOf = sortRefs(w.used).map((k): [string, Rich] => {
    const { full, link } = references[k]
    return [full.replaceAll('**', ''), marked(full + (link && !full.includes('DOI') ? access(link) : ''))]
  })
  for (const [, text] of [...entriesOf, [flat(toolRef), toolRef] as [string, Rich]].sort((a, z) => a[0].localeCompare(z[0], 'pt'))) body.push({ kind: 'ref', text })

  // ------------------------------------------------------------------- Apêndices
  h1('apendiceA', undefined, t('Apêndice A – Registro cronológico completo', 'Appendix A – Complete chronological record'))
  if (entries.length) {
    const g = w.grid({
      closed: true, caption: t('Todas as ações registradas', 'All recorded actions'), head: [t('Nº', 'No.'), t('Data e hora', 'Date and time'), t('Onde', 'Where'), t('Ação', 'Action')], left: [true, true, true, true],
      rows: entries.map((e, i) => [String(i + 1), `${w.stamp(e.at)}${lang === 'pt' ? 'min' : ':'}${String(new Date(e.at).getSeconds()).padStart(2, '0')}${lang === 'pt' ? 's' : ''}`, 'place' in e ? e.place : '', describeEntry(e, lang)]),
    })
    body.push(p(plain(t(
      `O ${g.label} traz cada ação, inclusive os cliques, na ordem em que ocorreu. Repetições seguidas da mesma ação aparecem em uma só linha, com a contagem.`,
      `${g.label} shows every action, including clicks, in the order in which it took place. Consecutive repetitions of the same action appear in a single line, with the count.`))), g)
  }
  const finals = new Map<string, { s: Snapshot; b: BootstrapSummary | null }>()
  for (const e of entries) if ('snap' in e) {
    const s = w.snap(e.snap)
    if (s) finals.set(s.model.id, { s, b: e.kind === 'bootstrap' ? w.boot(e.result) : e.kind === 'section' && e.boot ? w.boot(e.boot) : (finals.get(s.model.id)?.s.input.key === s.input.key ? finals.get(s.model.id)!.b : null) })
  }
  h1('apendiceB', undefined, t('Apêndice B – Código R', 'Appendix B – R code'))
  if (finals.size)
    for (const { s, b: k } of finals.values())
      body.push(
        p(x(R`Código do pacote _seminr_ equivalente à última versão calculada do modelo ${quote(s.model.name)}:`, R`Code for the _seminr_ package equivalent to the last calculated version of the model ${quote(s.model.name)}:`)),
        { kind: 'code', text: rScript(s.input, { modelName: s.model.name, bootstrap: k }, t).trim() },
      )
  const freeCode = project.dataset && project.dataRuns ? dataScript(project.dataRuns, project.dataset, t) : ''
  if (freeCode) body.push(p(plain(t('Código das análises feitas só com os dados:', 'Code of the analyses done with the data only:'))), { kind: 'code', text: freeCode.trim() })
  if (!finals.size && !freeCode) body.push(p(plain(t('Nenhum modelo foi calculado até aqui.', 'No model has been calculated so far.'))))

  const text = body.map((q) => ('text' in q ? (typeof q.text === 'string' ? q.text : flat(q.text)) : q.kind === 'items' ? q.items.map(flat).join(' ') : q.kind === 'grid' ? [q.caption, ...q.head, ...q.rows.flat()].join(' ') : '')).join('\n')
  return {
    lang, ...cover, title: cover.title || t('Sumário executivo da análise', 'Executive summary of the analysis'), subtitle: t(`passos executados no projeto ${quote(project.name)}`, `steps taken in the project ${quote(project.name)}`),
    year: cover.year || String(now.getFullYear()),
    nature: t(
      `Relatório dos passos executados na modelagem de equações estruturais por mínimos quadrados parciais (PLS-SEM), gerado com a ferramenta ${toolName(t)}, versão ${TOOL.version}.`,
      `Report of the steps taken in partial least squares structural equation modeling (PLS-SEM), generated with the tool ${toolName(t)}, version ${TOOL.version}.`),
    abstract: plain(t(
      `Este documento registra, na ordem em que ocorreram, os passos da análise do projeto ${quote(project.name)}, feita por modelagem de equações estruturais por mínimos quadrados parciais (PLS-SEM) na ferramenta ${toolName(t)}. O objetivo é permitir que a análise seja repetida, conferida e relatada com precisão.${data ? ` A base ${quote(data.name)} tem ${n(data.rows)} casos e ${data.columns} colunas.` : ''}${model?.constructs.length ? ` O modelo final, ${quote(model.name)}, tem ${model.constructs.length} constructos e ${model.paths.length} caminhos.` : ''} Foram registrados ${steps.length} passos e ${n(actions)} ações ${period}. Para cada passo, o texto explica o que ele resolve, por que se executa e para que serve no trabalho, e mostra os dados, os nomes, as tabelas e as figuras daquele momento.${lastSnap && current(lastSnap) ? ` No último cálculo consultado, o modelo explica ${w.explained(lastSnap)}.` : ''}${b ? ` A significância foi testada por bootstrapping, com ${n(b.samples)} subamostras.` : ''} O documento traz ainda o roteiro para repetir a análise, a forma de citar a ferramenta, o registro completo das ações e o código R equivalente.`,
      `This document records, in the order in which they took place, the steps of the analysis of the project ${quote(project.name)}, carried out with partial least squares structural equation modeling (PLS-SEM) in the tool ${toolName(t)}. The aim is to allow the analysis to be repeated, checked and reported precisely.${data ? ` The data ${quote(data.name)} have ${n(data.rows)} cases and ${data.columns} columns.` : ''}${model?.constructs.length ? ` The final model, ${quote(model.name)}, has ${model.constructs.length} constructs and ${model.paths.length} paths.` : ''} ${steps.length} steps and ${n(actions)} actions were recorded ${period}. For each step, the text explains what it solves, why it is done and what it is for in the paper, and shows the data, the names, the tables and the figures of that moment.${lastSnap && current(lastSnap) ? ` In the last calculation viewed, the model explains ${w.explained(lastSnap)}.` : ''}${b ? ` Significance was tested with bootstrapping, with ${n(b.samples)} subsamples.` : ''} The document also brings the script to repeat the analysis, how to cite the tool, the complete record of actions and the equivalent R code.`)),
    keywords: [t('modelagem de equações estruturais', 'structural equation modeling'), t('mínimos quadrados parciais', 'partial least squares'), 'PLS-SEM', t('reprodutibilidade', 'reproducibility')],
    acronyms: acronyms(lang).filter(([k]) => new RegExp(`(^|[^\\p{L}\\p{N}])${k}(?![\\p{L}\\p{N}])`, 'u').test(text)),
    body,
  }
}

const acronyms = (lang: Lang): [string, string][] =>
  lang === 'pt'
    ? [
        ['AVE', 'Variância média extraída (average variance extracted)'], ['CSV', 'Valores separados por vírgula (comma-separated values)'], ['DP', 'Desvio-padrão'],
        ['HTMT', 'Razão heterotrait-monotrait das correlações'], ['IC', 'Intervalo de confiança'], ['LM', 'Modelo de regressão linear (linear model)'],
        ['MAE', 'Erro absoluto médio (mean absolute error)'], ['PLS', 'Mínimos quadrados parciais (partial least squares)'], ['PLS-SEM', 'Modelagem de equações estruturais por mínimos quadrados parciais'],
        ['RMSE', 'Raiz do erro quadrático médio (root mean square error)'], ['VAF', 'Parcela da variância explicada pela mediação (variance accounted for)'], ['VIF', 'Fator de inflação da variância (variance inflation factor)'],
      ]
    : [
        ['AVE', 'Average variance extracted'], ['CI', 'Confidence interval'], ['CSV', 'Comma-separated values'], ['HTMT', 'Heterotrait-monotrait ratio of correlations'], ['LM', 'Linear regression model'],
        ['MAE', 'Mean absolute error'], ['PLS', 'Partial least squares'], ['PLS-SEM', 'Partial least squares structural equation modeling'], ['RMSE', 'Root mean square error'], ['SD', 'Standard deviation'],
        ['VAF', 'Variance accounted for'], ['VIF', 'Variance inflation factor'],
      ]
