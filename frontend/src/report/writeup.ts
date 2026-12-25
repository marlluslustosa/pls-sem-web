import type { Estimate } from '../contract/engine.ts'
import type { BootstrapStat } from '../core/bootstrap.ts'
import { itemAndOwner } from '../core/summary.ts'
import { listing, plain, type Rich } from '../document/blocks.ts'
import { TOOL, toolName } from '../document/tool.ts'
import { estimationName, intervalName } from '../audit/phrases.ts'
import { formatNumber, formatP, translator, type Lang } from '../i18n.ts'
import type { EngineInput } from '../model/toEngine.ts'
import type { Settings } from '../model/types.ts'
import type { Results } from '../state/analysis.ts'
import type { BootstrapRow } from '../state/project.ts'
import { references, type RefKey } from './references.ts'

/** Chamada entre parênteses: ABNT em português, APA em inglês. */
function call(lang: Lang, ...keys: RefKey[]): string {
  const one = (k: RefKey) => {
    const { names, year } = references[k]
    const who = lang === 'pt'
      ? names.length > 3 ? `${names[0]} et al.` : names.join('; ')
      : names.length > 2 ? `${names[0]} et al.` : names.join(' & ')
    return `${who}, ${year}`
  }
  return `(${keys.map(one).join('; ')})`
}

/**
 * Texto dos resultados, montado só com números do relatório. Em português segue
 * a ABNT e, em inglês, a APA; não há escolha a fazer na tela.
 */
