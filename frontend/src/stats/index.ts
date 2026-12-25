import type { T } from '../i18n.ts'
import type { NumberField } from '../analyses/index.ts'
import { matrixNotice } from '../data/matrix.ts'
import type { Dataset } from '../model/types.ts'
import type { Missing, Section } from '../report/types.ts'
import { dataKey, levelsOf } from './columns.ts'
import { isDataAnalysis, type DataAnalysisId, type DataOptionsOf, type DataResultOf, type DataRun } from './compute.ts'
import { general } from './general.ts'
import { inspectScript, inspectSection } from './inspect.report.ts'
import { processName, processScript, processSection } from './process.report.ts'
import { familyName, regressionScript, regressionSection } from './regression.report.ts'
import { familyOf, MAX_LEVELS } from './regression.ts'
import type { DataOptions } from './types.ts'

/** Um lugar que a janela pede para preencher com colunas dos dados. */
export interface Role {
  key: string
  label: string
  hint: string
  /** `cluster` são muitos grupos com várias pessoas em cada um, como turmas. */
  kind: 'number' | 'category' | 'any' | 'cluster'
  min: number
  max: number
  /** Fica recolhido em Mais opções. */
  more?: boolean
}
export interface Choice {
  key: string
  label: string
  hint?: string
  options: { value: string; label: string }[]
  /** Fica à vista, fora de Mais opções, quando as colunas escolhidas pedem a decisão. */
  when?(o: DataOptions): boolean
}
/** Agrupa as perguntas na janela Outras análises. */
export type Theme = 'prepare' | 'groups' | 'relations' | 'network' | 'time' | 'measure'
export interface Definition<O, R> {
  theme: Theme
  name: string
  question: string
  lead: string
  roles: Role[]
  defaults: O
  /** Guarda de que constructo do modelo aberto é cada coluna. */
  blocks?: boolean
  /** Primeira escolha, a partir dos indicadores do modelo aberto. */
  start?(items: string[]): DataOptions['roles']
  fields: NumberField[]
  choices?: Choice[]
  /** Papéis cujas colunas de poucos números podem ser lidas como categorias. */
  categories?: string[]
  /** O que vai ser feito com as colunas escolhidas, ou por que não dá. */
  plan?(o: DataOptions, d: Dataset): { text: string; blocked?: boolean } | null
  title(o: DataOptions): string
  sections(r: R): Section[]
  script(r: R, o: DataOptions, all: string): string
}
const seed = (t: T): NumberField => ({ key: 'seed', label: t('Semente aleatória', 'Random seed'), min: 1, max: 2e9, hint: t('A mesma semente repete exatamente o mesmo resultado.', 'The same seed reproduces exactly the same result.') })

