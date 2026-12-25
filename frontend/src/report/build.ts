import type { Estimate } from '../contract/engine.ts'
import type { BootstrapStat } from '../core/bootstrap.ts'
import { itemAndOwner, mediatedRoutes } from '../core/summary.ts'
import { listing } from '../document/blocks.ts'
import { formatNumber, translator, type Lang } from '../i18n.ts'
import { analysisIds, definitionOf, sectionOf } from '../analyses/index.ts'
import { triples } from '../analyses/pcm.ts'
import { congruence } from '../analyses/scores.ts'
import { engineLabel } from './names.ts'
import type { EngineInput } from '../model/toEngine.ts'
import type { Model, Settings } from '../model/types.ts'
import type { Results } from '../state/analysis.ts'
import type { BootstrapRow } from '../state/project.ts'
import { engineFull, intervalName, settingValue } from '../audit/phrases.ts'
import { checklist } from './checklist.ts'
import { beyondMatrix, matrixNotice } from '../data/matrix.ts'
import type { ReportFacts } from './facts.ts'
import { MAIN, screenCite, type RefKey, type Via } from './references.ts'
import { writeUp } from './writeup.ts'
import type { Nca } from '../analyses/nca.ts'
import { detectable, requiredSample } from '../core/power.ts'
import { conditionalParts } from './conditional.ts'
import { ipmaSection } from './ipma.ts'
import type { BarPlot, Cell, Criterion, Missing, Row, Section, SlopePlot, Status, Table } from './types.ts'

const from = (ref: RefKey, text: string, page?: string, via?: Via): Criterion => ({ text, source: screenCite(ref, page, via), ref, page, via })
const COHEN: Via = { names: ['Cohen'], year: 1988 }
const KENNY: Via = { names: ['Kenny'], year: 2018 }
const ZHAO: Via = { names: ['Zhao', 'Lynch', 'Chen'], year: 2010 }
/** Limite principal, com a página do livro. */
const book = (page: string, text: string, via?: Via): Criterion => from(MAIN, text, page, via)
/** Limite de outra fonte, que difere do principal. */
const other = (ref: RefKey, text: string, page?: string): Criterion => ({ ...from(ref, text, page), other: true })

export interface ReportInput {
  model: Model
  facts: ReportFacts
  settings: Settings
  results: Results
  lang: Lang
}

const upFirst = (s: string) => s[0].toUpperCase() + s.slice(1)
const range = (v: number | null, bad: number, ok: number, tooHigh?: number): Status | undefined =>
  v === null ? undefined : v < bad ? 'bad' : v < ok || (tooHigh !== undefined && v > tooHigh) ? 'warn' : 'ok'

/** Correções para vários testes, iguais às de `p.adjust()` do R. */
export function correctP(p: (number | null)[]): { holm: (number | null)[]; bonferroni: (number | null)[] } {
  const known = p.flatMap((v, i) => (v === null ? [] : [{ v, i }])).sort((a, b) => a.v - b.v)
  const m = known.length
  const holm: (number | null)[] = p.map(() => null)
  let last = 0
  known.forEach(({ v, i }, k) => (holm[i] = last = Math.max(last, Math.min(1, v * (m - k)))))
  return { holm, bonferroni: p.map((v) => (v === null ? null : Math.min(1, v * m))) }
}

export const significant = (s: Pick<BootstrapStat, 'p'>, alpha: number) => s.p !== null && s.p < alpha

