import type { Estimate } from '../contract/engine.ts'
import type { BootstrapStat } from '../core/bootstrap.ts'
import { constructScores } from '../core/estimate.ts'
import { mediatedRoutes } from '../core/summary.ts'
import { formatNumber, translator, type Lang } from '../i18n.ts'
import { engineLabel } from './names.ts'
import type { EngineInput } from '../model/toEngine.ts'
import { isMissing, type Dataset, type Model, type Settings } from '../model/types.ts'
import type { Results } from '../state/analysis.ts'
import type { BootstrapRow } from '../state/project.ts'
import type { Cell, Criterion, Missing, Row, Section, SlopePlot, Status, Table } from './types.ts'

const HAIR = 'Hair et al. (2022)'

export interface ReportInput {
  model: Model
  dataset: Dataset
  settings: Settings
  results: Results
  lang: Lang
}

const range = (v: number | null, bad: number, ok: number, tooHigh?: number): Status | undefined =>
  v === null ? undefined : v < bad ? 'bad' : v < ok || (tooHigh !== undefined && v > tooHigh) ? 'warn' : 'ok'

export const significant = (s: Pick<BootstrapStat, 'p'>, alpha: number) => s.p !== null && s.p < alpha

export function buildReport({ model, dataset, settings, results, lang }: ReportInput): { sections: Section[]; missing: Missing[] } {
  const { estimate: e, input, bootstrap: b, prediction } = results
  if (!e || !input) return { sections: [], missing: [] }
  const t = translator(lang)
  const f = (v: number | null, d = 3) => formatNumber(v, lang, d)
  const L = (id: string) => input.label[id] ?? id
  const at = new Map(e.ids.map((id, i) => [id, i]))
  const { spec } = input
  const measured = spec.constructs
  const mode = new Map(measured.map((c) => [c.id, c.mode]))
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
      rows: square((i, j) => num(e.paths[i][j] === 0 && !spec.paths.some(([a, c]) => a === all[i] && c === all[j]) ? null : e.paths[i][j]), sources, endogenous),
    }],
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
      { text: t('Carga de 0,708 ou mais: o constructo explica ao menos metade da variância do indicador.', 'Loading of 0.708 or higher: the construct explains at least half of the indicator’s variance.'), source: HAIR },
      { text: t('Entre 0,40 e 0,708: retire só se isso elevar a AVE ou a confiabilidade acima do mínimo. Abaixo de 0,40: retire.', 'Between 0.40 and 0.708: remove only if this raises AVE or reliability above the threshold. Below 0.40: remove.'), source: HAIR },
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
    id: 'weights', group: 'final', title: t('Pesos externos', 'Outer weights'),
    lead: t('Contribuição de cada indicador para o escore do constructo. É o critério principal dos constructos formativos.', 'Contribution of each indicator to the construct score. It is the main criterion for formative constructs.'),
    criteria: [{ text: t('Em constructos formativos, o peso deve ser significativo no bootstrapping. Se não for, mantenha o indicador quando a carga for de 0,50 ou mais.', 'In formative constructs, the weight should be significant in bootstrapping. If it is not, keep the indicator when its loading is 0.50 or higher.'), source: HAIR }],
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
      { text: t('0,75 substancial, 0,50 moderado, 0,25 fraco. São referências gerais; compare com estudos da sua área, em que valores menores podem ser aceitáveis.', '0.75 substantial, 0.50 moderate, 0.25 weak. These are general references; compare with studies in your field, where lower values may be acceptable.'), source: 'Hair, Ringle & Sarstedt (2011)' },
    ],
    tables: [{
      corner: t('Constructo', 'Construct'), columns: ['R²', t('R² ajustado', 'Adjusted R²'), t('Leitura', 'Reading')],
      rows: endogenous.map((id) => ({ head: L(id), cells: [num(e.r2[at.get(id)!]), num(e.r2adj[at.get(id)!]), { v: r2Name(e.r2[at.get(id)!]) }] })),
    }],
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
      { text: t('0,02 pequeno, 0,15 médio, 0,35 grande.', '0.02 small, 0.15 medium, 0.35 large.'), source: 'Cohen (1988)' },
      ...(lockedNote ? [{ text: t('Para termos de interação: 0,005 pequeno, 0,01 médio, 0,025 grande.', 'For interaction terms: 0.005 small, 0.01 medium, 0.025 large.'), source: 'Kenny (2018)' }] : []),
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
      id: 'reliability', group: 'quality', title: t('Confiabilidade e validade convergente', 'Reliability and convergent validity'),
      lead: t('Consistência interna dos indicadores e variância que eles compartilham com o constructo. Vale só para constructos reflexivos com mais de um indicador.', 'Internal consistency of the indicators and the variance they share with the construct. Applies only to reflective constructs with more than one indicator.'),
      criteria: [
        { text: t('Alfa, ρA e ρC entre 0,70 e 0,95. De 0,60 a 0,70 é aceitável em pesquisa exploratória. Acima de 0,95 indica itens redundantes.', 'Alpha, ρA and ρC between 0.70 and 0.95. From 0.60 to 0.70 is acceptable in exploratory research. Above 0.95 suggests redundant items.'), source: HAIR },
        { text: t('AVE de 0,50 ou mais.', 'AVE of 0.50 or higher.'), source: HAIR },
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
    const crossBad = reflective.filter((i) => {
      const own = Math.abs(e.loadings[i.k] ?? 0)
      return measured.some((c) => c.id !== i.c.id && Math.abs(e.crossLoadings[i.k][at.get(c.id)!] ?? 0) >= own)
    })
    add({
      id: 'discriminant', group: 'quality', title: t('Validade discriminante', 'Discriminant validity'),
      lead: t('Verifica se cada constructo é de fato diferente dos outros. O HTMT é o critério recomendado; os outros dois vêm para comparação.', 'Checks whether each construct is truly distinct from the others. HTMT is the recommended criterion; the other two are provided for comparison.'),
      criteria: [
        { text: t('HTMT abaixo de 0,85 para constructos conceitualmente distintos e abaixo de 0,90 para constructos parecidos.', 'HTMT below 0.85 for conceptually distinct constructs and below 0.90 for similar constructs.'), source: 'Henseler, Ringle & Sarstedt (2015)' },
        { text: t('Fornell-Larcker: a raiz da AVE (diagonal) deve superar as correlações com os outros constructos.', 'Fornell-Larcker: the square root of the AVE (diagonal) should exceed the correlations with the other constructs.'), source: 'Fornell & Larcker (1981)' },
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
  add({
    id: 'vif', group: 'quality', title: t('Colinearidade (VIF)', 'Collinearity (VIF)'),
    lead: t('Mostra se preditores ou indicadores repetem a mesma informação, o que distorce pesos e coeficientes.', 'Shows whether predictors or indicators carry the same information, which distorts weights and coefficients.'),
    criteria: [{ text: t('VIF abaixo de 3 é o ideal. De 3 a 5, possível problema. De 5 em diante, colinearidade crítica.', 'VIF below 3 is ideal. From 3 to 5, a possible problem. From 5 on, critical collinearity.'), source: HAIR }],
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
    ],
    advice: highVif.length ? [t(`Colinearidade crítica em: ${highVif.join(', ')}. Retire ou combine os elementos redundantes.`, `Critical collinearity in: ${highVif.join(', ')}. Remove or combine the redundant elements.`)] : [],
  })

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
      text: t(`Valor-p derivado da estatística t, teste ${b.tails === 2 ? 'bicaudal' : 'unicaudal'}, nível de ${b.alpha * 100}%. Intervalo percentil.`, `p value derived from the t statistic, ${b.tails === 2 ? 'two' : 'one'}-tailed test, ${b.alpha * 100}% level. Percentile interval.`),
      source: `${b.samples.toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-US')} ${t('subamostras', 'subsamples')}`,
    }
    const failedNote = b.failed ? [t(`${b.failed} subamostras não tiveram solução e ficaram de fora.`, `${b.failed} subsamples had no solution and were left out.`)] : []
    const relation = t('Relação', 'Relationship')
    const notSig = b.paths.filter((r) => !significant(r.stat, b.alpha))
    add({
      id: 'boot-paths', group: 'boot', title: t('Significância dos caminhos', 'Path significance'),
      lead: t('Testa se cada coeficiente é diferente de zero.', 'Tests whether each coefficient differs from zero.'), criteria: [pNote],
      tables: [
        statTable(b.paths, arrow, relation),
        {
          title: t('Valor-p por proporção', 'p value by proportion'), corner: relation, columns: [t('Valor-p derivado de t', 'p value from t'), t('Valor-p por proporção', 'p value by proportion')],
          rows: b.paths.map((r) => ({ head: arrow(r), cells: [num(r.stat.p, { p: true }), num(r.stat.pProportion, { p: true })] })),
          note: t('A segunda coluna conta quantas subamostras trocaram de sinal, como faz o pacote seminr. O livro usa o valor derivado de t.', 'The second column counts how many subsamples changed sign, as the seminr package does. The book uses the value derived from t.'),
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
    // Em `weight` e `loading`, um dos lados é o indicador e o outro, o constructo.
    const itemOf = (r: BootstrapRow) => (r.from.startsWith('x') ? r.from : r.to)
    const ownerOf = (r: BootstrapRow) => (r.from.startsWith('x') ? r.to : r.from)
    const weakWeights = b.weights.filter((r) => mode.get(ownerOf(r)) === 'B' && !significant(r.stat, b.alpha))
    const measure = (r: BootstrapRow) => `${L(itemOf(r))} (${L(ownerOf(r))})`
    add({
      id: 'boot-measurement', group: 'boot', title: t('Significância de pesos e cargas', 'Weight and loading significance'),
      lead: t('Pesos decidem nos constructos formativos; cargas, nos reflexivos.', 'Weights matter for formative constructs; loadings, for reflective ones.'),
      criteria: [pNote, { text: t('Peso formativo não significativo: mantenha o indicador se a carga for de 0,50 ou mais, ou se ela for significativa e o conteúdo for importante. Caso contrário, retire.', 'Nonsignificant formative weight: keep the indicator if its loading is 0.50 or higher, or if the loading is significant and the content matters. Otherwise, remove it.'), source: HAIR }],
      tables: [statTable(b.weights, measure, t('Indicador', 'Indicator'), t('Pesos externos', 'Outer weights')), statTable(b.loadings, measure, t('Indicador', 'Indicator'), t('Cargas externas', 'Outer loadings'))],
      advice: weakWeights.map((r) => {
        const l = loadingOf.get(`${r.from}|${r.to}`) ?? loadingOf.get(`${r.to}|${r.from}`)
        const v = l?.original ?? e.loadings[e.indicators.indexOf(itemOf(r))]
        const text = (pt: string, en: string) => t(`${measure(r)}: peso não significativo e carga ${f(v)}. ${pt}`, `${measure(r)}: nonsignificant weight and loading ${f(v)}. ${en}`)
        return (v ?? 0) >= 0.5 ? text('Mantenha.', 'Keep it.')
          : l && significant(l, b.alpha) ? text('A carga é significativa: mantenha se o conteúdo for importante.', 'The loading is significant: keep it if the content matters.')
          : text('Retire o indicador.', 'Remove the indicator.')
      }),
    })
    const htmtRows = b.htmt.filter((r) => mode.get(r.from) === 'A' && mode.get(r.to) === 'A')
    if (htmtRows.length)
      add({
        id: 'boot-htmt', group: 'boot', title: t('Intervalo do HTMT', 'HTMT interval'),
        lead: t('Confirma a validade discriminante: o limite superior do intervalo deve ficar abaixo do corte.', 'Confirms discriminant validity: the upper bound of the interval should stay below the cutoff.'),
        criteria: [{ text: t('Limite superior abaixo de 0,85 (constructos distintos) ou 0,90 (parecidos).', 'Upper bound below 0.85 (distinct constructs) or 0.90 (similar ones).'), source: HAIR }, pNote],
        tables: [{
          corner: t('Par', 'Pair'), columns: ['HTMT', t('Média (M)', 'Sample mean (M)'), columns[5], columns[6]],
          rows: htmtRows.map((r) => ({ head: `${L(r.from)} – ${L(r.to)}`, cells: [num(r.stat.original), num(r.stat.mean), num(r.stat.low), num(r.stat.high, { status: htmtStatus(r.stat.high) })] })),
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
        id: 'mediation', group: 'boot', title: t('Mediação', 'Mediation'),
        lead: t('Classifica cada mediação pela significância do efeito indireto e do direto.', 'Classifies each mediation by the significance of the indirect and direct effects.'),
        criteria: [{ text: t('Primeiro o efeito indireto; se for significativo, o direto define se a mediação é parcial ou total.', 'First the indirect effect; if it is significant, the direct effect determines whether mediation is partial or full.'), source: 'Zhao, Lynch & Chen (2010)' }, pNote],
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
    const { products } = constructScores(spec, input.data)
    const rows: Row[] = []
    const slopes: Row[] = []
    const plots: SlopePlot[] = []
    for (const term of spec.interactions) {
      const { mean, sd } = products.get(term.id)!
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
    add({
      id: 'moderation', group: 'final', title: t('Moderação', 'Moderation'),
      lead: t('Mostra como o moderador muda a força de um caminho. Abordagem de dois estágios.', 'Shows how the moderator changes the strength of a path. Two-stage approach.'),
      criteria: [{ text: t('f² do termo de interação: 0,005 pequeno, 0,01 médio, 0,025 grande.', 'f² of the interaction term: 0.005 small, 0.01 medium, 0.025 large.'), source: 'Kenny (2018)' }],
      tables: [
        {
          title: t('Efeito de interação', 'Interaction effect'), corner: t('Termo', 'Term'),
          columns: [t('Coeficiente', 'Coefficient'), t('Coeficiente com termo padronizado', 'Coefficient with standardized term'), 'f²', t('Tamanho', 'Size'), t('Estatística t', 't statistic'), t('Valor-p', 'p value')],
          rows,
          note: t('O coeficiente principal usa o produto dos escores padronizados, como o seminr. Alguns programas padronizam também o produto; nesse caso, compare com a segunda coluna.', 'The main coefficient uses the product of the standardized scores, as seminr does. Some programs also standardize the product; in that case, compare with the second column.'),
        },
        { title: t('Inclinações simples', 'Simple slopes'), corner: t('Caminho', 'Path'), columns: [t('−1 DP', '−1 SD'), t('média', 'mean'), t('+1 DP', '+1 SD')], rows: slopes },
      ],
      plots,
      advice: b ? [] : [t('Rode o Bootstrapping para saber se a interação é significativa.', 'Run Bootstrapping to know whether the interaction is significant.')],
    })
  }

  // -------------------------------------------------------------------- PLSpredict
  if (!prediction) missing.push({ id: 'predict-items', group: 'predict', title: 'PLSpredict', needs: 'predict', stale: results.stalePrediction })
  else {
    const p = prediction
    const targets = [...new Set(p.items.map((i) => i.construct))]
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
        { text: t('Q²predict acima de zero: o modelo prevê melhor que a média.', 'Q²predict above zero: the model predicts better than the mean.'), source: 'Shmueli et al. (2019)' },
        { text: t('RMSE do PLS menor que o do LM em todos os indicadores: poder alto; na maioria: médio; na minoria: baixo; em nenhum: sem poder preditivo.', 'PLS RMSE lower than LM in all indicators: high power; in most: medium; in a minority: low; in none: no predictive power.'), source: 'Shmueli et al. (2019)' },
      ],
      tables: [
        {
          title: t('Conclusão por constructo', 'Conclusion by construct'), corner: t('Constructo', 'Construct'), columns: [t('Indicadores em que o PLS erra menos', 'Indicators where PLS errs less'), t('Poder preditivo', 'Predictive power'), t('Q²predict do constructo', 'Construct Q²predict')],
          rows: targets.map((c) => {
            const items = p.items.filter((i) => i.construct === c)
            const w = power(items)
            return { head: L(c), cells: [{ v: `${items.filter(beats).length} ${t('de', 'of')} ${items.length}` }, { v: w.text, status: w.status, tag: ' ' }, num(p.constructs.find((x) => x.construct === c)?.q2 ?? null)] }
          }),
        },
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
  const used = new Set(model.constructs.flatMap((c) => c.items))
  const lost = dataset.columns.filter((c) => used.has(c.name) && c.kind === 'number').reduce((s, c) => s + (c.values as (number | null)[]).filter((v) => isMissing(v, dataset.missingCodes)).length, 0)
  const pair = (head: string, v: string | number): Row => ({ head, cells: [{ v, digits: 0 }] })
  add({
    id: 'config', group: 'config', title: t('Configuração do cálculo', 'Calculation settings'),
    lead: t('Tudo o que é preciso relatar para que outra pessoa repita a análise.', 'Everything that must be reported for someone else to repeat the analysis.'),
    tables: [{
      corner: t('Item', 'Item'), columns: [t('Valor', 'Value')],
      rows: [
        pair(t('Modelo', 'Model'), model.name), pair(t('Dados', 'Data'), dataset.name), pair(t('Casos no arquivo', 'Cases in the file'), dataset.rows), pair(t('Casos usados', 'Cases used'), e.n),
        pair(t('Células ausentes nos indicadores usados', 'Missing cells in the indicators used'), lost),
        pair(t('Tratamento de ausentes', 'Missing value treatment'), settings.missing === 'mean' ? t('substituição pela média', 'mean replacement') : t('exclusão do caso', 'casewise deletion')),
        pair(t('Esquema de ponderação', 'Weighting scheme'), settings.scheme === 'path' ? t('caminhos', 'path') : t('fatorial', 'factor')),
        pair(t('Iterações até convergir', 'Iterations to converge'), e.iterations), pair(t('Convergiu', 'Converged'), e.converged ? t('sim', 'yes') : t('não', 'no')),
        pair(t('Critério de parada', 'Stop criterion'), `10^-${settings.stopCriterion}`),
        pair(t('Motor da estimação', 'Estimation engine'), `${engineLabel(e.engine, t)}, ${e.engineVersion}`),
        ...(b ? [pair('Bootstrapping', t(`${b.samples} subamostras, semente ${b.seed}, intervalo percentil, ${b.tails === 2 ? 'bicaudal' : 'unicaudal'}, ${b.alpha * 100}%, ${engineLabel(b.engine, t)}`, `${b.samples} subsamples, seed ${b.seed}, percentile interval, ${b.tails === 2 ? 'two' : 'one'}-tailed, ${b.alpha * 100}%, ${engineLabel(b.engine, t)}`))] : []),
        ...(prediction ? [pair('PLSpredict', t(`${prediction.folds} grupos, ${prediction.reps} ${prediction.reps === 1 ? 'repetição' : 'repetições'}, semente ${prediction.seed}, ${prediction.technique === 'direct' ? 'antecedentes diretos' : 'antecedentes mais remotos'}, ${engineLabel(prediction.engine, t)}`, `${prediction.folds} folds, ${prediction.reps} ${prediction.reps === 1 ? 'repetition' : 'repetitions'}, seed ${prediction.seed}, ${prediction.technique === 'direct' ? 'direct antecedents' : 'earliest antecedents'}, ${engineLabel(prediction.engine, t)}`))] : []),
      ],
    }],
  })
  return { sections: [summary(sections, e, input, t, L, r2Name, endogenous), ...order(sections)], missing }
}

/** A moderação é calculada depois do bootstrap, mas é lida junto dos resultados finais. */
const GROUPS = ['overview', 'final', 'quality', 'boot', 'predict', 'config']
const order = (s: Section[]) => [...s].sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group))

/** Conta os sinais das outras seções: o usuário vê primeiro onde olhar. */
function summary(sections: Section[], e: Estimate, input: EngineInput, t: (pt: string, en: string) => string, L: (id: string) => string, r2Name: (v: number | null) => string, endogenous: string[]): Section {
  const checks: Row[] = sections.flatMap((s) => {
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
    lead: t(`${e.n} casos, ${input.spec.constructs.length} constructos, ${input.spec.paths.length} caminhos. O algoritmo ${e.converged ? 'convergiu' : 'não convergiu'} em ${e.iterations} iterações.`, `${e.n} cases, ${input.spec.constructs.length} constructs, ${input.spec.paths.length} paths. The algorithm ${e.converged ? 'converged' : 'did not converge'} in ${e.iterations} iterations.`),
    criteria: [],
    tables: [
      {
        title: t('Variância explicada', 'Explained variance'), corner: t('Constructo', 'Construct'), columns: ['R²', t('R² ajustado', 'Adjusted R²'), t('Leitura', 'Reading')],
        rows: endogenous.map((id) => ({ head: L(id), cells: [{ v: e.r2[at(id)] }, { v: e.r2adj[at(id)] }, { v: r2Name(e.r2[at(id)]) }] })),
      },
      { title: t('Verificação dos critérios', 'Criteria check'), corner: t('Seção', 'Section'), columns: [t('Valores avaliados', 'Values assessed'), t('Atenção', 'Attention'), t('Não atendem', 'Not met'), t('Situação', 'Status')], rows: checks },
    ],
    advice: e.converged ? [] : [t('O algoritmo não convergiu. Aumente o máximo de iterações nas opções ou revise o modelo.', 'The algorithm did not converge. Increase the maximum iterations in the options or review the model.')],
  }
}