export function describeData(t: T): { [K in DataAnalysisId]: Definition<DataOptionsOf<K>, DataResultOf<K>> } {
  return {
    ...general(t),
    inspect: {
      theme: 'prepare',
      name: t('Exame dos dados', 'Data check'),
      question: t('Há algo estranho nos meus dados?', 'Is there anything odd in my data?'),
      lead: t('Respostas em branco, distribuições tortas, casos distantes e quem marcou tudo igual, de uma vez.', 'Blank answers, skewed distributions, distant cases and who gave the same answer to everything, at once.'),
      roles: [{ key: 'columns', label: t('Colunas a examinar', 'Columns to check'), hint: t('Escolha as perguntas do questionário. Deixe de fora idade, renda e códigos.', 'Choose the questions of the questionnaire. Leave out age, income and codes.'), kind: 'number', min: 1, max: 60 }],
      defaults: { roles: {} },
      start: (items) => ({ columns: items }),
      fields: [],
      title: (o) => { const c = o.roles.columns ?? []; return t(`Exame dos dados: ${c.length === 1 ? c[0] : `${c.length} colunas`}`, `Data check: ${c.length === 1 ? c[0] : `${c.length} columns`}`) },
      sections: (r) => [inspectSection(r, t)],
      script: (r, _o, all) => inspectScript(r, t, all),
    },
    regression: {
      theme: 'relations',
      name: t('Regressão', 'Regression'),
      question: t('O que explica este resultado?', 'What explains this outcome?'),
      lead: t('Escolha o resultado e o que pode explicá-lo. A ferramenta escolhe o tipo de regressão pelos seus dados.', 'Choose the outcome and what may explain it. The tool chooses the type of regression from your data.'),
      roles: [
        { key: 'outcome', label: t('Resultado que você quer explicar', 'Outcome you want to explain'), hint: '', kind: 'any', min: 1, max: 1 },
        { key: 'predictors', label: t('O que pode explicá-lo', 'What may explain it'), hint: '', kind: 'any', min: 1, max: 40 },
        { key: 'controls', label: t('Controles', 'Controls'), hint: t('Entram antes, para mostrar o que as outras variáveis acrescentam a eles. Exemplo: idade e renda.', 'They enter first, to show what the other variables add to them. Example: age and income.'), kind: 'any', min: 0, max: 40, more: true },
      ],
      defaults: { roles: {}, type: 'auto', samples: 0, seed: 123 },
      categories: ['predictors', 'controls'],
      choices: [{
        key: 'type', label: t('Como ler o resultado', 'How to read the outcome'),
        options: [
          { value: 'auto', label: t('Decidir pelos dados (recomendado)', 'Decide from the data (recommended)') },
          { value: 'ordinal', label: t('Respostas em ordem, de pouco a muito', 'Ordered answers, from little to much') },
          { value: 'multinomial', label: t('Categorias sem ordem', 'Categories without order') },
          { value: 'count', label: t('Contagem: quantas vezes', 'Count: how many times') },
        ],
      }],
      fields: [
        { key: 'samples', label: t('Subamostras de bootstrapping', 'Bootstrapping subsamples'), min: 0, max: 10000, step: 100, hint: t('0 usa as fórmulas, que bastam na maioria dos casos. Com 1.000, vêm também as faixas por reamostragem.', '0 uses the formulas, enough in most cases. With 1,000, the resampling ranges also come.') },
        seed(t),
      ],
      plan(o, d) {
        const c = d.columns.find((x) => x.name === o.roles.outcome?.[0])
        if (!c) return null
        const levels = levelsOf(d, c)
        if (levels.length < 2) return { text: t('Esta coluna tem sempre o mesmo valor; não há o que explicar.', 'This column always has the same value; there is nothing to explain.'), blocked: true }
        const f = familyOf(o.type as 'auto', c.kind === 'text' ? levels : undefined, levels.length)
        if ((f === 'ordinal' || f === 'multinomial') && levels.length > MAX_LEVELS) return { text: t(`Esta coluna tem ${levels.length} categorias. A regressão aceita até ${MAX_LEVELS}; junte algumas ou escolha outro resultado.`, `This column has ${levels.length} categories. The regression takes up to ${MAX_LEVELS}; merge some or choose another outcome.`), blocked: true }
        if (f === 'poisson' && levels.some((v) => Number(v) < 0 || !Number.isInteger(Number(v)))) return { text: t('Uma contagem só tem números inteiros a partir de zero.', 'A count only has whole numbers from zero up.'), blocked: true }
        const why = f === 'logistic' ? t('o resultado tem duas categorias', 'the outcome has two categories') : f === 'linear' ? t('o resultado é um número', 'the outcome is a number') : f === 'poisson' ? t('o resultado é uma contagem', 'the outcome is a count') : f === 'ordinal' ? t('as respostas têm ordem', 'the answers are ordered') : t('o resultado tem várias categorias', 'the outcome has several categories')
        return { text: t(`Será usada a ${familyName(f, t)}, porque ${why}.`, `The ${familyName(f, t)} will be used, because ${why}.`) }
      },
      title: (o) => t(`Regressão: ${o.roles.outcome?.[0] ?? ''}`, `Regression: ${o.roles.outcome?.[0] ?? ''}`),
      sections: (r) => [regressionSection(r, t)],
      script: (r, o, all) => regressionScript(r, o as never, t, all),
    },
    process: {
      theme: 'relations',
      name: t('Mediação e moderação', 'Mediation and moderation'),
      question: t('Por que caminho, ou para quem, X afeta Y?', 'Through which path, or for whom, does X affect Y?'),
      lead: t('Mediador: o caminho pelo qual o efeito passa. Moderador: quem deixa o efeito mais forte ou mais fraco.', 'Mediator: the path the effect goes through. Moderator: what makes the effect stronger or weaker.'),
      roles: [
        { key: 'predictor', label: t('Causa (X)', 'Cause (X)'), hint: '', kind: 'any', min: 1, max: 1 },
        { key: 'outcome', label: t('Resultado (Y)', 'Outcome (Y)'), hint: '', kind: 'number', min: 1, max: 1 },
        { key: 'mediators', label: t('Mediadores', 'Mediators'), hint: t('Deixe em branco se não houver. Até quatro.', 'Leave blank if there is none. Up to four.'), kind: 'number', min: 0, max: 4 },
        { key: 'moderator', label: t('Moderador', 'Moderator'), hint: t('Deixe em branco se não houver.', 'Leave blank if there is none.'), kind: 'any', min: 0, max: 1 },
        { key: 'controls', label: t('Controles', 'Controls'), hint: t('Variáveis que também podem afetar o resultado. Exemplo: idade e renda.', 'Variables that may also affect the outcome. Example: age and income.'), kind: 'any', min: 0, max: 20, more: true },
      ],
      defaults: { roles: {}, order: 'parallel', where: 'first', samples: 5000, seed: 123 },
      categories: ['controls'],
      choices: [
        {
          key: 'order', label: t('Como os mediadores se ligam', 'How the mediators connect'), when: (o) => (o.roles.mediators ?? []).length > 1,
          options: [
            { value: 'parallel', label: t('Lado a lado: cada um é um caminho', 'Side by side: each one is a path') },
            { value: 'serial', label: t('Em sequência: um leva ao outro, na ordem marcada', 'In sequence: one leads to the next, in the order checked') },
          ],
        },
        {
          key: 'where', label: t('O que o moderador muda', 'What the moderator changes'), when: (o) => !!o.roles.mediators?.length && !!o.roles.moderator?.length,
          options: [
            { value: 'first', label: t('O efeito da causa no mediador', 'The effect of the cause on the mediator') },
            { value: 'second', label: t('O efeito do mediador no resultado', 'The effect of the mediator on the outcome') },
            { value: 'direct', label: t('O efeito direto da causa no resultado', 'The direct effect of the cause on the outcome') },
          ],
        },
      ],
      fields: [{ key: 'samples', label: t('Subamostras de bootstrapping', 'Bootstrapping subsamples'), min: 100, max: 20000, step: 1000, hint: t('Dão a faixa de 95% dos efeitos indiretos.', 'They give the 95% range of the indirect effects.') }, seed(t)],
      plan(o, d) {
        const [x, y, w] = [o.roles.predictor?.[0], o.roles.outcome?.[0], o.roles.moderator?.[0]]
        const m = o.roles.mediators ?? []
        if (!x || !y) return null
        if (!m.length && !w) return { text: t('Agora marque um mediador, um moderador ou os dois.', 'Now check a mediator, a moderator or both.'), blocked: true }
        if (w && d.matrix) return { text: t('Os casos vieram de uma matriz de correlação, que não traz a informação da moderação. Tire o moderador ou importe os dados originais.', 'The cases came from a correlation matrix, which does not carry the information about moderation. Remove the moderator or import the original data.'), blocked: true }
        const count = (name: string) => { const c = d.columns.find((k) => k.name === name)!; return { text: c.kind === 'text', n: levelsOf(d, c).length } }
        const binary = [y, ...m].find((k) => count(k).n <= 2)
        if (binary) return { text: t(`${binary} tem só duas respostas, e esta análise pede números no resultado e nos mediadores. Para explicar duas categorias, use a Regressão.`, `${binary} has only two answers, and this analysis needs numbers in the outcome and the mediators. To explain two categories, use Regression.`), blocked: true }
        const many = [x, ...(w ? [w] : [])].find((k) => count(k).text && count(k).n > 2)
        if (many) return { text: t(`${many} tem mais de duas categorias. Aqui a causa e o moderador precisam ser números ou ter duas categorias.`, `${many} has more than two categories. Here the cause and the moderator must be numbers or have two categories.`), blocked: true }
        const paths = !m.length ? `${x} → ${y}` : o.order === 'serial' && m.length > 1 ? [x, ...m, y].join(' → ') : m.map((k) => `${x} → ${k} → ${y}`).join('; ')
        const [a, b] = !m.length || o.where === 'direct' ? [x, y] : o.where === 'first' ? [x, o.order === 'serial' ? m[0] : m.join(', ')] : [o.order === 'serial' ? m.at(-1)! : m.join(', '), y]
        return { text: `${processName(m.length, !!w, t)}: ${paths}.${w ? ` ${t(`${w} pode mudar o efeito de ${a} em ${b}.`, `${w} may change the effect of ${a} on ${b}.`)}` : ''}` }
      },
      title: (o) => `${processName((o.roles.mediators ?? []).length, !!o.roles.moderator?.length, t)}: ${o.roles.predictor?.[0] ?? ''} → ${o.roles.outcome?.[0] ?? ''}`,
      sections: (r) => [processSection(r, t)],
      script: (r, o, all) => processScript(r, o as never, t, all),
    },
  }
}
/** Definição de uma análise, sem o tipo específico, para quem trata todas do mesmo jeito. */
export const dataDefinition = (id: DataAnalysisId, t: T) => describeData(t)[id] as unknown as Definition<DataOptions, unknown>