export function buildReport({ model, facts, settings, results, lang }: ReportInput): { sections: Section[]; missing: Missing[] } {
  const { estimate: e, input, bootstrap: b, prediction } = results
  if (!e || !input) return { sections: [], missing: [] }
  const t = translator(lang)
  const f = (v: number | null, d = 3) => formatNumber(v, lang, d)
  const L = (id: string) => input.label[id] ?? id
  const at = new Map(e.ids.map((id, i) => [id, i]))
  const { spec } = input
  const measured = spec.constructs
  const mode = new Map([...measured, ...(spec.dimensions ?? [])].map((c) => [c.id, c.mode]))
  const single = new Set(measured.filter((c) => c.items.length === 1).map((c) => c.id))
  const all = e.ids
  const endogenous = all.filter((id) => spec.paths.some(([, to]) => to === id))
  const interactions = new Set(spec.interactions.map((i) => i.id))
  const na = t('não se aplica', 'not applicable')
  const num = (v: number | null, extra: Partial<Cell> = {}): Cell => ({ v, ...extra })
  const itemsOf = measured.flatMap((c) => c.items.map((x) => ({ x, c, k: e.indicators.indexOf(x) })))
  const sections: Section[] = []
  const missing: Missing[] = []
  const add = (s: Omit<Section, 'criteria' | 'advice'> & { criteria?: Criterion[]; advice?: string[] }) =>
    sections.push({ criteria: [], advice: [], ...s })

  // ------------------------------------------------------------ resultados finais
  const square = (value: (from: number, to: number) => Cell, rows: string[], columns: string[]): Row[] =>
    rows.map((r) => ({ head: L(r), cells: columns.map((c) => value(at.get(r)!, at.get(c)!)) }))
  const sources = all.filter((id) => spec.paths.some(([from]) => from === id))

  add({
    id: 'paths', group: 'final', title: t('Coeficientes de caminho', 'Path coefficients'),
    lead: t('Efeito direto de cada constructo da linha sobre o da coluna. Valores padronizados, em geral entre −1 e +1.', 'Direct effect of each row construct on the column construct. Standardized values, usually between −1 and +1.'),
    tables: [{
      corner: t('De \\ Para', 'From \\ To'), columns: endogenous.map(L),
      rows: square((i, j) => {
        const v = e.paths[i][j]
        if (v === 0 && !spec.paths.some(([a, c]) => a === all[i] && c === all[j])) return num(null)
        return num(v, Math.abs(v ?? 0) > 1 ? { status: 'bad' } : {})
      }, sources, endogenous),
    }],
    criteria: [book('118', t('Perto de +1 ou −1, relação forte; perto de 0, fraca. Um coeficiente maior que 1 em módulo não é aceitável e indica colinearidade alta.', 'Close to +1 or −1, strong relationship; close to 0, weak. A coefficient above 1 in absolute value is not acceptable and indicates high collinearity.'))],
    advice: b ? [] : [t('O tamanho do coeficiente não diz se ele é significativo. Rode o Bootstrapping para saber.', 'The size of a coefficient does not tell whether it is significant. Run Bootstrapping to find out.')],
  })

  const routes = mediatedRoutes(spec)
  const direct = (a: string, c: string) => (spec.paths.some(([x, y]) => x === a && y === c) ? (e.paths[at.get(a)!][at.get(c)!] ?? 0) : 0)
  const routeValue = (r: string[]) => r.slice(1).reduce((m, to, i) => m * direct(r[i], to), 1)
  const routeName = (r: string[]) => r.map(L).join(' → ')
  const pairs = [...new Set(routes.map((r) => `${r[0]}|${r[r.length - 1]}`))].map((s) => s.split('|') as [string, string])
  if (routes.length)
    add({
      id: 'indirect', group: 'final', title: t('Efeitos indiretos', 'Indirect effects'),
      lead: t('Efeito que passa por um ou mais mediadores: o produto dos coeficientes do trajeto.', 'Effect that goes through one or more mediators: the product of the coefficients along the route.'),
      tables: [
        {
          title: t('Efeito indireto total', 'Total indirect effect'), corner: t('Relação', 'Relationship'), columns: [t('Efeito', 'Effect')],
          rows: pairs.map(([a, c]) => ({ head: `${L(a)} → ${L(c)}`, cells: [num((e.totalEffects[at.get(a)!][at.get(c)!] ?? 0) - direct(a, c))] })),
        },
        {
          title: t('Efeitos indiretos específicos', 'Specific indirect effects'), corner: t('Trajeto', 'Route'), columns: [t('Efeito', 'Effect')],
          rows: routes.map((r) => ({ head: routeName(r), cells: [num(routeValue(r))] })),
        },
      ],
    })
  add({
    id: 'totals', group: 'final', title: t('Efeitos totais', 'Total effects'),
    lead: t('Soma do efeito direto com todos os indiretos.', 'Sum of the direct effect and all indirect effects.'),
    tables: [{
      corner: t('De \\ Para', 'From \\ To'), columns: endogenous.map(L),
      rows: square((i, j) => num(i === j || !e.totalEffects[i][j] ? null : e.totalEffects[i][j]), sources, endogenous),
    }],
  })

  const reflective = itemsOf.filter((i) => i.c.mode === 'A')
  const formative = itemsOf.filter((i) => i.c.mode === 'B')
  const loadingStatus = (v: number | null) => (v === null ? undefined : v >= 0.708 ? 'ok' : v >= 0.4 ? 'warn' : 'bad')
  const weakItems = reflective.filter((i) => !single.has(i.c.id) && loadingStatus(e.loadings[i.k]) === 'warn')
  const poorItems = reflective.filter((i) => !single.has(i.c.id) && loadingStatus(e.loadings[i.k]) === 'bad')
  add({
    id: 'loadings', group: 'final', title: t('Cargas externas', 'Outer loadings'),
    lead: t('Correlação de cada indicador com o seu constructo. É o critério principal dos constructos reflexivos.', 'Correlation of each indicator with its construct. It is the main criterion for reflective constructs.'),
    criteria: [
      book('77', t('Carga de 0,708 ou mais: o constructo explica ao menos metade da variância do indicador.', 'Loading of 0.708 or higher: the construct explains at least half of the indicator’s variance.')),
      book('77', t('Entre 0,40 e 0,708: retire só se isso elevar a AVE ou a confiabilidade acima do mínimo, e sem prejudicar a validade de conteúdo. Abaixo de 0,40: retire.', 'Between 0.40 and 0.708: remove only if this raises AVE or reliability above the threshold, and without harming content validity. Below 0.40: remove.')),
    ],
    tables: [{
      corner: t('Indicador', 'Indicator'), columns: [t('Constructo', 'Construct'), t('Mensuração', 'Measurement'), t('Carga', 'Loading')],
      rows: itemsOf.map(({ x, c, k }) => ({
        head: L(x),
        cells: [
          { v: L(c.id) },
          { v: single.has(c.id) ? t('Item único', 'Single item') : c.mode === 'A' ? t('Reflexivo', 'Reflective') : t('Formativo', 'Formative') },
          num(e.loadings[k], c.mode === 'A' && !single.has(c.id) ? { status: loadingStatus(e.loadings[k]) } : {}),
        ],
      })),
    }],
    bars: barsOf(t('Cargas dos constructos reflexivos', 'Loadings of the reflective constructs'), itemsOf.filter(({ c }) => c.mode === 'A' && !single.has(c.id)).map(({ x, k }) => ({ name: L(x), v: e.loadings[k], status: loadingStatus(e.loadings[k]) })), { limit: 0.708, limitName: f(0.708) }),
    advice: [
      ...poorItems.map((i) => t(`Retire ${L(i.x)} de ${L(i.c.id)}: a carga ${f(e.loadings[i.k])} está abaixo de 0,40.`, `Remove ${L(i.x)} from ${L(i.c.id)}: its loading ${f(e.loadings[i.k])} is below 0.40.`)),
      ...weakItems.map((i) => {
        const ave = e.ave[at.get(i.c.id)!]
        return ave !== null && ave >= 0.5
          ? t(`${L(i.x)} tem carga ${f(e.loadings[i.k])}, mas ${L(i.c.id)} já atende à AVE (${f(ave)}). Pode manter.`, `${L(i.x)} loads ${f(e.loadings[i.k])}, but ${L(i.c.id)} already meets the AVE criterion (${f(ave)}). You can keep it.`)
          : t(`Avalie retirar ${L(i.x)} (carga ${f(e.loadings[i.k])}): a AVE de ${L(i.c.id)} é ${f(ave)}, abaixo de 0,50.`, `Consider removing ${L(i.x)} (loading ${f(e.loadings[i.k])}): the AVE of ${L(i.c.id)} is ${f(ave)}, below 0.50.`)
      }),
    ],
  })
  add({
    next: results.analyses?.redundancy || !measured.some((c) => c.mode === 'B' && c.items.length > 1 && !c.items[0].startsWith('c')) ? undefined : { analysis: 'redundancy', question: t('Os itens formativos cobrem o conceito inteiro?', 'Do the formative items cover the whole concept?') },
    id: 'weights', group: 'final', title: t('Pesos externos', 'Outer weights'),
    lead: t('Contribuição de cada indicador para o escore do constructo. É o critério principal dos constructos formativos.', 'Contribution of each indicator to the construct score. It is the main criterion for formative constructs.'),
    criteria: [book('95-96', t('Em constructos formativos, o peso deve ser significativo no bootstrapping. Se não for, mantenha o indicador quando a carga for de 0,50 ou mais.', 'In formative constructs, the weight should be significant in bootstrapping. If it is not, keep the indicator when its loading is 0.50 or higher.'))],
    tables: [{
      corner: t('Indicador', 'Indicator'), columns: [t('Constructo', 'Construct'), t('Mensuração', 'Measurement'), t('Peso', 'Weight')],
      rows: itemsOf.map(({ x, c, k }) => ({
        head: L(x), cells: [{ v: L(c.id) }, { v: single.has(c.id) ? t('Item único', 'Single item') : c.mode === 'A' ? t('Reflexivo', 'Reflective') : t('Formativo', 'Formative') }, num(e.weights[k])],
      })),
    }],
    advice: formative.length && !b ? [t('Há constructos formativos: rode o Bootstrapping para testar os pesos.', 'There are formative constructs: run Bootstrapping to test the weights.')] : [],
  })

  // ---------------------------------------------------------- critérios de qualidade
  const r2Name = (v: number | null) =>
    v === null ? '' : v >= 0.75 ? t('substancial', 'substantial') : v >= 0.5 ? t('moderado', 'moderate') : v >= 0.25 ? t('fraco', 'weak') : t('muito fraco', 'very weak')
  add({
    id: 'r2', group: 'quality', title: 'R²',
    lead: t('Parte da variância de cada constructo endógeno que o modelo explica.', 'Share of the variance of each endogenous construct explained by the model.'),
    criteria: [
      book('118', t('0,75 substancial, 0,50 moderado, 0,25 fraco. São referências gerais: compare com estudos da sua área; em alguns contextos, 0,10 já é satisfatório.', '0.75 substantial, 0.50 moderate, 0.25 weak. These are general references: compare with studies in your field; in some contexts, 0.10 is already satisfactory.')),
      book('118-119', t('Em modelos de atitudes, percepções e intenções, R² perto de 0,90 sugere sobreajuste.', 'In models of attitudes, perceptions and intentions, an R² close to 0.90 suggests overfitting.')),
      other('chin1998', t('0,67 substancial, 0,33 moderado, 0,19 fraco.', '0.67 substantial, 0.33 moderate, 0.19 weak.')),
      other('cohen1988', t('0,26 grande, 0,13 médio, 0,02 pequeno, para regressão linear em ciências do comportamento.', '0.26 large, 0.13 medium, 0.02 small, for linear regression in the behavioral sciences.')),
      other('falk1992', t('Mínimo de 0,10 para que o constructo endógeno mereça interpretação.', 'At least 0.10 for the endogenous construct to deserve interpretation.')),
    ],
    tables: [{
      corner: t('Constructo', 'Construct'), columns: ['R²', t('R² ajustado', 'Adjusted R²'), t('Leitura', 'Reading')],
      rows: endogenous.map((id) => ({ head: L(id), cells: [num(e.r2[at.get(id)!], (e.r2[at.get(id)!] ?? 0) >= 0.9 ? { status: 'warn' } : {}), num(e.r2adj[at.get(id)!]), { v: r2Name(e.r2[at.get(id)!]) }] })),
    }, ...(e.q2 && endogenous.some((id) => e.q2!.q2[at.get(id)!] !== null) ? [{
      title: t('Q² (blindfolding)', 'Q² (blindfolding)'), corner: t('Constructo', 'Construct'), columns: ['Q²'], detail: true,
      rows: endogenous.map((id) => ({ head: L(id), cells: [e.q2!.q2[at.get(id)!] === null ? { v: na } : num(e.q2!.q2[at.get(id)!])] })),
      note: t(`Medida antiga, ainda pedida por algumas revistas: acima de zero, o modelo tem relevância preditiva. Só para reflexivos, com distância de omissão ${e.q2.distance}. Para dizer que o modelo prevê, prefira o PLSpredict.`, `An older measure, still requested by some journals: above zero, the model has predictive relevance. Reflective constructs only, omission distance ${e.q2.distance}. To claim that the model predicts, prefer PLSpredict.`),
    }] : [])],
  })
  const f2Name = (v: number, term: boolean) => {
    const [s, m, l] = term ? [0.005, 0.01, 0.025] : [0.02, 0.15, 0.35]
    return v >= l ? t('grande', 'large') : v >= m ? t('médio', 'medium') : v >= s ? t('pequeno', 'small') : t('sem efeito', 'no effect')
  }
  const lockedNote = spec.interactions.length > 0
  add({
    id: 'f2', group: 'quality', title: 'f²',
    lead: t('Quanto o R² do destino cai quando o caminho é retirado do modelo.', 'How much the R² of the target drops when the path is removed from the model.'),
    criteria: [
      book('161-162', t('0,02 pequeno, 0,15 médio, 0,35 grande.', '0.02 small, 0.15 medium, 0.35 large.'), COHEN),
      book('119', t('Confira se a ordem dos f² acompanha a dos coeficientes. Quando não acompanha, vale relatar os dois.', 'Check that the ranking of f² follows that of the coefficients. When it does not, report both.')),
      ...(lockedNote ? [book('162', t('Para termos de interação: 0,005 pequeno, 0,01 médio, 0,025 grande.', 'For interaction terms: 0.005 small, 0.01 medium, 0.025 large.'), KENNY)] : []),
    ],
    tables: [{
      corner: t('Caminho', 'Path'), columns: ['f²', t('Tamanho do efeito', 'Effect size')],
      rows: spec.paths.map(([a, c]) => {
        const v = e.f2[at.get(a)!][at.get(c)!]
        return { head: `${L(a)} → ${L(c)}`, cells: [num(v), { v: v === null ? na : f2Name(v, interactions.has(a)) }] }
      }),
      note: lockedNote ? t('Preditor e moderador não têm f² no destino da interação: retirar um deles mantendo o termo de interação produziria um modelo sem sentido.', 'The predictor and the moderator have no f² for the target of the interaction: removing one of them while keeping the interaction term would produce a meaningless model.') : undefined,
    }],
  })

  const reliability = measured.filter((c) => c.mode === 'A')
  const composite = (v: number | null) => range(v, 0.6, 0.7, 0.95)
  const lowAve = reliability.filter((c) => !single.has(c.id) && (e.ave[at.get(c.id)!] ?? 1) < 0.5)
  const highRel = reliability.filter((c) => !single.has(c.id) && (e.rhoC[at.get(c.id)!] ?? 0) > 0.95)
  const lowRel = reliability.filter((c) => !single.has(c.id) && (e.rhoC[at.get(c.id)!] ?? 1) < 0.7)
  if (reliability.length)
    add({
      next: results.analyses?.cta ? undefined : { analysis: 'cta', question: t('Meus constructos são mesmo reflexivos?', 'Are my constructs really reflective?') },
      id: 'reliability', group: 'quality', title: t('Confiabilidade e validade convergente', 'Reliability and convergent validity'),
      lead: t('Consistência interna dos indicadores e variância que eles compartilham com o constructo. Vale só para constructos reflexivos com mais de um indicador.', 'Internal consistency of the indicators and the variance they share with the construct. Applies only to reflective constructs with more than one indicator.'),
      criteria: [
        book('77-80', t('Alfa, ρA e ρC entre 0,70 e 0,95; o recomendado é de 0,80 a 0,90. De 0,60 a 0,70 é aceitável em pesquisa exploratória. Acima de 0,95 indica itens redundantes.', 'Alpha, ρA and ρC between 0.70 and 0.95; 0.80 to 0.90 is recommended. From 0.60 to 0.70 is acceptable in exploratory research. Above 0.95 suggests redundant items.')),
        book('78', t('O alfa é o limite inferior da confiabilidade e o ρC, o superior. O ρA costuma ficar entre os dois.', 'Alpha is the lower bound of reliability and ρC, the upper one. ρA usually lies between them.')),
        book('78', t('AVE de 0,50 ou mais.', 'AVE of 0.50 or higher.')),
        other('bagozzi1988', t('Confiabilidade composta a partir de 0,60.', 'Composite reliability from 0.60 up.')),
      ],
      tables: [{
        corner: t('Constructo', 'Construct'), columns: [t('Alfa de Cronbach', 'Cronbach’s alpha'), t('Confiabilidade composta (ρA)', 'Composite reliability (ρA)'), t('Confiabilidade composta (ρC)', 'Composite reliability (ρC)'), t('Variância média extraída (AVE)', 'Average variance extracted (AVE)')],
        rows: reliability.map((c) => {
          const i = at.get(c.id)!
          if (single.has(c.id)) return { head: `${L(c.id)} (${t('item único', 'single item')})`, cells: [0, 1, 2, 3].map(() => ({ v: na })) }
          return {
            head: L(c.id),
            cells: [
              num(e.alpha[i], { status: composite(e.alpha[i]) }), num(e.rhoA[i], { status: composite(e.rhoA[i]) }),
              num(e.rhoC[i], { status: composite(e.rhoC[i]) }), num(e.ave[i], { status: range(e.ave[i], 0.5, 0.5) }),
            ],
          }
        }),
      }],
      advice: [
        ...lowAve.map((c) => t(`A AVE de ${L(c.id)} está abaixo de 0,50. Veja as cargas mais baixas do constructo e avalie retirar indicadores, um por vez.`, `The AVE of ${L(c.id)} is below 0.50. Look at the lowest loadings of the construct and consider removing indicators, one at a time.`)),
        ...lowRel.map((c) => t(`A confiabilidade composta de ${L(c.id)} está abaixo de 0,70.`, `The composite reliability of ${L(c.id)} is below 0.70.`)),
        ...highRel.map((c) => t(`${L(c.id)} passa de 0,95: confira se há perguntas quase iguais.`, `${L(c.id)} exceeds 0.95: check for nearly identical questions.`)),
      ],
    })

  const htmtPairs = reliability.flatMap((a, i) => reliability.slice(0, i).map((c) => [a.id, c.id] as const))
  const htmtOf = (a: string, c: string) => e.htmt[at.get(a)!][at.get(c)!] ?? e.htmt[at.get(c)!][at.get(a)!]
  const htmtStatus = (v: number | null): Status | undefined => (v === null ? undefined : v < 0.85 ? 'ok' : v < 0.9 ? 'warn' : 'bad')
  const lower = (rows: string[], value: (r: string, c: string, diagonal: boolean) => Cell): Row[] =>
    rows.map((r, i) => ({ head: L(r), cells: rows.map((c, j) => (j > i ? { v: '' } : value(r, c, i === j))) }))
  const refIds = reliability.map((c) => c.id)
  if (refIds.length > 1) {
    const ownBelow = refIds.flatMap((a) => refIds.filter((c) => c !== a && !single.has(a) && Math.sqrt(e.ave[at.get(a)!] ?? 1) <= Math.abs(e.constructCorrelations[at.get(a)!][at.get(c)!] ?? 0)).map((c) => [a, c] as const))
    // Rede de cada constructo: as correlações com todos, com a confiabilidade na diagonal.
    const net = spec.dimensions ? [] : measured.map((c) => c.id)
    const profile = new Map(net.map((r) => [r, net.map((c) => (r === c ? (e.rhoA[at.get(r)!] ?? 1) : (e.constructCorrelations[at.get(r)!][at.get(c)!] ?? 0)))]))
    const crossBad = reflective.filter((i) => {
      const own = Math.abs(e.loadings[i.k] ?? 0)
      return measured.some((c) => c.id !== i.c.id && Math.abs(e.crossLoadings[i.k][at.get(c.id)!] ?? 0) >= own)
    })
    add({
      id: 'discriminant', group: 'quality', title: t('Validade discriminante', 'Discriminant validity'),
      lead: t('Verifica se cada constructo é de fato diferente dos outros. O HTMT é o critério recomendado; os outros dois vêm para comparação.', 'Checks whether each construct is truly distinct from the others. HTMT is the recommended criterion; the other two are provided for comparison.'),
      criteria: [
        book('79-80', t('HTMT abaixo de 0,85 para constructos conceitualmente distintos e abaixo de 0,90 para constructos parecidos.', 'HTMT below 0.85 for conceptually distinct constructs and below 0.90 for similar constructs.')),
        book('78', t('O critério de Fornell-Larcker falha em detectar problemas e deve ser evitado. Aparece aqui porque muitos leitores ainda o pedem.', 'The Fornell-Larcker criterion fails to detect problems and should be avoided. It is shown here because many readers still ask for it.')),
        other('fornell1981', t('A raiz da AVE (diagonal) deve superar as correlações com os outros constructos.', 'The square root of the AVE (diagonal) should exceed the correlations with the other constructs.')),
        ...(e.htmt2 ? [other('roemer2021', t('O HTMT2 não supõe que todos os indicadores de um constructo tenham a mesma carga.', 'HTMT2 does not assume that all indicators of a construct have the same loading.'))] : []),
        ...(net.length > 2 ? [other('franke2021', t('Congruência: quanto mais perto de 1, mais os dois constructos se relacionam com os demais do mesmo jeito. Não há ponto de corte.', 'Congruence: the closer to 1, the more both constructs relate to the others in the same way. There is no cutoff.'))] : []),
        other('henseler2015', t('Teste mais brando: o intervalo de confiança do HTMT não deve conter 1.', 'More lenient test: the confidence interval of the HTMT should not contain 1.')),
      ],
      tables: [
        {
          title: 'HTMT', corner: '', columns: refIds.map(L),
          rows: lower(refIds, (r, c, d) => (d ? { v: '' } : num(htmtOf(r, c), { status: htmtStatus(htmtOf(r, c)) }))),
        },
        {
          title: 'Fornell-Larcker', corner: '', columns: refIds.map(L),
          rows: lower(refIds, (r, c, d) => {
            if (d) return single.has(r) ? { v: t('item único', 'single item') } : num(Math.sqrt(e.ave[at.get(r)!] ?? NaN), { strong: true })
            const v = e.constructCorrelations[at.get(r)!][at.get(c)!]
            const failed = ownBelow.some(([a, o]) => (a === r && o === c) || (a === c && o === r))
            return num(v, failed ? { status: 'bad' } : {})
          }),
        },
        ...(e.htmt2 ? [{
          title: 'HTMT2', corner: '', columns: refIds.map(L), detail: true,
          rows: lower(refIds, (r, c, d) => (d ? { v: '' } : num(e.htmt2![at.get(r)!][at.get(c)!] ?? e.htmt2![at.get(c)!][at.get(r)!]))),
          note: t('Versão do HTMT com média geométrica, mais precisa quando as cargas dos indicadores são muito diferentes entre si. Os limites são os mesmos.', 'Version of the HTMT with geometric means, more accurate when the indicator loadings differ a lot. The cutoffs are the same.'),
        }] : []),
        ...(net.length > 2 ? [{
          title: t('Congruência', 'Congruence'), corner: '', columns: net.map(L), detail: true,
          rows: lower(net, (r, c, d) => (d ? { v: '' } : { v: congruence(profile.get(r)!, profile.get(c)!) })),
          note: t('É uma medida de semelhança, não um teste.', 'It is a measure of similarity, not a test.'),
        }] : []),
        {
          title: t('Cargas cruzadas', 'Cross-loadings'), corner: t('Indicador', 'Indicator'), columns: measured.map((c) => L(c.id)),
          rows: itemsOf.map(({ x, c, k }) => ({
            head: L(x), cells: measured.map((o) => num(e.crossLoadings[k][at.get(o.id)!], o.id === c.id ? { strong: true } : {})),
          })),
          note: t('Em negrito, a carga no próprio constructo, que deve ser a maior da linha.', 'In bold, the loading on the indicator’s own construct, which should be the highest in the row.'),
        },
      ],
      advice: [
        ...htmtPairs.filter(([a, c]) => (htmtOf(a, c) ?? 0) >= 0.85).map(([a, c]) =>
          t(`${L(c)} e ${L(a)} têm HTMT ${f(htmtOf(a, c))}. Confirme no bootstrapping se o intervalo fica abaixo do limite; se não ficar, revise indicadores parecidos ou junte os constructos.`, `${L(c)} and ${L(a)} have an HTMT of ${f(htmtOf(a, c))}. Check in bootstrapping whether the interval stays below the threshold; if not, review similar indicators or merge the constructs.`)),
        ...crossBad.map((i) => t(`${L(i.x)} carrega tanto ou mais em outro constructo do que em ${L(i.c.id)}.`, `${L(i.x)} loads as much or more on another construct than on ${L(i.c.id)}.`)),
      ],
    })
  }

  const vifStatus = (v: number | null): Status | undefined => (v === null ? undefined : v < 3 ? 'ok' : v < 5 ? 'warn' : 'bad')
  const highVif = [
    ...formative.filter((i) => (e.vifItems[i.k] ?? 0) >= 5).map((i) => `${L(i.x)} (${f(e.vifItems[i.k])})`),
    ...spec.paths.filter(([a, c]) => (e.vifInner[at.get(a)!][at.get(c)!] ?? 0) >= 5).map(([a, c]) => `${L(a)} → ${L(c)} (${f(e.vifInner[at.get(a)!][at.get(c)!])})`),
  ]
  // Sinal trocado ou caminho maior que a correlação: um preditor está distorcendo o outro.
  const linked = spec.paths.filter(([a]) => !interactions.has(a)).map(([a, c]) => ({ a, c, path: e.paths[at.get(a)!][at.get(c)!] ?? 0, r: e.constructCorrelations[at.get(a)!][at.get(c)!] ?? 0 }))
  const flipped = linked.filter((x) => x.path * x.r < 0 && Math.abs(x.path) >= 0.1)
  const share = (test: (x: (typeof linked)[number]) => boolean) => linked.filter(test).length / linked.length
  const gains = linked.map((x) => x.path * x.r)
  add({
    id: 'vif', group: 'quality', title: t('Colinearidade (VIF)', 'Collinearity (VIF)'),
    lead: t('Mostra se preditores ou indicadores repetem a mesma informação, o que distorce pesos e coeficientes.', 'Shows whether predictors or indicators carry the same information, which distorts weights and coefficients.'),
    criteria: [
      book('96, 123', t('VIF abaixo de 3: sem problema. De 3 a 5: em geral não é crítico, mas pode haver colinearidade. De 5 em diante: colinearidade crítica.', 'VIF below 3: no problem. From 3 to 5: usually not critical, but collinearity may exist. From 5 on: critical collinearity.')),
      other('diamantopoulos2006', t('Em indicadores formativos, corte mais rígido: VIF acima de 3,3 já indica colinearidade.', 'For formative indicators, a stricter cutoff: VIF above 3.3 already indicates collinearity.')),
    ],
    tables: [
      {
        title: t('Modelo interno', 'Inner model'), corner: t('Caminho', 'Path'), columns: ['VIF'],
        rows: spec.paths.map(([a, c]) => {
          const v = e.vifInner[at.get(a)!][at.get(c)!]
          return { head: `${L(a)} → ${L(c)}`, cells: [num(v, { status: vifStatus(v) })] }
        }),
      },
      {
        title: t('Indicadores', 'Indicators'), corner: t('Indicador', 'Indicator'), columns: [t('Constructo', 'Construct'), 'VIF'],
        rows: itemsOf.map(({ x, c, k }) => ({
          head: L(x), cells: [{ v: L(c.id) }, single.has(c.id) ? { v: na } : num(e.vifItems[k], c.mode === 'B' ? { status: vifStatus(e.vifItems[k]) } : {})],
        })),
        note: t('O critério vale para indicadores formativos. Nos reflexivos, a correlação entre indicadores é esperada.', 'The criterion applies to formative indicators. In reflective ones, correlation between indicators is expected.'),
      },
      ...(linked.length > 1 ? [{
        title: t('Caminhos e correlações combinam?', 'Do paths and correlations agree?'), corner: t('Índice', 'Index'), detail: true, columns: [t('Valor', 'Value'), t('Mínimo aceitável', 'Minimum acceptable')],
        rows: [
          { head: t('Caminhos com o mesmo sinal da correlação (SPR)', 'Paths with the same sign as the correlation (SPR)'), cells: [num(share((x) => x.path * x.r >= 0)), num(0.7, { digits: 1 })] },
          { head: t('Contribuição ao R² sem sinal trocado (RSCR)', 'Contribution to R² without sign reversal (RSCR)'), cells: [num(gains.filter((v) => v > 0).reduce((x, y) => x + y, 0) / gains.reduce((x, y) => x + Math.abs(y), 0)), num(0.9, { digits: 1 })] },
          { head: t('Caminhos sem supressão estatística (SSR)', 'Paths without statistical suppression (SSR)'), cells: [num(share((x) => Math.abs(x.path) <= Math.abs(x.r))), num(0.7, { digits: 1 })] },
        ],
        note: t(`Índices de Kock e Gaskins (2016), os mesmos nomes usados no WarpPLS. O ideal é 1.`, `Indices from Kock and Gaskins (2016), with the same names used in WarpPLS. The ideal is 1.`),
      }] : []),
    ],
    advice: [
      ...(highVif.length ? [t(`Colinearidade crítica em: ${highVif.join(', ')}. Retire ou combine os elementos redundantes.`, `Critical collinearity in: ${highVif.join(', ')}. Remove or combine the redundant elements.`)] : []),
      ...flipped.map((x) => t(`${L(x.a)} → ${L(x.c)}: o caminho é ${f(x.path)}, mas a correlação é ${f(x.r)}, com o sinal oposto. Em geral, outro preditor está distorcendo este. Não interprete o sinal antes de testar o modelo sem um deles.`, `${L(x.a)} → ${L(x.c)}: the path is ${f(x.path)}, but the correlation is ${f(x.r)}, with the opposite sign. Usually another predictor is distorting this one. Do not interpret the sign before testing the model without one of them.`)),
    ],
  })

  const low = e.lower
  if (spec.dimensions && low) {
    const dims = spec.dimensions
    const lowAt = new Map(low.ids.map((id, i) => [id, i]))
    const items = dims.flatMap((c) => c.items.map((x) => ({ x, c, k: low.indicators.indexOf(x) })))
    const alone = (c: (typeof dims)[number]) => c.items.length === 1
    const kind = (c: (typeof dims)[number]) => (alone(c) ? t('Item único', 'Single item') : c.mode === 'A' ? t('Reflexivo', 'Reflective') : t('Formativo', 'Formative'))
    const reflexive = low.ids.filter((id) => [...spec.constructs, ...dims].find((c) => c.id === id)?.mode === 'A')
    const isDim = new Set(dims.map((d) => d.id))
    const owner = new Map(measured.flatMap((c) => c.items.filter((x) => isDim.has(x)).map((x) => [x, c.id] as const)))
    const ratio = (a: string, c: string) => low.htmt[lowAt.get(a)!][lowAt.get(c)!] ?? low.htmt[lowAt.get(c)!][lowAt.get(a)!]
    const rows = reflexive.filter((id) => isDim.has(id))
    const others = reflexive.filter((id) => !isDim.has(id))
    const weakDims = dims.filter((c) => c.mode === 'A' && !alone(c) && ((low.ave[lowAt.get(c.id)!] ?? 1) < 0.5 || (low.rhoC[lowAt.get(c.id)!] ?? 1) < 0.7))
    const names = measured.filter((c) => isDim.has(c.items[0]))
    add({
      id: 'dimensions', group: 'quality', title: t('Dimensões', 'Dimensions'),
      lead: t(
        `${names.map((c) => `${L(c.id)} é medido por ${listing(c.items.map(L), 'e')}`).join('; ')}. O cálculo tem dois estágios: primeiro cada dimensão é estimada com os seus indicadores; depois, os escores das dimensões servem de indicadores. Aqui estão as dimensões; nas outras tabelas, elas aparecem como indicadores.`,
        `${names.map((c) => `${L(c.id)} is measured by ${listing(c.items.map(L), 'and')}`).join('; ')}. The calculation has two stages: first each dimension is estimated with its indicators; then the dimension scores serve as indicators. The dimensions are shown here; in the other tables, they appear as indicators.`),
      criteria: [
        from('sarstedt2019', t('Avalie primeiro as dimensões, com os mesmos critérios de qualquer constructo. Depois avalie o constructo de ordem superior, com as dimensões no papel de indicadores.', 'Assess the dimensions first, with the same criteria as any construct. Then assess the higher-order construct, with the dimensions in the role of indicators.')),
        from('sarstedt2019', t('As dimensões também precisam se distinguir umas das outras pelo HTMT. Só entre uma dimensão e o seu próprio constructo de ordem superior a semelhança é esperada; por isso esse par não aparece.', 'Dimensions must also be distinct from one another by HTMT. Only between a dimension and its own higher-order construct is similarity expected, so that pair is not shown.')),
      ],
      tables: [
        {
          title: t('Indicadores', 'Indicators'), corner: t('Indicador', 'Indicator'), columns: [t('Dimensão', 'Dimension'), t('Mensuração', 'Measurement'), t('Carga', 'Loading'), t('Peso', 'Weight'), 'VIF'],
          rows: items.map(({ x, c, k }) => ({
            head: L(x),
            cells: [
              { v: L(c.id) }, { v: kind(c) }, num(low.loadings[k], c.mode === 'A' && !alone(c) ? { status: loadingStatus(low.loadings[k]) } : {}), num(low.weights[k]),
              alone(c) ? { v: na } : num(low.vifItems[k], c.mode === 'B' ? { status: vifStatus(low.vifItems[k]) } : {}),
            ],
          })),
        },
        ...(dims.some((c) => c.mode === 'A' && !alone(c)) ? [{
          title: t('Confiabilidade e validade convergente', 'Reliability and convergent validity'), corner: t('Dimensão', 'Dimension'),
          columns: [t('Alfa de Cronbach', 'Cronbach’s alpha'), 'ρA', 'ρC', 'AVE'],
          rows: dims.filter((c) => c.mode === 'A' && !alone(c)).map((c) => {
            const i = lowAt.get(c.id)!
            return { head: L(c.id), cells: [num(low.alpha[i], { status: composite(low.alpha[i]) }), num(low.rhoA[i], { status: composite(low.rhoA[i]) }), num(low.rhoC[i], { status: composite(low.rhoC[i]) }), num(low.ave[i], { status: range(low.ave[i], 0.5, 0.5) })] }
          }),
        }] : []),
        ...(rows.length && rows.length + others.length > 1 ? [{
          title: 'HTMT', corner: '', columns: [...rows, ...others].map(L),
          rows: rows.map((r, i) => ({
            head: L(r),
            cells: [...rows, ...others].map((c, j) => (j <= i ? { v: '' } : num(ratio(r, c), { status: htmtStatus(ratio(r, c)) }))),
          })),
        }] : []),
      ],
      advice: [
        ...items.filter((i) => i.c.mode === 'A' && !alone(i.c) && (low.loadings[i.k] ?? 1) < 0.4).map((i) => t(`Retire ${L(i.x)} de ${L(i.c.id)}: a carga ${f(low.loadings[i.k])} está abaixo de 0,40.`, `Remove ${L(i.x)} from ${L(i.c.id)}: its loading ${f(low.loadings[i.k])} is below 0.40.`)),
        ...items.filter((i) => i.c.mode === 'B' && !alone(i.c) && (low.vifItems[i.k] ?? 0) >= 5).map((i) => t(`${L(i.x)} repete a informação de outros indicadores de ${L(i.c.id)} (VIF ${f(low.vifItems[i.k])}). Retire ou combine.`, `${L(i.x)} repeats the information of other indicators of ${L(i.c.id)} (VIF ${f(low.vifItems[i.k])}). Remove or combine.`)),
        ...rows.flatMap((r, i) => [...rows, ...others].slice(i + 1).filter((c) => (ratio(r, c) ?? 0) >= 0.85).map((c) => t(`${L(r)} e ${L(c)} têm HTMT ${f(ratio(r, c))}: confira se medem conceitos diferentes.`, `${L(r)} and ${L(c)} have an HTMT of ${f(ratio(r, c))}: check whether they measure different concepts.`))),
        ...weakDims.map((c) => t(`Reveja os indicadores de ${L(c.id)} antes de ler os resultados de ${L(owner.get(c.id)!)}: a confiabilidade ou a AVE está abaixo do mínimo.`, `Review the indicators of ${L(c.id)} before reading the results of ${L(owner.get(c.id)!)}: reliability or AVE is below the minimum.`)),
      ],
    })
  }

  if (e.fit) {
    const { saturated: s, estimated: m, rmsTheta, gof } = e.fit
    const fitStatus = (v: number | null): Status | undefined => (v === null ? undefined : v <= 0.08 ? 'ok' : 'warn')
    const both = (head: string, k: keyof typeof s): Row => ({ head, cells: [num(s[k]), num(m[k])] })
    const models = [t('Modelo saturado', 'Saturated model'), t('Modelo estimado', 'Estimated model')]
    add({
      next: results.analyses?.exactFit ? undefined : { analysis: 'exactFit', question: t('Essa diferença poderia ser só acaso?', 'Could this difference be just chance?') },
      id: 'fit', group: 'quality', title: t('Ajuste do modelo', 'Model fit'),
      lead: t('Compara as correlações observadas entre os indicadores com as que o modelo produziria se estivesse certo. Quanto menor a diferença, melhor.', 'Compares the observed correlations between indicators with those the model would produce if it were right. The smaller the difference, the better.'),
      criteria: [
        from('hu1999', t('SRMR de até 0,08: bom ajuste.', 'SRMR up to 0.08: good fit.')),
        from('henseler2014', t('O SRMR foi proposto para evitar modelos mal especificados em PLS-SEM. Leia-o como sinal de alerta, junto com os outros critérios.', 'The SRMR was proposed to avoid misspecified models in PLS-SEM. Read it as a warning sign, together with the other criteria.')),
        other('henseler2013', t('O GoF não separa modelos válidos de inválidos e não deve ser usado como medida de ajuste.', 'The GoF does not separate valid from invalid models and should not be used as a measure of fit.')),
      ],
      tables: [
        {
          corner: t('Medida', 'Measure'), columns: models,
          rows: [{ head: 'SRMR', cells: [num(s.srmr, { status: fitStatus(s.srmr) }), num(m.srmr, { status: fitStatus(m.srmr) })] }],
          note: `${t('O modelo saturado deixa todos os constructos se correlacionarem e avalia só a mensuração. O estimado avalia também os caminhos que você desenhou.', 'The saturated model lets all constructs correlate and assesses the measurement only. The estimated model also assesses the paths you drew.')}${spec.interactions.length ? ` ${t('Os termos de moderação ficam fora deste cálculo.', 'Moderation terms are left out of this calculation.')}` : ''}`,
        },
        {
          title: t('Outras medidas de ajuste', 'Other fit measures'), corner: t('Medida', 'Measure'), columns: models, detail: true,
          rows: [
            both('d_ULS', 'dUls'), both('d_G', 'dG'), both(t('Qui-quadrado', 'Chi-square'), 'chi2'), both('NFI', 'nfi'),
            // FIT da GSCA: parte da variância de itens e constructos que o modelo explica.
            ...(spec.method === 'gsca' ? [{ head: 'FIT', cells: [num(null), num(gscaFit(e, spec))] }] : []),
            { head: 'RMS_theta', cells: [num(rmsTheta), num(null)] }, { head: 'GoF', cells: [num(null), num(gof)] },
          ],
          note: t('d_ULS e d_G são distâncias entre as duas matrizes, sem limite fixo: servem para comparar modelos com os mesmos dados. O NFI vai, em geral, de 0 a 1, e valores maiores são melhores.', 'd_ULS and d_G are distances between the two matrices, with no fixed cutoff: use them to compare models on the same data. The NFI usually ranges from 0 to 1, and higher is better.'),
        },
      ],
      advice: [
        ...((s.srmr ?? 0) > 0.08 ? [t('O SRMR do modelo saturado passa de 0,08: o problema está na mensuração. Reveja cargas baixas e cargas cruzadas.', 'The SRMR of the saturated model exceeds 0.08: the problem lies in the measurement. Review low loadings and cross-loadings.')] : []),
        ...((m.srmr ?? 0) > 0.08 && (s.srmr ?? 1) <= 0.08 ? [t('A mensuração vai bem, mas o SRMR do modelo estimado passa de 0,08: pode faltar algum caminho entre os constructos.', 'The measurement is fine, but the SRMR of the estimated model exceeds 0.08: some path between constructs may be missing.')] : []),
      ],
    })
  }

  if (e.bias && measured.length > 1) {
    const { vif } = e.bias
    const harman = (e.lower ?? e).bias?.harman ?? null
    const high = measured.filter((_, i) => (vif[i] ?? 0) > 3.3)
    const percent = harman === null ? '' : `${f(harman * 100, 0)}%`
    add({
      id: 'bias', group: 'quality', title: t('Viés do método comum', 'Common method bias'),
      lead: t('Quando a mesma pessoa responde tudo no mesmo questionário, parte da relação entre os constructos pode vir do jeito de responder. Aqui estão dois sinais de alerta.', 'When the same person answers everything in the same questionnaire, part of the relationship between constructs may come from the way of answering. Here are two warning signs.'),
      criteria: [
        from('kock2015', t('VIF de colinearidade completa de até 3,3 em todos os constructos: sem sinal de viés do método comum.', 'Full collinearity VIF up to 3.3 in all constructs: no sign of common method bias.')),
        other('podsakoff2003', t('Teste de Harman: um só fator não deve explicar a maior parte da variância. É um teste fraco e não basta sozinho.', 'Harman’s test: a single factor should not explain most of the variance. It is a weak test and is not enough on its own.')),
      ],
      tables: [
        {
          title: t('Colinearidade completa', 'Full collinearity'), corner: t('Constructo', 'Construct'), columns: ['VIF'],
          rows: measured.map((c, i) => ({ head: L(c.id), cells: [num(vif[i], { status: vif[i] === null ? undefined : vif[i]! <= 3.3 ? 'ok' : 'warn' })] })),
          note: t('Cada constructo contra todos os outros do modelo, estejam ou não ligados por setas.', 'Each construct against all others in the model, whether or not linked by arrows.'),
        },
        ...(harman === null ? [] : [{
          title: t('Teste de Harman', 'Harman’s test'), corner: '', detail: true, columns: [t('Variância explicada', 'Variance explained')],
          rows: [{ head: t('Um só fator para todos os indicadores', 'A single factor for all indicators'), cells: [{ v: percent }] }],
        }]),
      ],
      advice: [
        ...(high.length ? [t(`${listing(high.map((c) => L(c.id)), 'e')}: VIF acima de 3,3. Pode ser viés do método, ou só constructos parecidos. Confira o HTMT e diga no trabalho como os dados foram coletados.`, `${listing(high.map((c) => L(c.id)), 'and')}: VIF above 3.3. It may be method bias, or just similar constructs. Check the HTMT and state in the paper how the data were collected.`)] : []),
        ...((harman ?? 0) > 0.5 ? [t(`Um só fator explica ${percent} da variância dos indicadores. Discuta o viés do método comum nas limitações.`, `A single factor explains ${percent} of the variance of the indicators. Discuss common method bias in the limitations.`)] : []),
      ],
    })
  }

  const smallest = detectable(e.n)
  const faint = b ? spec.paths.filter(([a, c]) => Math.abs(e.paths[at.get(a)!][at.get(c)!] ?? 0) < smallest && (b.paths.find((r) => r.from === a && r.to === c)?.stat.p ?? 0) >= 0.05 && !interactions.has(a)) : []
  add({
    id: 'sample', group: 'quality',
    next: results.analyses?.simulation ? undefined : { analysis: 'simulation', question: t('Com quantas pessoas cada caminho deste modelo aparece?', 'With how many people does each path of this model show up?') },
    title: t('Tamanho da amostra', 'Sample size'),
    lead: t(`Com ${e.n} casos, a análise percebe caminhos a partir de ${f(smallest, 2)}, com 80% de chance. Um efeito menor pode existir e passar despercebido.`, `With ${e.n} cases, the analysis detects paths from ${f(smallest, 2)} up, with an 80% chance. A smaller effect may exist and go unnoticed.`),
    criteria: [{ source: screenCite('kock2018'), ref: 'kock2018', text: t('Método da raiz quadrada inversa: n mínimo = (2,486 ÷ menor caminho)², para 5% de significância unicaudal e poder de 80%.', 'Inverse square root method: minimum n = (2.486 ÷ smallest path)², for 5% one-tailed significance and 80% power.') }],
    tables: [{
      corner: t('Menor caminho a perceber', 'Smallest path to detect'), columns: [t('Casos necessários', 'Cases needed'), t('Seus dados', 'Your data')],
      rows: [0.1, 0.15, 0.2, 0.3, 0.4].map((v) => {
        const n = requiredSample(v).inverse
        return { head: f(v, 2), cells: [num(n, { digits: 0 }), { v: e.n >= n ? t('bastam', 'enough') : t(`faltam ${n - e.n}`, `${n - e.n} short`) }] }
      }),
    }],
    advice: faint.length ? [t(`Não significativos e abaixo do que esta amostra percebe: ${faint.map(([a, c]) => `${L(a)} → ${L(c)}`).join('; ')}. Escreva “não foi possível detectar efeito”, e não “não há efeito”.`, `Not significant and below what this sample detects: ${faint.map(([a, c]) => `${L(a)} → ${L(c)}`).join('; ')}. Write “no effect could be detected”, not “there is no effect”.`)] : [],
  })

  const map = ipmaSection(e, spec, t, L, results.analyses?.nca as Nca | undefined)
  if (map) sections.push(map)

  // --------------------------------------------------------- análises do catálogo
  for (const id of analysisIds) {
    const value = results.analyses?.[id]
    const d = definitionOf(id, t)
    if (value) {
      // Um arquivo de outra versão pode trazer um formato que esta não lê.
      try {
        sections.push(...d.sections(value, L))
      } catch {
        missing.push({ id: sectionOf[id], group: id === 'exactFit' ? 'quality' : 'more', title: d.name, needs: id, stale: true })
      }
    } else if (results.staleAnalyses?.includes(id)) missing.push({ id: sectionOf[id], group: id === 'exactFit' ? 'quality' : 'more', title: d.name, needs: id, stale: true })
  }

  // --------------------------------------------------------------------- bootstrap
  const boot = (id: string, title: string) => missing.push({ id, group: 'boot', title, needs: 'bootstrap', stale: results.staleBootstrap })
  if (!b) {
    boot('boot-paths', t('Significância dos caminhos', 'Path significance'))
    boot('boot-measurement', t('Significância de pesos e cargas', 'Weight and loading significance'))
    if (routes.length) boot('mediation', t('Mediação', 'Mediation'))
  } else {
    const level = Math.round((1 - (b.tails === 2 ? b.alpha : 2 * b.alpha)) * 100)
    const columns = [
      t('Amostra original (O)', 'Original sample (O)'), t('Média (M)', 'Sample mean (M)'), t('Desvio-padrão', 'Standard deviation'), t('Estatística t', 't statistic'),
      t('Valor-p', 'p value'), t(`IC ${level}% inferior`, `CI ${level}% lower`), t(`IC ${level}% superior`, `CI ${level}% upper`), t('Resultado', 'Result'),
    ]
    const crosses = (s: BootstrapStat) => s.low <= 0 && s.high >= 0
    const verdict = (s: BootstrapStat): Cell => {
      if (s.p === null) return { v: na }
      const sig = s.p < b.alpha
      if (sig === crosses(s)) return { v: t('limítrofe: p e intervalo divergem', 'borderline: p and interval disagree'), status: 'warn', tag: t('atenção', 'attention') }
      return sig ? { v: t('significativo', 'significant'), strong: true } : { v: t('não significativo', 'not significant') }
    }
    const statCells = (s: BootstrapStat): Cell[] => [num(s.original), num(s.mean), num(s.sd), num(s.t, { digits: 2 }), num(s.p, { p: true }), num(s.low), num(s.high), verdict(s)]
    const statTable = (rows: BootstrapRow[], name: (r: BootstrapRow) => string, corner: string, title?: string): Table => ({
      title, corner, columns, rows: rows.map((r) => ({ head: name(r), cells: statCells(r.stat) })),
    })
    const arrow = (r: BootstrapRow) => `${L(r.from)} → ${L(r.to)}`
    const pNote: Criterion = {
      text: t(`Valor-p derivado da estatística t, teste ${b.tails === 2 ? 'bicaudal' : 'unicaudal'}, nível de ${b.alpha * 100}%. ${upFirst(intervalName(b.interval, t))}.`, `p value derived from the t statistic, ${b.tails === 2 ? 'two' : 'one'}-tailed test, ${b.alpha * 100}% level. ${upFirst(intervalName(b.interval, t))}.`),
      source: `${b.samples.toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-US')} ${t('subamostras', 'subsamples')}`,
    }
    const subsamples = [
      book('65', t('Use 10.000 subamostras no resultado final; 1.000 bastam em análises intermediárias.', 'Use 10,000 subsamples for the final result; 1,000 are enough for intermediate analyses.')),
      other('hair2011', t('Mínimo de 5.000 subamostras.', 'At least 5,000 subsamples.')),
    ]
    const failedNote = b.failed ? [t(`${b.failed} subamostras não tiveram solução e ficaram de fora.`, `${b.failed} subsamples had no solution and were left out.`)] : []
    const relation = t('Relação', 'Relationship')
    const corrected = correctP(b.paths.map((r) => r.stat.p))
    const notSig = b.paths.filter((r) => !significant(r.stat, b.alpha))
    add({
      id: 'boot-paths', group: 'boot', title: t('Significância dos caminhos', 'Path significance'),
      lead: t('Testa se cada coeficiente é diferente de zero.', 'Tests whether each coefficient differs from zero.'),
      criteria: [
        book('117', t('O coeficiente é significativo a 5% quando o intervalo percentil de 95% não contém o zero.', 'The coefficient is significant at 5% when the 95% percentile interval does not contain zero.')),
        book('94', t('Valores críticos de t no teste bicaudal: 1,645 (10%), 1,960 (5%) e 2,576 (1%).', 'Critical t values in the two-tailed test: 1.645 (10%), 1.960 (5%) and 2.576 (1%).')),
        ...subsamples, pNote,
      ],
      bars: barsOf(t(`Coeficientes e intervalos de ${100 - (b.tails === 2 ? 1 : 2) * b.alpha * 100}%: quem cruza a linha do zero não é significativo`, `Coefficients and ${100 - (b.tails === 2 ? 1 : 2) * b.alpha * 100}% intervals: those crossing the zero line are not significant`), b.paths.map((r) => ({ name: arrow(r), v: r.stat.original, low: r.stat.low ?? undefined, high: r.stat.high ?? undefined, ...(significant(r.stat, b.alpha) ? {} : { status: 'warn' as const }) }))),
      distributions: b.paths.flatMap((r) => (r.histogram ? [{ name: arrow(r), histogram: r.histogram, original: r.stat.original, low: r.stat.low, high: r.stat.high }] : [])),
      tables: [
        statTable(b.paths, arrow, relation),
        {
          title: t('Outras formas do valor-p', 'Other forms of the p value'), corner: relation, detail: true,
          columns: [t('Valor-p derivado de t', 'p value from t'), t('Valor-p por proporção', 'p value by proportion'), t('Holm', 'Holm'), t('Bonferroni', 'Bonferroni')],
          rows: b.paths.map((r, i) => ({ head: arrow(r), cells: [num(r.stat.p, { p: true }), num(r.stat.pProportion, { p: true }), num(corrected.holm[i], { p: true }), num(corrected.bonferroni[i], { p: true })] })),
          note: t('Holm e Bonferroni compensam o fato de testar vários caminhos ao mesmo tempo, o que aumenta a chance de um resultado significativo por acaso. O Holm é menos rígido e controla o mesmo risco. A segunda coluna conta quantas subamostras trocaram de sinal, como faz o pacote seminr. O livro usa o valor derivado de t.', 'Holm and Bonferroni compensate for testing several paths at once, which raises the chance of a significant result by luck. Holm is less strict and controls the same risk. The second column counts how many subsamples changed sign, as the seminr package does. The book uses the value derived from t.'),
        },
      ],
      advice: [...failedNote, ...(notSig.length ? [t(`Sem apoio nos dados: ${notSig.map(arrow).join(', ')}. Relate mesmo assim; retirar um caminho só porque não foi significativo enviesa o modelo.`, `Not supported by the data: ${notSig.map(arrow).join(', ')}. Report them anyway; removing a path only because it was not significant biases the model.`)] : [])],
    })
    if (b.indirect.length)
      add({
        id: 'boot-indirect', group: 'boot', title: t('Significância dos efeitos indiretos', 'Significance of indirect effects'),
        lead: t('Testa os efeitos que passam por mediadores.', 'Tests the effects that go through mediators.'), criteria: [pNote],
        tables: [
          statTable(b.indirect, arrow, relation, t('Efeito indireto total', 'Total indirect effect')),
          statTable(b.specific, (r) => routeName([r.from, ...(r.via ?? []), r.to]), t('Trajeto', 'Route'), t('Efeitos indiretos específicos', 'Specific indirect effects')),
        ],
      })
    add({
      id: 'boot-totals', group: 'boot', title: t('Significância dos efeitos totais', 'Significance of total effects'),
      lead: t('Soma do efeito direto com os indiretos.', 'Sum of direct and indirect effects.'), criteria: [pNote], tables: [statTable(b.totals, arrow, relation)],
    })
    const loadingOf = new Map(b.loadings.map((r) => [`${r.from}|${r.to}`, r.stat]))
    const itemOf = (r: BootstrapRow) => itemAndOwner(spec, r).item
    const ownerOf = (r: BootstrapRow) => itemAndOwner(spec, r).owner
    const weakWeights = b.weights.filter((r) => mode.get(ownerOf(r)) === 'B' && !significant(r.stat, b.alpha))
    const measure = (r: BootstrapRow) => `${L(itemOf(r))} (${L(ownerOf(r))})`
    add({
      id: 'boot-measurement', group: 'boot', title: t('Significância de pesos e cargas', 'Weight and loading significance'),
      lead: t('Pesos decidem nos constructos formativos; cargas, nos reflexivos.', 'Weights matter for formative constructs; loadings, for reflective ones.'),
      criteria: [
        book('95', t('Peso formativo não significativo: mantenha o indicador se a carga for de 0,50 ou mais. Com carga menor e significativa, avalie a retirada. Com carga menor e não significativa, retire.', 'Nonsignificant formative weight: keep the indicator if its loading is 0.50 or higher. With a lower, significant loading, consider removal. With a lower, nonsignificant loading, remove it.')),
        book('96', t('Retirar um indicador formativo pode reduzir a validade de conteúdo. Decida também pela teoria, nunca só pelo número.', 'Removing a formative indicator may reduce content validity. Decide on theory too, never on the number alone.')),
        ...subsamples, pNote,
      ],
      tables: [statTable(b.weights, measure, t('Indicador', 'Indicator'), t('Pesos externos', 'Outer weights')), statTable(b.loadings, measure, t('Indicador', 'Indicator'), t('Cargas externas', 'Outer loadings'))],
      advice: weakWeights.map((r) => {
        const l = loadingOf.get(`${r.from}|${r.to}`) ?? loadingOf.get(`${r.to}|${r.from}`)
        const v = l?.original ?? e.loadings[e.indicators.indexOf(itemOf(r))]
        const text = (pt: string, en: string) => t(`${measure(r)}: peso não significativo e carga ${f(v)}. ${pt}`, `${measure(r)}: nonsignificant weight and loading ${f(v)}. ${en}`)
        return (v ?? 0) >= 0.5 ? text('Mantenha.', 'Keep it.')
          : l && significant(l, b.alpha) ? text('A carga é significativa: avalie a retirada e mantenha se o conteúdo for essencial.', 'The loading is significant: consider removal, and keep it if the content is essential.')
          : text('Retire o indicador.', 'Remove the indicator.')
      }),
    })
    const htmtTest = (r: BootstrapRow): Cell[] => {
      // Resultados anteriores à versão 1.1 só têm o limite do teste escolhido.
      const v = r.upper ?? r.stat.high
      const [low, similar] = [t('0,85', '0.85'), t('0,90', '0.90')]
      return [num(v, { status: htmtStatus(v) }), { v: v < 0.85 ? t(`abaixo de ${low}: constructos distintos`, `below ${low}: distinct constructs`) : v < 0.9 ? t(`abaixo de ${similar}: serve para constructos parecidos`, `below ${similar}: fine for similar constructs`) : v < 1 ? t('abaixo de 1: só o teste mais brando', 'below 1: only the more lenient test') : t('não se distinguem', 'not distinct') }]
    }
    const htmtRows = b.htmt.filter((r) => mode.get(r.from) === 'A' && mode.get(r.to) === 'A')
    if (htmtRows.length)
      add({
        id: 'boot-htmt', group: 'boot', title: t('Intervalo do HTMT', 'HTMT interval'),
        lead: t('Confirma a validade discriminante: o limite superior do intervalo deve ficar abaixo do corte.', 'Confirms discriminant validity: the upper bound of the interval should stay below the cutoff.'),
        criteria: [
          book('79', t('Limite superior abaixo de 0,85 (constructos distintos) ou 0,90 (parecidos).', 'Upper bound below 0.85 (distinct constructs) or 0.90 (similar ones).')),
          book('79', t('O teste é unicaudal: a 5%, corresponde ao limite superior do intervalo de 90%. A coluna do limite unicaudal já traz esse valor.', 'The test is one-tailed: at 5%, it corresponds to the upper bound of the 90% interval. The one-tailed bound column already shows this value.')),
          other('henseler2015', t('Teste mais brando: o limite superior deve ficar abaixo de 1.', 'More lenient test: the upper bound should be below 1.')),
          pNote,
        ],
        tables: [{
          corner: t('Par', 'Pair'), columns: ['HTMT', t('Média (M)', 'Sample mean (M)'), columns[5], columns[6], t(`Limite unicaudal ${100 - b.alpha * 100}%`, `One-tailed bound ${100 - b.alpha * 100}%`), t('Leitura', 'Reading')],
          rows: htmtRows.map((r) => ({ head: `${L(r.from)} – ${L(r.to)}`, cells: [num(r.stat.original), num(r.stat.mean), num(r.stat.low), num(r.stat.high), ...htmtTest(r)] })),
        }],
      })
    add({
      id: 'boot-r2', group: 'boot', title: t('Intervalo do R²', 'R² interval'),
      lead: t('Precisão com que o R² foi estimado.', 'Precision of the estimated R².'), criteria: [pNote],
      tables: [{
        corner: t('Constructo', 'Construct'), columns: ['R²', columns[1], columns[2], columns[5], columns[6]],
        rows: b.r2.map((r) => ({ head: L(r.to), cells: [num(r.stat.original), num(r.stat.mean), num(r.stat.sd), num(r.stat.low), num(r.stat.high)] })),
      }],
    })

    // Zhao, Lynch e Chen (2010): cruza o efeito específico com o direto.
    const mediated = b.specific.filter((r) => !interactions.has(r.from))
    if (mediated.length) {
      const typeOf = (r: BootstrapRow): { type: string; meaning: string } => {
        const d = b.paths.find((p) => p.from === r.from && p.to === r.to)?.stat
        const ind = significant(r.stat, b.alpha)
        if (!d) return ind
          ? { type: t('indireto significativo', 'indirect effect significant'), meaning: t('O modelo não tem caminho direto; não dá para dizer se a mediação é total ou parcial.', 'The model has no direct path; full and partial mediation cannot be told apart.') }
          : { type: t('indireto não significativo', 'indirect effect not significant'), meaning: t('Não há indício de mediação.', 'No evidence of mediation.') }
        const dir = significant(d, b.alpha)
        if (ind && dir) return d.original * r.stat.original > 0
          ? { type: t('complementar', 'complementary'), meaning: t('Mediação parcial: os dois efeitos existem e têm o mesmo sinal.', 'Partial mediation: both effects exist and point in the same direction.') }
          : { type: t('competitiva', 'competitive'), meaning: t('Mediação parcial: os dois efeitos existem, com sinais opostos.', 'Partial mediation: both effects exist and point in opposite directions.') }
        if (ind) return { type: t('só indireta', 'indirect-only'), meaning: t('Mediação total: o efeito passa inteiro pelo mediador.', 'Full mediation: the effect goes entirely through the mediator.') }
        if (dir) return { type: t('só direta', 'direct-only'), meaning: t('Sem mediação: só o efeito direto existe.', 'No mediation: only the direct effect exists.') }
        return { type: t('sem efeito', 'no effect'), meaning: t('Nem mediação nem efeito direto.', 'Neither mediation nor a direct effect.') }
      }
      add({
        next: results.analyses?.pcm || !triples(spec).length ? undefined : { analysis: 'pcm', question: t('O mediador ajuda mesmo a prever?', 'Does the mediator really help predict?') },
        id: 'mediation', group: 'boot', title: t('Mediação', 'Mediation'),
        lead: t('Classifica cada mediação pela significância do efeito indireto e do direto.', 'Classifies each mediation by the significance of the indirect and direct effects.'),
        criteria: [
          book('142-143', t('Primeiro o efeito indireto; se for significativo, o direto define se a mediação é parcial ou total.', 'First the indirect effect; if it is significant, the direct effect determines whether mediation is partial or full.'), ZHAO),
          book('143', t('O teste de Sobel não deve mais ser usado: a significância vem do bootstrapping do efeito indireto.', 'The Sobel test should no longer be used: significance comes from bootstrapping the indirect effect.')),
          other('hair2014', t('Pelo VAF: abaixo de 20%, sem mediação; de 20% a 80%, parcial; acima de 80%, total.', 'By VAF: below 20%, no mediation; 20% to 80%, partial; above 80%, full.')),
          pNote,
        ],
        tables: [{
          corner: t('Trajeto', 'Route'),
          columns: [t('Efeito indireto', 'Indirect effect'), t('Valor-p', 'p value'), t('Efeito direto', 'Direct effect'), t('Valor-p', 'p value'), t('VAF', 'VAF'), t('Tipo', 'Type'), t('O que significa', 'What it means')],
          rows: mediated.map((r) => {
            const d = b.paths.find((p) => p.from === r.from && p.to === r.to)?.stat
            const total = d ? d.original + r.stat.original : null
            const k = typeOf(r)
            // Com sinais opostos, a razão não é uma parcela e perde o sentido.
            const vaf = d && total && d.original * r.stat.original > 0 ? r.stat.original / total : null
            return {
              head: routeName([r.from, ...(r.via ?? []), r.to]),
              cells: [num(r.stat.original), num(r.stat.p, { p: true }), num(d?.original ?? null), num(d?.p ?? null, { p: true }), { v: vaf === null ? null : `${f(vaf * 100, 1)}%` }, { v: k.type, strong: true }, { v: k.meaning }],
            }
          }),
          note: t('VAF é a parte do efeito (direto mais este trajeto) que passa pelo mediador. É descritivo; a classificação não depende dele.', 'VAF is the share of the effect (direct plus this route) that goes through the mediator. It is descriptive; the classification does not depend on it.'),
        }],
      })
    }
  }

  // --------------------------------------------------------------------- moderação
  if (spec.interactions.length) {
    const rows: Row[] = []
    const slopes: Row[] = []
    const plots: SlopePlot[] = []
    for (const term of spec.interactions) {
      const { mean, sd } = facts.products[term.id]
      for (const [, to] of spec.paths.filter(([from]) => from === term.id)) {
        const j = at.get(to)!
        const [bx, bm, bi] = [term.iv, term.moderator, term.id].map((id) => e.paths[at.get(id)!][j] ?? 0)
        const s = b?.paths.find((r) => r.from === term.id && r.to === to)?.stat
        const f2 = e.f2[at.get(term.id)!][j]
        rows.push({
          head: `${L(term.id)} → ${L(to)}`,
          cells: [num(bi), num(bi * sd), num(f2), { v: f2 === null ? null : f2Name(f2, true) }, num(s?.t ?? null, { digits: 2 }), num(s?.p ?? null, { p: true })],
        })
        // O coeficiente já está na escala do produto dos escores padronizados.
        const y = (vx: number, vm: number) => bx * vx + bm * vm + bi * (vx * vm - mean)
        const lines = [-1, 0, 1].map((level) => ({
          level: level < 0 ? t('−1 DP', '−1 SD') : level > 0 ? t('+1 DP', '+1 SD') : t('média', 'mean'),
          low: y(-1, level), high: y(1, level), slope: bx + bi * level,
        }))
        plots.push({ title: `${L(term.iv)} → ${L(to)}`, x: L(term.iv), y: L(to), moderator: L(term.moderator), lines })
        slopes.push({ head: t(`${L(term.iv)} → ${L(to)}, com ${L(term.moderator)} em`, `${L(term.iv)} → ${L(to)}, with ${L(term.moderator)} at`), cells: lines.map((l) => num(l.slope)) })
      }
    }
    const extra = b?.conditional ? conditionalParts(b.conditional, facts.products, t, L) : null
    add({
      id: 'moderation', group: 'final', title: t('Moderação', 'Moderation'),
      lead: t('Mostra como o moderador muda a força de um caminho. Abordagem de dois estágios.', 'Shows how the moderator changes the strength of a path. Two-stage approach.'),
      criteria: [
        book('162', t('A moderação existe quando o efeito do termo de interação é significativo no bootstrapping.', 'Moderation exists when the effect of the interaction term is significant in bootstrapping.')),
        book('162', t('f² do termo de interação: 0,005 pequeno, 0,01 médio, 0,025 grande.', 'f² of the interaction term: 0.005 small, 0.01 medium, 0.025 large.'), KENNY),
        book('162', t('Os cortes gerais de f², 0,02, 0,15 e 0,35, não se aplicam ao termo de interação.', 'The general f² cutoffs, 0.02, 0.15 and 0.35, do not apply to the interaction term.')),
        ...(extra?.criteria ?? []),
      ],
      tables: [
        {
          title: t('Efeito de interação', 'Interaction effect'), corner: t('Termo', 'Term'),
          columns: [t('Coeficiente', 'Coefficient'), t('Coeficiente com termo padronizado', 'Coefficient with standardized term'), 'f²', t('Tamanho', 'Size'), t('Estatística t', 't statistic'), t('Valor-p', 'p value')],
          rows,
          note: t('O coeficiente principal usa o produto dos escores padronizados, como o seminr. Alguns programas padronizam também o produto; nesse caso, compare com a segunda coluna.', 'The main coefficient uses the product of the standardized scores, as seminr does. Some programs also standardize the product; in that case, compare with the second column.'),
        },
        // Com o bootstrapping, a tabela por nível traz os mesmos números e a significância.
        ...(extra ? [] : [{ title: t('Inclinações simples', 'Simple slopes'), corner: t('Caminho', 'Path'), columns: [t('−1 DP', '−1 SD'), t('média', 'mean'), t('+1 DP', '+1 SD')], rows: slopes }]),
        ...(extra?.tables ?? []),
      ],
      plots, scatters: extra?.scatters,
      advice: b ? (extra?.advice ?? []) : [t('Rode o Bootstrapping para saber se a interação é significativa.', 'Run Bootstrapping to know whether the interaction is significant.')],
    })
  }

  // -------------------------------------------------------------------- PLSpredict
  if (!prediction) missing.push({ id: 'predict-items', group: 'predict', title: 'PLSpredict', needs: 'predict', stale: results.stalePrediction })
  else {
    const p = prediction
    const targets = [...new Set(p.items.map((i) => i.construct))]
    const higherTargets = p.constructs.map((c) => c.construct).filter((c) => measured.some((m) => m.id === c && m.items[0].startsWith('c')))
    const beats = (i: (typeof p.items)[number]) => (i.plsRmse ?? Infinity) < (i.lmRmse ?? Infinity)
    const power = (items: typeof p.items): { text: string; status: Status } => {
      const n = items.filter(beats).length
      if (items.every((i) => (i.q2 ?? 0) <= 0)) return { text: t('nenhum: Q²predict não é positivo', 'none: Q²predict is not positive'), status: 'bad' }
      if (n === items.length) return { text: t('alto', 'high'), status: 'ok' }
      if (n >= items.length / 2) return { text: t('médio', 'medium'), status: 'ok' }
      return n ? { text: t('baixo', 'low'), status: 'warn' } : { text: t('nenhum', 'none'), status: 'bad' }
    }
    add({
      id: 'predict-items', group: 'predict', title: 'PLSpredict',
      lead: t('Erro de previsão em casos que ficaram fora da estimação, comparado ao de uma regressão linear (LM) sobre os mesmos indicadores.', 'Prediction error on cases left out of the estimation, compared with a linear regression (LM) on the same indicators.'),
      criteria: [
        book('121', t('RMSE do PLS menor que o do LM em todos os indicadores: poder alto; na maioria ou na metade: médio; na minoria: baixo; em nenhum: sem poder preditivo.', 'PLS RMSE lower than LM in all indicators: high power; in most or half: medium; in a minority: low; in none: no predictive power.')),
        book('120', t('Dez grupos e dez repetições. Concentre a leitura no constructo endógeno principal.', 'Ten folds and ten repetitions. Focus on the key endogenous construct.')),
        ...(p.cvpat ? [other('sharma2023', t('CVPAT: valor-p abaixo de 0,05 e erro menor que o da alternativa indicam que o modelo prevê melhor, e não por acaso.', 'CVPAT: a p-value below 0.05 and an error lower than that of the alternative indicate that the model predicts better, and not by chance.'))] : []),
        other('shmueli2019', t('Antes da comparação, o Q²predict precisa ser maior que zero: o modelo prevê melhor que a média.', 'Before the comparison, Q²predict must be above zero: the model predicts better than the mean.')),
      ],
      advice: [...(spec.dimensions ? [t('Modelo com constructo de ordem superior: a regressão linear usa os indicadores das dimensões. Não há procedimento publicado para o PLSpredict neste caso; leia o resultado com cautela.', 'Model with a higher-order construct: the linear regression uses the indicators of the dimensions. There is no published procedure for PLSpredict in this case; read the result with caution.')] : []), ...(higherTargets.length ? [t(`${higherTargets.map(L).join(', ')} não tem indicadores próprios: conta só o Q²predict do constructo.`, `${higherTargets.map(L).join(', ')} has no indicators of its own: only the construct Q²predict counts.`)] : [])],
      tables: [
        {
          title: t('Conclusão por constructo', 'Conclusion by construct'), corner: t('Constructo', 'Construct'), columns: [t('Indicadores em que o PLS erra menos', 'Indicators where PLS errs less'), t('Poder preditivo', 'Predictive power'), t('Q²predict do constructo', 'Construct Q²predict')],
          rows: [...targets, ...higherTargets].map((c) => {
            const q2 = p.constructs.find((x) => x.construct === c)?.q2 ?? null
            if (higherTargets.includes(c)) return { head: L(c), cells: [{ v: na }, { v: na }, num(q2, { status: q2 === null ? undefined : q2 > 0 ? 'ok' : 'bad' })] }
            const items = p.items.filter((i) => i.construct === c)
            const w = power(items)
            return { head: L(c), cells: [{ v: `${items.filter(beats).length} ${t('de', 'of')} ${items.length}` }, { v: w.text, status: w.status, tag: ' ' }, num(q2)] }
          }),
        },
        ...(p.cvpat ? [{
          title: t('O modelo prevê melhor que alternativas simples?', 'Does the model predict better than simple alternatives?'), corner: t('Constructo', 'Construct'),
          columns: [t('Erro do PLS', 'PLS error'), t('Erro da média', 'Error of the mean'), t('Valor-p', 'P-value'), t('Erro da regressão', 'Regression error'), t('Valor-p', 'P-value'), t('Leitura', 'Reading')],
          rows: p.cvpat.map((c): Row => {
            const wins = (other: number, q: number | null) => (q ?? 1) < 0.05 && c.pls < other
            const loses = (other: number, q: number | null) => (q ?? 1) < 0.05 && c.pls > other
            const read: Cell = !wins(c.mean, c.pMean) ? { v: t('não supera a média', 'does not beat the mean'), status: 'bad', tag: ' ' }
              : wins(c.lm, c.pLm) ? { v: t('supera a média e a regressão', 'beats the mean and the regression'), status: 'ok', tag: ' ' }
              : loses(c.lm, c.pLm) ? { v: t('supera a média, mas perde da regressão', 'beats the mean, but loses to the regression'), status: 'warn', tag: ' ' }
              : { v: t('supera a média e empata com a regressão', 'beats the mean and ties with the regression'), status: 'ok', tag: ' ' }
            return { head: c.construct ? L(c.construct) : t('Modelo inteiro', 'Whole model'), cells: [num(c.pls), num(c.mean), { v: c.pMean, p: true }, num(c.lm), { v: c.pLm, p: true }, read] }
          }),
          note: t('Teste CVPAT: compara, caso a caso, o erro ao quadrado. Superar a média é o mínimo; superar a regressão é o ideal.', 'CVPAT test: compares the squared error case by case. Beating the mean is the minimum; beating the regression is the ideal.'),
        }] : []),
        {
          title: t('Indicadores', 'Indicators'), corner: t('Indicador', 'Indicator'),
          columns: ['Q²predict', 'PLS RMSE', 'LM RMSE', t('PLS − LM (RMSE)', 'PLS − LM (RMSE)'), 'PLS MAE', 'LM MAE', t('PLS − LM (MAE)', 'PLS − LM (MAE)')],
          rows: p.items.map((i) => ({
            head: L(i.indicator),
            cells: [
              num(i.q2, { status: i.q2 === null ? undefined : i.q2 > 0 ? 'ok' : 'bad' }), num(i.plsRmse), num(i.lmRmse),
              num(i.plsRmse !== null && i.lmRmse !== null ? i.plsRmse - i.lmRmse : null, { status: beats(i) ? 'ok' : 'warn', tag: beats(i) ? t('PLS erra menos', 'PLS errs less') : t('LM erra menos', 'LM errs less') }),
              num(i.plsMae), num(i.lmMae), num(i.plsMae !== null && i.lmMae !== null ? i.plsMae - i.lmMae : null),
            ],
          })),
          note: t(`${p.folds} grupos, ${p.reps} ${p.reps === 1 ? 'repetição' : 'repetições'}, semente ${p.seed}. Use o MAE em vez do RMSE se os erros forem muito assimétricos.`, `${p.folds} folds, ${p.reps} ${p.reps === 1 ? 'repetition' : 'repetitions'}, seed ${p.seed}. Use MAE instead of RMSE if the errors are highly skewed.`),
        },
      ],
    })
  }

  // ------------------------------------------------------------------ configuração
  const written = writeUp(e, input, results, settings, lang)
  add({
    id: 'writeup', group: 'config', title: t('Texto dos resultados', 'Results text'),
    lead: t('Um rascunho com os números deste relatório, no padrão ABNT. Copie, leia com calma e complete com a teoria e a discussão, que são suas.', 'A draft with the numbers of this report, in APA style. Copy it, read it carefully and complete it with the theory and the discussion, which are yours.'),
    text: written.map(({ title, text }) => ({ title, text })), refs: written[0].refs, tables: [],
    advice: b ? [] : [t('Rode o Bootstrapping para que o texto traga a significância dos caminhos.', 'Run Bootstrapping so that the text includes the significance of the paths.')],
  })
  const pair = (head: string, v: string | number): Row => ({ head, cells: [{ v, digits: 0 }] })
  add({
    id: 'config', group: 'config', title: t('Configuração do cálculo', 'Calculation settings'),
    lead: t('Tudo o que é preciso relatar para que outra pessoa repita a análise.', 'Everything that must be reported for someone else to repeat the analysis.'),
    criteria: [book('18', t('Com menos de 5% de ausentes por indicador, substituir pela média muda pouco o resultado.', 'With less than 5% missing per indicator, mean replacement changes the result very little.')),
      ...(settings.estimation === 'ordinal' ? [other('schuberth2018ord', t('Itens com poucas categorias distorcem a correlação comum. A policórica supõe uma variável contínua por trás de cada item.', 'Items with few categories distort the ordinary correlation. The polychoric one assumes a continuous variable behind each item.'))] : []),
      ...(settings.estimation === 'robust' ? [other('schamberger2020', t('Correlações robustas protegem o PLS-SEM de casos extremos que não vêm da população estudada.', 'Robust correlations protect PLS-SEM from extreme cases that do not come from the population studied.'))] : []),
      ...(settings.estimation === 'gsca' ? [other('hwang2004', t('A GSCA minimiza, com um só critério, o erro da mensuração e o dos caminhos.', 'GSCA minimizes, with a single criterion, the error of the measurement and of the paths.'))] : []),
      ...(spec.weighted ? [other('becker2016', t('Os pesos amostrais corrigem amostras em que alguns grupos têm mais ou menos gente do que na população.', 'Sampling weights correct samples in which some groups have more or fewer people than in the population.'))] : []),
    ],
    tables: [{
      corner: t('Item', 'Item'), columns: [t('Valor', 'Value')],
      rows: [
        pair(t('Modelo', 'Model'), model.name), pair(t('Dados', 'Data'), facts.data), pair(t('Casos no arquivo', 'Cases in the file'), facts.rows), pair(t('Casos usados', 'Cases used'), e.n),
        pair(t('Células ausentes nos indicadores usados', 'Missing cells in the indicators used'), facts.lost),
        pair(t('Tratamento de ausentes', 'Missing value treatment'), spec.missing === 'mean' ? t('substituição pela média', 'mean replacement') : t('exclusão do caso', 'casewise deletion')),
        pair(t('Tipo de estimação', 'Estimation type'), settingValue('estimation', settings.estimation, t)),
        ...(spec.method ? [] : [pair(t('Esquema de ponderação', 'Weighting scheme'), settingValue('scheme', settings.scheme, t))]),
        ...(settings.weights && spec.weighted ? [pair(t('Pesos amostrais', 'Sampling weights'), settings.weights)] : []),
        ...(spec.dimensions ? [pair(t('Constructos de ordem superior', 'Higher-order constructs'), t('dois estágios, abordagem disjunta', 'two stages, disjoint approach'))] : []),
        pair(t('Iterações até convergir', 'Iterations to converge'), e.iterations), pair(t('Convergiu', 'Converged'), e.converged ? t('sim', 'yes') : t('não', 'no')),
        pair(t('Critério de parada', 'Stop criterion'), settingValue('stopCriterion', settings.stopCriterion, t)),
        pair(t('Motor da estimação', 'Estimation engine'), engineFull(e.engine, e.engineVersion, t)),
        ...(b ? [pair('Bootstrapping', t(`${b.samples} subamostras, semente ${b.seed}, ${intervalName(b.interval, t)}, ${b.tails === 2 ? 'bicaudal' : 'unicaudal'}, ${b.alpha * 100}%, ${engineLabel(b.engine, t)}`, `${b.samples} subsamples, seed ${b.seed}, ${intervalName(b.interval, t)}, ${b.tails === 2 ? 'two' : 'one'}-tailed, ${b.alpha * 100}%, ${engineLabel(b.engine, t)}`))] : []),
        ...(prediction ? [pair('PLSpredict', t(`${prediction.folds} grupos, ${prediction.reps} ${prediction.reps === 1 ? 'repetição' : 'repetições'}, semente ${prediction.seed}, ${prediction.technique === 'direct' ? 'antecedentes diretos' : 'antecedentes mais remotos'}, ${engineLabel(prediction.engine, t)}`, `${prediction.folds} folds, ${prediction.reps} ${prediction.reps === 1 ? 'repetition' : 'repetitions'}, seed ${prediction.seed}, ${prediction.technique === 'direct' ? 'direct antecedents' : 'earliest antecedents'}, ${engineLabel(prediction.engine, t)}`))] : []),
      ],
    }],
  })
  sections.push(checklist(sections, missing, { reflective: measured.some((c) => c.mode === 'A' && !single.has(c.id)), formative: measured.some((c) => c.mode === 'B' && !single.has(c.id)), mediation: routes.length > 0, moderation: interactions.size > 0 }, t))
  return { sections: [summary(sections, facts, e, input, t, L, r2Name, endogenous), ...order(sections).map((s) => (facts.matrix && beyondMatrix.has(s.id) ? { ...s, advice: [matrixNotice(t), ...s.advice] } : s))], missing }
}

