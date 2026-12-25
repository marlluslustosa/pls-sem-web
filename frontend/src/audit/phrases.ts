import { preparedText } from '../data/prepare.ts'
import { definitionOf, type AnalysisId } from '../analyses/index.ts'
import type { FileKind, Entry, How, JobName } from './log.ts'
import { isDataAnalysis } from '../stats/compute.ts'
import { dataDefinition } from '../stats/index.ts'
import { formatNumber, translator, type Lang, type T } from '../i18n.ts'
import type { EngineId } from '../engines/types.ts'
import { engineLabel } from '../report/names.ts'

/** Valor como o usuário vê: vírgula decimal, "vazio" para ausente. */
export function shown(v: number | string | null, lang: Lang): string {
  if (v === null) return lang === 'pt' ? 'vazio' : 'empty'
  if (typeof v === 'string') return v
  return formatNumber(v, lang, Number.isInteger(v) ? 0 : 3)
}
export const listCodes = (c: number[], lang: Lang): string => (c.length ? c.map((v) => shown(v, lang)).join(', ') : lang === 'pt' ? 'nenhum' : 'none')
export const quote = (s: string): string => `“${s}”`

export const howText = (how: How, name: string, t: T): string =>
  ({
    new: t(`Projeto ${quote(name)} criado`, `Project ${quote(name)} created`),
    example: t(`Exemplo ${quote(name)} aberto como projeto novo`, `Example ${quote(name)} opened as a new project`),
    tutorial: t(`Tutorial guiado iniciado, com o projeto ${quote(name)}`, `Guided tutorial started, with the project ${quote(name)}`),
    file: t(`Projeto ${quote(name)} importado de um arquivo .plsweb`, `Project ${quote(name)} imported from a .plsweb file`),
    copy: t(`Projeto importado de um arquivo .plsweb como cópia, com o nome ${quote(name)}`, `Project imported from a .plsweb file as a copy, named ${quote(name)}`),
    list: t(`Projeto ${quote(name)} reaberto a partir de Meus projetos`, `Project ${quote(name)} reopened from My projects`),
    r: t(`Projeto ${quote(name)} criado a partir de um modelo trazido do R`, `Project ${quote(name)} created from a model brought from R`),
    first: t(`Projeto ${quote(name)}, anterior ao registro de passos`, `Project ${quote(name)}, older than the step log`),
  })[how]

export const jobName = (j: JobName, t: T): string => ({ estimate: t('Algoritmo PLS-SEM', 'PLS-SEM algorithm'), bootstrap: 'Bootstrapping', predict: 'PLSpredict' } as Partial<Record<JobName, string>>)[j] ?? (isDataAnalysis(j) ? dataDefinition(j, t).name : definitionOf(j as AnalysisId, t).name)
export const modeName = (m: 'A' | 'B', t: T): string => (m === 'A' ? t('reflexivo', 'reflective') : t('formativo', 'formative'))
export const fileName = (k: FileKind, t: T): string =>
  ({
    xlsx: t('Relatório em Excel', 'Report in Excel'), html: t('Relatório em HTML', 'Report in HTML'), docx: t('Relatório em Word', 'Report in Word'),
    tex: t('Relatório em LaTeX', 'Report in LaTeX'), csv: t('Tabelas em CSV', 'Tables in CSV'), json: t('Tabelas em JSON', 'Tables in JSON'), replication: t('Pacote de replicação', 'Replication package'), scores: t('Escores dos constructos em CSV', 'Construct scores in CSV'),
    svg: t('Figura do modelo em SVG', 'Model figure in SVG'), png: t('Figura do modelo em PNG', 'Model figure in PNG'), project: t('Projeto completo', 'Whole project'),
    rscript: t('Código R', 'R code'), rdata: t('Dados para o código R', 'Data for the R code'),
    'steps-pdf': t('Passos da execução em PDF', 'Execution steps in PDF'), 'steps-odt': t('Passos da execução em ODT', 'Execution steps in ODT'),
  })[k]