export const runSection = (uid: string, i = 0) => `data:${uid}${i ? `:${i}` : ''}`
/** Partes do relatório que vêm só dos dados. Não dependem do desenho. */
export function dataReport(runs: DataRun[], d: Dataset | null, t: T): { sections: Section[]; missing: Missing[] } {
  const sections: Section[] = []
  const missing: Missing[] = []
  for (const run of runs) {
    // Uma análise de versão futura fica guardada, mas não aparece.
    if (!isDataAnalysis(run.id)) continue
    const definition = dataDefinition(run.id, t)
    const stale = () => missing.push({ id: runSection(run.uid), group: 'data', title: definition.title(run.options), needs: run.id as DataAnalysisId, stale: true, run: run.uid })
    if (!d || dataKey(d, run.id, run.options) !== run.key) stale()
    else
      try {
        sections.push(...definition.sections(run.value).map((s, i) => ({ ...s, ...(d.matrix ? { advice: [...s.advice, matrixNotice(t)] } : {}), id: runSection(run.uid, i), run: run.uid })))
      } catch {
        stale()
      }
  }
  return { sections, missing }
}
export const allName = (t: T) => ({ object: t('todos', 'alldata'), file: t('dados_completos.csv', 'all_data.csv') })
/** Script R de todas as análises só com os dados. */
export function dataScript(runs: DataRun[], d: Dataset, t: T): string {
  const { object, file } = allName(t)
  const parts = runs.filter((r) => isDataAnalysis(r.id) && r.key === dataKey(d, r.id, r.options)).map((r) => dataDefinition(r.id as DataAnalysisId, t).script(r.value, r.options, object))
  return parts.length ? `# ${t('Análises só com os dados. Deixe o arquivo na mesma pasta deste script.', 'Analyses with the data only. Keep the file in the same folder as this script.')}
${object} <- read.csv("${file}", check.names = FALSE, na.strings = "")

${parts.join('\n')}` : ''
}