/** Só os valores que existem; sem nenhum, não há gráfico. */
function barsOf(title: string, rows: { name: string; v: number | null; low?: number; high?: number; status?: Status }[], limit: Partial<Pick<BarPlot, 'limit' | 'limitName'>> = {}): BarPlot[] {
  const list = rows.flatMap((r) => (r.v === null ? [] : [{ ...r, v: r.v }]))
  return list.length ? [{ title, rows: list, ...limit }] : []
}

/** FIT de Hwang e Takane (2004), sobre itens e constructos juntos. */
export function gscaFit(e: Pick<Estimate, 'loadings' | 'r2' | 'indicators' | 'ids'>, spec: EngineInput['spec']): number {
  const formative = new Set(spec.constructs.filter((c) => c.mode === 'B' && c.items.length > 1).flatMap((c) => c.items))
  const items = e.loadings.reduce<number>((s, v, i) => s + (formative.has(e.indicators[i]) ? 0 : (v ?? 0) ** 2), 0)
  return (items + e.r2.reduce<number>((s, v) => s + (v ?? 0), 0)) / (e.loadings.length + e.ids.length)
}

/** A moderação é calculada depois do bootstrap, mas é lida junto dos resultados finais. */
const GROUPS = ['overview', 'final', 'quality', 'boot', 'predict', 'more', 'config']
const order = (s: Section[]) => [...s].sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group))