export function settingName(key: string, t: T): string {
  return (
    ({
      estimation: t('Tipo de estimação', 'Estimation type'), scheme: t('Esquema de ponderação', 'Weighting scheme'), missing: t('Valores ausentes', 'Missing values'),
      weights: t('Pesos amostrais', 'Sampling weights'),
      maxIterations: t('Máximo de iterações', 'Maximum iterations'), stopCriterion: t('Critério de parada', 'Stop criterion'),
    }) as Record<string, string>
  )[key] ?? key
}
export const estimationName = (v: string, t: T): string => ({
  plsc: t('PLS consistente (PLSc)', 'consistent PLS (PLSc)'),
  ordinal: t('PLS consistente para itens ordinais (ordPLSc)', 'consistent PLS for ordinal items (ordPLSc)'),
  robust: t('PLS robusto, com correlações de Spearman', 'robust PLS, with Spearman correlations'),
  gsca: t('análise de componentes estruturada generalizada (GSCA)', 'generalized structured component analysis (GSCA)'),
  pca: t('componentes principais', 'principal components'),
  sum: t('soma dos itens', 'sum of the items'),
}[v] ?? t('PLS-SEM padrão', 'standard PLS-SEM'))

export function settingValue(key: string, v: string | number | undefined, t: T): string {
  if (key === 'weights') return v ? quote(String(v)) : t('nenhum', 'none')
  if (key === 'estimation') return estimationName(String(v), t)
  if (key === 'scheme') return v === 'path' ? t('caminhos', 'path') : v === 'centroid' ? t('centroide', 'centroid') : t('fatorial', 'factor')
  if (key === 'missing') return v === 'mean' ? t('substituição pela média', 'mean replacement') : t('exclusão do caso inteiro', 'casewise deletion')
  if (key === 'stopCriterion') return `10⁻${[...String(v)].map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)] ?? d).join('')}`
  return String(v)
}
export const intervalName = (i: 'bc' | 'bca' | undefined, t: T): string =>
  i === 'bca' ? t('intervalo corrigido e acelerado (BCa)', 'bias-corrected and accelerated (BCa) interval') : i === 'bc' ? t('intervalo com correção de viés (BC)', 'bias-corrected (BC) interval') : t('intervalo percentil', 'percentile interval')
export const engineName = engineLabel
/** Motor e versão. Nos motores em R, a versão já traz o nome do pacote. */
export const engineFull = (e: EngineId, version: string, t: T): string =>
  `${engineLabel(e, t)}, ${e === 'core' ? `${t('versão', 'version')} ${version}` : version}`