export function writeUp(e: Estimate, input: EngineInput, results: Results, settings: Settings, lang: Lang): { title: string; text: Rich[]; refs: RefKey[] }[] {
  const t = translator(lang)
  const { spec } = input
  const { bootstrap: b, prediction } = results
  const refs = new Set<RefKey>()
  const cite = (...k: RefKey[]) => {
    k.forEach((x) => refs.add(x))
    return call(lang, ...k)
  }
  const L = (id: string) => input.label[id] ?? id
  const at = (id: string) => e.ids.indexOf(id)
  const f = (v: number | null, d = 3) => formatNumber(v, lang, d)
  const and = t('e', 'and')
  const sep = t('; ', ', ')
  const count = (v: number) => v.toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-US')
  /** Efeitos trazem vírgulas dentro; o ponto e vírgula separa um do outro. */
  const series = (items: string[]) => (items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join('; ')}; ${and} ${items.at(-1)}`)
  // Na APA, o valor-p não leva o zero antes do ponto.
  const pv = (v: number | null) => {
    const s = formatP(v, lang)
    const x = lang === 'en' ? s.replace(/\b0\./, '.') : s
    return s.includes('<') ? `p ${x}` : `p = ${x}`
  }
  const span = (v: (number | null)[]): string => {
    const k = v.filter((x): x is number => x !== null).sort((x, y) => x - y)
    return !k.length ? '–' : f(k[0]) === f(k.at(-1)!) ? f(k[0]) : t(`${f(k[0])} a ${f(k.at(-1)!)}`, `${f(k[0])} to ${f(k.at(-1)!)}`)
  }
  const out: { title: string; text: Rich[]; refs: RefKey[] }[] = []
  const add = (title: string, parts: string[]) => out.push({ title, text: parts.filter(Boolean).map(plain), refs: [] })

  // ------------------------------------------------------------------- método
  const estimation = settings.estimation !== 'pls' && settings.estimation !== 'plsc' ? estimationName(settings.estimation, t) : settings.estimation === 'plsc' ? t('mínimos quadrados parciais consistentes (PLSc)', 'consistent partial least squares (PLSc)') : t('mínimos quadrados parciais (PLS-SEM)', 'partial least squares (PLS-SEM)')
  const scheme = { path: t('de caminhos', 'path'), factorial: t('fatorial', 'factor'), centroid: t('centroide', 'centroid') }[settings.scheme]
  const higher = spec.constructs.filter((c) => spec.dimensions?.some((d) => d.id === c.items[0]))
  const parts = higher.map((c) => `${L(c.id)} (${listing(c.items.map(L), and)})`)
  add(t('Método', 'Method'), [
    t(
      `O modelo foi estimado por modelagem de equações estruturais com ${estimation}, com ${count(e.n)} casos, no ${toolName(t)} ${TOOL.version} (${TOOL.call}, ${TOOL.year}). ${spec.method ? 'Os' : `Usou-se o esquema de ponderação ${scheme}, e os`} valores ausentes foram tratados por ${spec.missing === 'mean' ? 'substituição pela média' : 'exclusão do caso'}.`,
      `The model was estimated with ${estimation} structural equation modeling, with ${count(e.n)} cases, in ${toolName(t)} ${TOOL.version} (${TOOL.call}, ${TOOL.year}). ${spec.method ? 'Missing' : `The ${scheme} weighting scheme was used, and missing`} values were handled by ${spec.missing === 'mean' ? 'mean replacement' : 'casewise deletion'}.`)
    + (b ? t(
      ` A significância foi avaliada por bootstrapping com ${count(b.samples)} subamostras, em teste ${b.tails === 2 ? 'bicaudal' : 'unicaudal'} a ${formatNumber(b.alpha * 100, lang, 0)}%, com ${intervalName(b.interval, t)}.`,
      ` Significance was assessed by bootstrapping with ${count(b.samples)} subsamples, in a ${b.tails === 2 ? 'two' : 'one'}-tailed test at the ${formatNumber(b.alpha * 100, lang, 0)}% level, with the ${intervalName(b.interval, t)}.`) : '')
    + (higher.length ? t(
      ` ${higher.length > 1 ? 'Os constructos' : 'O constructo'} de ordem superior ${series(parts)} ${higher.length > 1 ? 'foram estimados' : 'foi estimado'} em dois estágios, na abordagem disjunta ${cite('sarstedt2019')}.`,
      ` The higher-order ${higher.length > 1 ? 'constructs' : 'construct'} ${series(parts)} ${higher.length > 1 ? 'were' : 'was'} estimated with the disjoint two-stage approach ${cite('sarstedt2019')}.`) : ''),
  ])

  // --------------------------------------------------------------- mensuração
  // Cada dimensão de um constructo de ordem superior é lida no primeiro estágio.
  const blocks = [...(e.lower ? (spec.dimensions ?? []).map((c) => ({ ...c, e: e.lower! })) : []), ...spec.constructs.map((c) => ({ ...c, e: e as Omit<Estimate, 'lower'> }))]
  type Block = (typeof blocks)[number]
  const own = (c: Block) => c.items.map((x) => ({ x, loading: c.e.loadings[c.e.indicators.indexOf(x)], vif: c.e.vifItems[c.e.indicators.indexOf(x)] }))
  const of = (c: Block, k: 'rhoC' | 'ave') => c.e[k][c.e.ids.indexOf(c.id)]
  const multi = blocks.filter((c) => c.mode === 'A' && c.items.length > 1)
  const formative = blocks.filter((c) => c.mode === 'B' && c.items.length > 1)
  const measurement: string[] = []
  if (multi.length) {
    const items = multi.flatMap(own)
    const weak = items.filter((k) => (k.loading ?? 1) < 0.708)
    const [rhoC, ave] = [multi.map((c) => of(c, 'rhoC')), multi.map((c) => of(c, 'ave'))]
    const low = multi.filter((c) => (of(c, 'ave') ?? 1) < 0.5)
    const unreliable = multi.filter((c) => (of(c, 'rhoC') ?? 1) < 0.7)
    const name = (k: (typeof items)[number]) => `${L(k.x)} (${f(k.loading)})`
    measurement.push(
      t(`Nos constructos reflexivos, as cargas externas foram de ${span(items.map((k) => k.loading))}. `, `In the reflective constructs, the outer loadings ranged from ${span(items.map((k) => k.loading))}. `)
      + (weak.length
        ? t(`Ficaram abaixo de 0,708: ${listing(weak.map(name), and)}. `, `Below 0.708 were ${listing(weak.map(name), and)}. `)
        : t('Todas atenderam ao mínimo de 0,708. ', 'All met the 0.708 threshold. '))
      + t(`A confiabilidade composta (ρC) foi de ${span(rhoC)} e a variância média extraída (AVE), de ${span(ave)}`, `Composite reliability (ρC) ranged from ${span(rhoC)} and average variance extracted (AVE) from ${span(ave)}`)
      + (low.length || unreliable.length
        ? [
          ...(unreliable.length ? [t(`; a confiabilidade ficou abaixo de 0,70 em ${listing(unreliable.map((c) => L(c.id)), and)}`, `; reliability was below 0.70 for ${listing(unreliable.map((c) => L(c.id)), and)}`)] : []),
          ...(low.length ? [t(`; a AVE ficou abaixo de 0,50 em ${listing(low.map((c) => L(c.id)), and)}`, `; AVE was below 0.50 for ${listing(low.map((c) => L(c.id)), and)}`)] : []),
        ].join('')
        : t(', dentro dos mínimos de 0,70 e 0,50', ', meeting the thresholds of 0.70 and 0.50'))
      + ` ${cite('hair2021')}.`)
  }
  const isDimension = new Set(spec.dimensions?.map((d) => d.id))
  const ratios = (h: Pick<Estimate, 'ids' | 'htmt'>, ids: string[]) => {
    const k = (id: string) => h.ids.indexOf(id)
    return ids.flatMap((x, i) => ids.slice(i + 1).map((y) => ({ x, y, v: h.htmt[k(x)][k(y)] ?? h.htmt[k(y)][k(x)] })))
  }
  const pairs = [
    ...ratios(e, spec.constructs.filter((c) => c.mode === 'A').map((c) => c.id)),
    // Do primeiro estágio só contam os pares que trazem uma dimensão.
    ...(e.lower ? ratios(e.lower, [...spec.constructs, ...(spec.dimensions ?? [])].filter((c) => c.mode === 'A' && e.lower!.ids.includes(c.id)).map((c) => c.id)).filter((k) => isDimension.has(k.x) || isDimension.has(k.y)) : []),
  ]
    .filter((k): k is { x: string; y: string; v: number } => k.v !== null).sort((x, y) => y.v - x.v)
  if (pairs.length) {
    const [top] = pairs
    const high = pairs.filter((k) => k.v >= 0.9)
    measurement.push(
      t(`Na validade discriminante, a maior razão heterotraço-monotraço (HTMT) foi de ${f(top.v)}, entre ${L(top.x)} e ${L(top.y)}, `, `For discriminant validity, the highest heterotrait-monotrait ratio (HTMT) was ${f(top.v)}, between ${L(top.x)} and ${L(top.y)}, `)
      + (high.length
        ? t(`acima do limite de 0,90 ${cite('henseler2015')}; a distinção entre esses constructos não foi sustentada.`, `above the 0.90 cutoff ${cite('henseler2015')}; the distinction between these constructs was not supported.`)
        : top.v >= 0.85
          ? t(`abaixo do limite de 0,90, indicado para constructos parecidos ${cite('henseler2015')}.`, `below the 0.90 cutoff, suited to similar constructs ${cite('henseler2015')}.`)
          : t(`abaixo do limite de 0,85 ${cite('henseler2015')}.`, `below the 0.85 cutoff ${cite('henseler2015')}.`)))
  }
  if (formative.length) {
    const vifs = formative.flatMap(own).map((k) => k.vif)
    const weights = b?.weights.filter((r) => formative.some((c) => c.id === itemAndOwner(spec, r).owner)) ?? []
    const not = weights.filter((r) => r.stat.p === null || r.stat.p >= b!.alpha)
    measurement.push(
      t(`Nos constructos formativos (${listing(formative.map((c) => L(c.id)), and)}), o fator de inflação da variância (VIF) dos indicadores foi de ${span(vifs)}.`, `In the formative constructs (${listing(formative.map((c) => L(c.id)), and)}), the variance inflation factor (VIF) of the indicators ranged from ${span(vifs)}.`)
      + (!weights.length ? '' : not.length
        ? t(` Não foram significativos os pesos de ${listing(not.map((r) => L(itemAndOwner(spec, r).item)), and)}.`, ` The weights of ${listing(not.map((r) => L(itemAndOwner(spec, r).item)), and)} were not significant.`)
        : t(' Todos os pesos foram significativos.', ' All weights were significant.')))
  }
  if (measurement.length) add(t('Modelo de mensuração', 'Measurement model'), measurement)

  // --------------------------------------------------------------- estrutural
  const endogenous = e.ids.filter((id) => e.r2[at(id)] !== null)
  const vif = spec.paths.map(([x, y]) => e.vifInner[at(x)][at(y)])
  const structural = [
    t(`O modelo explicou ${listing(endogenous.map((id) => `${f((e.r2[at(id)] ?? 0) * 100, 1)}% da variância de ${L(id)}`), and)}. O VIF entre os preditores foi de ${span(vif)}.`,
      `The model explained ${listing(endogenous.map((id) => `${f((e.r2[at(id)] ?? 0) * 100, 1)}% of the variance of ${L(id)}`), and)}. The VIF among predictors ranged from ${span(vif)}.`),
  ]
  const level = b ? Math.round((1 - (b.tails === 2 ? b.alpha : 2 * b.alpha)) * 100) : 95
  const stat = (s: BootstrapStat) =>
    `(β = ${f(s.original)}${sep}t = ${f(s.t, 2)}${sep}${pv(s.p)}${sep}${t(`IC ${level}%`, `${level}% CI`)} [${f(s.low)}${sep}${f(s.high)}])`
  const effect = (r: BootstrapRow, via = '') => t(`${L(r.from)} sobre ${L(r.to)}${via} ${stat(r.stat)}`, `${L(r.from)} on ${L(r.to)}${via} ${stat(r.stat)}`)
  if (b) {
    const yes = b.paths.filter((r) => r.stat.p !== null && r.stat.p < b.alpha)
    const no = b.paths.filter((r) => !yes.includes(r))
    structural.push(
      (yes.length ? t(`${yes.length > 1 ? 'Foram significativos os efeitos' : 'Foi significativo o efeito'} de ${series(yes.map((r) => effect(r)))}.`, `${yes.length > 1 ? 'The significant effects were those' : 'The only significant effect was that'} of ${series(yes.map((r) => effect(r)))}.`) : t('Nenhum caminho foi significativo.', 'No path was significant.'))
      + (no.length && yes.length ? t(` ${no.length > 1 ? 'Não foram significativos os efeitos' : 'Não foi significativo o efeito'} de ${series(no.map((r) => effect(r)))}.`, ` ${no.length > 1 ? 'The effects were not significant for' : 'The effect was not significant for'} ${series(no.map((r) => effect(r)))}.`) : ''))
    const terms = new Set(spec.interactions.map((i) => i.id))
    const routes = b.specific.filter((r) => !terms.has(r.from))
    const mediated = routes.filter((r) => r.stat.p !== null && r.stat.p < b.alpha).sort((x, y) => Math.abs(y.stat.original) - Math.abs(x.stat.original))
    // Com muitos trajetos, o texto cita os mais fortes e deixa os demais para a tabela.
    const shown = mediated.length > 4 ? mediated.slice(0, 3) : mediated
    const through = (r: BootstrapRow) => effect(r, t(`, por meio de ${listing((r.via ?? []).map(L), and)}`, `, through ${listing((r.via ?? []).map(L), and)}`))
    if (routes.length)
      structural.push(mediated.length
        ? shown.length < mediated.length
          ? t(`Dos ${routes.length} efeitos indiretos específicos, ${mediated.length} foram significativos. Os mais fortes foram os de ${series(shown.map(through))}.`, `Of the ${routes.length} specific indirect effects, ${mediated.length} were significant. The strongest were those of ${series(shown.map(through))}.`)
          : t(`Houve efeito indireto significativo de ${series(shown.map(through))}.`, `There was a significant indirect effect of ${series(shown.map(through))}.`)
        : t('Nenhum efeito indireto foi significativo.', 'No indirect effect was significant.'))
  } else
    structural.push(t(`Os coeficientes de caminho foram: ${listing(spec.paths.map(([x, y]) => `${L(x)} sobre ${L(y)} (β = ${f(e.paths[at(x)][at(y)])})`), and)}.`, `The path coefficients were: ${listing(spec.paths.map(([x, y]) => `${L(x)} on ${L(y)} (β = ${f(e.paths[at(x)][at(y)])})`), and)}.`))
  if (e.fit?.estimated.srmr != null) {
    const v = e.fit.estimated.srmr
    structural.push(t(`O SRMR do modelo estimado foi de ${f(v)}, ${v <= 0.08 ? 'dentro do' : 'acima do'} limite de 0,08 ${cite('hu1999')}.`, `The SRMR of the estimated model was ${f(v)}, ${v <= 0.08 ? 'within' : 'above'} the 0.08 cutoff ${cite('hu1999')}.`))
  }
  if (prediction && !prediction.items.length)
    structural.push(t(`Na predição fora da amostra, com ${prediction.folds} grupos e ${prediction.reps} ${prediction.reps === 1 ? 'repetição' : 'repetições'}, o Q²predict foi de ${listing(prediction.constructs.map((c) => `${f(c.q2)} em ${L(c.construct)}`), and)}.`, `In out-of-sample prediction, with ${prediction.folds} folds and ${prediction.reps} ${prediction.reps === 1 ? 'repetition' : 'repetitions'}, Q²predict was ${listing(prediction.constructs.map((c) => `${f(c.q2)} for ${L(c.construct)}`), and)}.`))
  else if (prediction) {
    const better = prediction.items.filter((i) => (i.plsRmse ?? Infinity) < (i.lmRmse ?? Infinity)).length
    const positive = prediction.items.filter((i) => (i.q2 ?? 0) > 0).length
    structural.push(t(
      `Na predição fora da amostra, com ${prediction.folds} grupos e ${prediction.reps} ${prediction.reps === 1 ? 'repetição' : 'repetições'}, o Q²predict foi positivo em ${positive} de ${prediction.items.length} indicadores, e o modelo errou menos que a regressão linear em ${better} deles, pelo RMSE ${cite('shmueli2019')}.`,
      `In out-of-sample prediction, with ${prediction.folds} folds and ${prediction.reps} ${prediction.reps === 1 ? 'repetition' : 'repetitions'}, Q²predict was positive for ${positive} of ${prediction.items.length} indicators, and the model had a lower error than the linear regression for ${better} of them, by RMSE ${cite('shmueli2019')}.`))
  }
  add(t('Modelo estrutural', 'Structural model'), structural)
  return out.map((s) => ({ ...s, refs: [...refs] }))
}