/** Conta os sinais das outras seções: o usuário vê primeiro onde olhar. */
function summary(sections: Section[], facts: ReportFacts, e: Estimate, input: EngineInput, t: (pt: string, en: string) => string, L: (id: string) => string, r2Name: (v: number | null) => string, endogenous: string[]): Section {
  const checks: Row[] = sections.filter((s) => s.id !== 'checklist').flatMap((s) => {
    const cells = s.tables.flatMap((x) => x.rows.flatMap((r) => r.cells)).filter((c) => c.status)
    if (!cells.length) return []
    const [bad, warn] = [cells.filter((c) => c.status === 'bad').length, cells.filter((c) => c.status === 'warn').length]
    return [{
      head: s.title,
      cells: [
        { v: cells.length, digits: 0 }, { v: warn, digits: 0 }, { v: bad, digits: 0 },
        { v: bad ? t('há critério não atendido', 'some criterion not met') : warn ? t('há pontos de atenção', 'some points need attention') : t('todos atendidos', 'all met'), status: bad ? 'bad' : warn ? 'warn' : 'ok', tag: ' ' },
      ],
    }]
  })
  const at = (id: string) => e.ids.indexOf(id)
  return {
    id: 'summary', group: 'overview', title: t('Resumo', 'Summary'),
    lead: t(`${e.n} casos, ${input.spec.constructs.length + (input.spec.dimensions?.length ?? 0)} constructos, ${input.spec.paths.length} caminhos. O algoritmo ${e.converged ? 'convergiu' : 'não convergiu'} em ${e.iterations} iterações.`, `${e.n} cases, ${input.spec.constructs.length + (input.spec.dimensions?.length ?? 0)} constructs, ${input.spec.paths.length} paths. The algorithm ${e.converged ? 'converged' : 'did not converge'} in ${e.iterations} iterations.`),
    criteria: [],
    tables: [
      {
        title: t('Variância explicada', 'Explained variance'), corner: t('Constructo', 'Construct'), columns: ['R²', t('R² ajustado', 'Adjusted R²'), t('Leitura', 'Reading')],
        rows: endogenous.map((id) => ({ head: L(id), cells: [{ v: e.r2[at(id)] }, { v: e.r2adj[at(id)] }, { v: r2Name(e.r2[at(id)]) }] })),
      },
      { title: t('Verificação dos critérios', 'Criteria check'), corner: t('Seção', 'Section'), columns: [t('Valores avaliados', 'Values assessed'), t('Atenção', 'Attention'), t('Não atendem', 'Not met'), t('Situação', 'Status')], rows: checks },
    ],
    advice: [
      ...(facts.matrix ? [matrixNotice(t)] : []),
      ...(e.converged ? [] : [t('O algoritmo não convergiu. Aumente o máximo de iterações nas opções ou revise o modelo.', 'The algorithm did not converge. Increase the maximum iterations in the options or review the model.')]),
    ],
  }
}