type Of<K extends Entry['kind']> = Extract<Entry, { kind: K }>
/** Uma frase por ação. O tipo obriga a tratar todas: nenhuma some do documento. */
const phrase: { [K in Entry['kind']]: (e: Of<K>, t: T, lang: Lang) => string } = {
  open: (e, t) => howText(e.how, e.name, t),
  resume: (e, t) => t(`Página recarregada ou reaberta${e.n ? `, ${e.n} vezes` : ''}; o trabalho continuou de onde estava`, `Page reloaded or reopened${e.n ? `, ${e.n} times` : ''}; the work continued where it was`),
  'project-name': (e, t) => t(`Projeto ${quote(e.before)} renomeado para ${quote(e.after)}`, `Project ${quote(e.before)} renamed to ${quote(e.after)}`),
  data: (e, t) => e.replaced
    ? t(`Dados ${quote(e.replaced)} substituídos por ${quote(e.name)}: ${e.rows} casos e ${e.columns} colunas`, `Data ${quote(e.replaced)} replaced by ${quote(e.name)}: ${e.rows} cases and ${e.columns} columns`)
    : t(`Dados ${quote(e.name)} importados: ${e.rows} casos e ${e.columns} colunas`, `Data ${quote(e.name)} imported: ${e.rows} cases and ${e.columns} columns`),
  column: (e, t) => t(`Coluna ${quote(e.name)} acrescentada aos dados, a partir de ${jobName(e.from, t)}`, `Column ${quote(e.name)} added to the data, from ${jobName(e.from, t)}`),
  codes: (e, t, lang) => t(`Códigos de ausente alterados de ${listCodes(e.before, lang)} para ${listCodes(e.after, lang)}`, `Missing value codes changed from ${listCodes(e.before, lang)} to ${listCodes(e.after, lang)}`),
  prepare: (e, t) => (e.undone ? `${t('Desfeito', 'Undone')}: ${preparedText(e.what, t)}` : preparedText(e.what, t)),
  cell: (e, t, lang) => t(`${e.column}, caso ${e.row}: ${shown(e.before, lang)} trocado por ${shown(e.after, lang)}`, `${e.column}, case ${e.row}: ${shown(e.before, lang)} changed to ${shown(e.after, lang)}`),
  explore: (e, t) => t(`Estatísticas descritivas de ${quote(e.name)} consultadas`, `Descriptive statistics of ${quote(e.name)} viewed`),
  model: (e, t) => ({
    add: t(`Modelo ${quote(e.name)} criado`, `Model ${quote(e.name)} created`),
    copy: t(`Modelo ${quote(e.name)} criado como cópia de ${quote(e.from ?? '')}`, `Model ${quote(e.name)} created as a copy of ${quote(e.from ?? '')}`),
    remove: t(`Modelo ${quote(e.name)} excluído`, `Model ${quote(e.name)} deleted`),
    select: t(`Modelo ${quote(e.name)} aberto`, `Model ${quote(e.name)} opened`),
  })[e.what],
  'model-name': (e, t) => t(`Modelo ${quote(e.before)} renomeado para ${quote(e.after)}`, `Model ${quote(e.before)} renamed to ${quote(e.after)}`),
  construct: (e, t) => e.what === 'add'
    ? t(`Constructo ${e.name} (${modeName(e.mode, t)}) criado${e.items.length ? ` com ${e.items.join(', ')}` : ', ainda sem indicadores'}`, `Construct ${e.name} (${modeName(e.mode, t)}) created${e.items.length ? ` with ${e.items.join(', ')}` : ', with no indicators yet'}`)
    : t(`Constructo ${e.name} excluído`, `Construct ${e.name} deleted`),
  'construct-name': (e, t) => t(`Constructo ${e.before} renomeado para ${e.after}`, `Construct ${e.before} renamed to ${e.after}`),
  mode: (e, t) => t(`Mensuração de ${e.name} alterada para ${modeName(e.mode, t)}`, `Measurement of ${e.name} changed to ${modeName(e.mode, t)}`),
  items: (e, t) => [
    e.added.length ? t(`Inclusão de ${e.added.join(', ')} em ${e.name}`, `Adding ${e.added.join(', ')} to ${e.name}`) : '',
    e.removed.length ? t(`Retirada de ${e.removed.join(', ')} de ${e.name}`, `Removing ${e.removed.join(', ')} from ${e.name}`) : '',
  ].filter(Boolean).join('; '),
  dimensions: (e, t) => !e.dimensions
    ? t(`${e.name} voltou a ser medido por indicadores`, `${e.name} went back to being measured by indicators`)
    : e.dimensions.length
      ? t(`${e.name} medido pelos constructos ${e.dimensions.join(', ')}, como suas dimensões`, `${e.name} measured by the constructs ${e.dimensions.join(', ')}, as its dimensions`)
      : t(`${e.name} definido como constructo de ordem superior, ainda sem dimensões`, `${e.name} set as a higher-order construct, with no dimensions yet`),
  path: (e, t) => e.what === 'add' ? t(`Caminho ${e.from} → ${e.to} ligado`, `Path ${e.from} → ${e.to} linked`) : t(`Caminho ${e.from} → ${e.to} excluído`, `Path ${e.from} → ${e.to} deleted`),
  moderation: (e, t) => e.what === 'add'
    ? t(`Moderação de ${e.moderator} sobre ${e.from} → ${e.to} criada`, `Moderation of ${e.moderator} on ${e.from} → ${e.to} created`)
    : t(`Moderação de ${e.moderator} sobre ${e.from} → ${e.to} excluída`, `Moderation of ${e.moderator} on ${e.from} → ${e.to} deleted`),
  refused: (e, t) => `${t(`Ligação ${e.from} → ${e.to} recusada pela ferramenta`, `Link ${e.from} → ${e.to} refused by the tool`)}: ${e.reason === 'cycle' ? t('criaria um ciclo', 'it would create a cycle') : e.reason === 'dimension' ? t('um dos constructos é dimensão de outro', 'one of the constructs is a dimension of another') : t('já existia', 'it already existed')}`,
  layout: (e, t) => t(`Posição dos elementos do desenho ajustada${e.n ? ` (${e.n} vezes)` : ''}`, `Position of the drawing elements adjusted${e.n ? ` (${e.n} times)` : ''}`),
  look: (e, t) => ({
    hide: t(`Indicadores de ${e.name} ocultados`, `Indicators of ${e.name} hidden`), show: t(`Indicadores de ${e.name} mostrados`, `Indicators of ${e.name} shown`),
    left: t(`Indicadores de ${e.name} passados para a esquerda`, `Indicators of ${e.name} moved to the left`), right: t(`Indicadores de ${e.name} passados para a direita`, `Indicators of ${e.name} moved to the right`),
    top: t(`Indicadores de ${e.name} passados para cima`, `Indicators of ${e.name} moved above`), bottom: t(`Indicadores de ${e.name} passados para baixo`, `Indicators of ${e.name} moved below`),
  })[e.what],
  note: (e, t) => ({
    add: !e.text ? t('Nota em branco criada no desenho', 'Blank note created on the drawing') : t(`Nota ${quote(e.text)} escrita no desenho`, `Note ${quote(e.text)} written on the drawing`),
    edit: t(`Nota alterada para ${quote(e.text)}`, `Note changed to ${quote(e.text)}`),
    remove: t(`Nota ${quote(e.text)} excluída`, `Note ${quote(e.text)} deleted`),
  })[e.what],
  setting: (e, t) => t(`${settingName(e.key, t)}: de ${settingValue(e.key, e.before, t)} para ${settingValue(e.key, e.after, t)}`, `${settingName(e.key, t)}: from ${settingValue(e.key, e.before, t)} to ${settingValue(e.key, e.after, t)}`),
  engine: (e, t) => t(`Motor de cálculo: ${engineLabel(e.engine, t)}`, `Calculation engine: ${engineLabel(e.engine, t)}`),
  estimate: (e, t) => t(`Modelo estimado com ${engineFull(e.engine, e.version, t)}`, `Model estimated with ${engineFull(e.engine, e.version, t)}`),
  bootstrap: (_e, t) => t('Bootstrapping concluído', 'Bootstrapping finished'),
  predict: (_e, t) => t('PLSpredict concluído', 'PLSpredict finished'),
  'data-analysis': (e, t) => t(`${e.title}: concluído`, `${e.title}: finished`),
  analysis: (e, t) => t(`${jobName(e.id, t)}: concluído`, `${jobName(e.id, t)}: finished`),
  stopped: (e, t) => `${jobName(e.job, t)}: ${e.reason === 'cancel' ? t('cancelado antes do fim', 'cancelled before the end') : e.reason === 'reload' ? t('interrompido pela recarga da página e reiniciado com as mesmas opções', 'interrupted by a page reload and restarted with the same options') : t(`não concluído. ${e.detail}`, `not finished. ${e.detail}`)}`,
  section: (e, t) => t(`Relatório, ${quote(e.title)} consultado`, `Report, ${quote(e.title)} viewed`),
  file: (e, t) => t(`${fileName(e.what, t)}: arquivo ${quote(e.name)} gerado`, `${fileName(e.what, t)}: file ${quote(e.name)} generated`),
  copy: (e, t) => e.what === 'table' ? t(`Tabela ${quote(e.title)} copiada`, `Table ${quote(e.title)} copied`) : t(`Código R do modelo ${quote(e.title)} copiado`, `R code of the model ${quote(e.title)} copied`),
  console: (e, t) => e.error ? t('Código R executado no console, com erro', 'R code run in the console, with an error') : t('Código R executado no console', 'R code run in the console'),
  verify: (e, t) => t(`Resultados conferidos com ${e.version}: ${e.same ? 'coincidem' : 'há diferenças'}`, `Results checked against ${e.version}: ${e.same ? 'they match' : 'there are differences'}`),
  click: (e, t) => t(`Clique em ${quote(e.label)}${e.n ? ` (${e.n} vezes)` : ''}`, `Click on ${quote(e.label)}${e.n ? ` (${e.n} times)` : ''}`),
  key: (e, t) => t(`Tecla ${e.label}${e.n ? ` (${e.n} vezes)` : ''}`, `Key ${e.label}${e.n ? ` (${e.n} times)` : ''}`),
  rejected: (e, t) => `${t(`${quote(e.value)} não aceito em ${quote(e.label)}`, `${quote(e.value)} not accepted in ${quote(e.label)}`)}: ${{
    number: t('não é um número', 'it is not a number'), name: t('não há constructo com esse nome', 'there is no construct with that name'), format: t('fora do formato ORIGEM -> DESTINO', 'not in the SOURCE -> TARGET format'),
  }[e.reason]}`,
  field: (e, t) => !e.value ? t(`${quote(e.label)} deixado em branco`, `${quote(e.label)} left blank`) : t(`${quote(e.label)} preenchido com ${quote(e.value)}`, `${quote(e.label)} filled with ${quote(e.value)}`),
}

export function describeEntry(e: Entry, lang: Lang): string {
  const t = translator(lang)
  // Um projeto salvo por uma versão mais nova pode trazer uma ação que esta não conhece.
  const f = phrase[e.kind] as ((e: Entry, t: T, lang: Lang) => string) | undefined
  const text = f ? f(e, t, lang) : e.kind
  return e.via === 'undo' ? `${t('Desfazer', 'Undo')}: ${text}` : e.via === 'redo' ? `${t('Refazer', 'Redo')}: ${text}` : text
}
