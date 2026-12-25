import { formatNumber, type Lang, type T } from '../i18n.ts'
import { screenCite, type RefKey } from '../report/references.ts'
import type { Cell, Criterion, Section, Table } from '../report/types.ts'
import { list2r, text2r } from './columns.ts'
import type { Coefficient, Estimate, Process, ProcessOptions } from './process.ts'

const from = (ref: RefKey, text: string): Criterion => ({ text, source: screenCite(ref), ref })
const holds = (e: { low: number; high: number }) => e.low > 0 || e.high < 0
/** O que a janela e o relatório chamam de cada combinação. */
export const processName = (mediators: number, moderated: boolean, t: T): string =>
  !moderated ? t('Mediação', 'Mediation') : mediators ? t('Mediação moderada', 'Moderated mediation') : t('Moderação', 'Moderation')

export function processSection(r: Process, t: T): Section {
  const lang = t('pt', 'en') as Lang
  const f = (v: number) => formatNumber(v, lang, 2)
  const kind = processName(r.mediators.length, !!r.moderator, t)
  const [x, y, w] = [r.predictor, r.outcome, r.moderator!]
  const level = (p: Process['probes'][number]) => p.name ?? { [-1]: t('baixo', 'low'), 0: t('médio', 'medium'), 1: t('alto', 'high') }[p.at!]!
  const where = (p: Process['probes'][number]) => (p.name ? `${w}: ${p.name}` : `${w} ${level(p)} (${f(p.value)})`)
  const path = (via: string[]) => [x, ...via, y].join(' → ')
  const ci = [t('2,5%', '2.5%'), t('97,5%', '97.5%')]
  const effect = t('Efeito', 'Effect')
  const p = t('Valor-p', 'P-value')
  const moves = !!r.where && r.where !== 'direct'
  const tables: Table[] = []
  const rowOf = (head: string, e: { b: number; low: number; high: number; p: number }): Table['rows'][number] => ({ head, cells: [{ v: e.b, strong: e.p < 0.05 }, { v: e.low }, { v: e.high }, { v: e.p, p: true }] })
  const range = (e: Estimate): Cell[] => [{ v: e.value, strong: holds(e) }, { v: e.low }, { v: e.high }]

  const products = r.equations.flatMap((e) => e.terms.filter((k) => k.of.length === 2).map((k) => ({ ...k, target: e.target })))
  if (r.moderator) tables.push({
    title: t(`${w} muda o efeito?`, `Does ${w} change the effect?`), corner: t('Efeito que pode mudar', 'Effect that may change'), columns: [t('Mudança por unidade', 'Change per unit'), ...ci, p],
    rows: products.map((k) => rowOf(`${k.of[0]} → ${k.target}`, k)),
    note: t(`Quanto o efeito aumenta ou diminui quando ${w} sobe uma unidade. Em negrito, valor-p abaixo de 0,05.`, `How much the effect goes up or down when ${w} rises one unit. In bold, p-value below 0.05.`),
  })
  if (r.where === 'direct') tables.push({
    title: t(`Efeito de ${x} em ${y}, conforme ${w}`, `Effect of ${x} on ${y}, by ${w}`), corner: t('Moderador', 'Moderator'), columns: [effect, ...ci, p], rows: r.direct.map((e, i) => rowOf(where(r.probes[i]), e)),
    note: r.probes[0].name ? undefined : t('Baixo e alto: um desvio-padrão abaixo e acima da média.', 'Low and high: one standard deviation below and above the mean.'),
  })
  if (r.routes.length) {
    if (moves) {
      tables.push({
        title: t(`Efeito indireto, conforme ${w}`, `Indirect effect, by ${w}`), corner: t('Caminho', 'Path'), columns: [t('Moderador', 'Moderator'), effect, ...ci],
        rows: [...r.routes.map((k) => ({ head: path(k.via), effects: k.effects })), ...(r.indirect ? [{ head: t('Soma dos caminhos', 'Sum of the paths'), effects: r.indirect }] : [])].flatMap((k) => k.effects.map((e, i) => ({ head: k.head, cells: [{ v: k.effects.length === 1 ? t('não muda', 'does not change') : r.probes[i].name ?? `${level(r.probes[i])} (${f(r.probes[i].value)})` }, ...range(e)] }))),
        note: t('Em negrito, a faixa de 95% não contém zero.', 'In bold, the 95% range does not contain zero.'),
      }, {
        title: t('Índice da mediação moderada', 'Index of moderated mediation'), corner: t('Caminho', 'Path'), columns: [t('Índice', 'Index'), ...ci], rows: r.routes.filter((k) => k.index).map((k) => ({ head: path(k.via), cells: range(k.index!) })),
        note: t(`Quanto o efeito indireto muda quando ${w} sobe uma unidade.`, `How much the indirect effect changes when ${w} rises one unit.`),
      })
    } else {
      const scale = r.routes[0].standardized! / r.routes[0].effects[0].value
      const beta = (b: number): Cell => ({ v: Number.isFinite(scale) ? b * scale : null })
      const line = (head: string, e: Parameters<typeof rowOf>[1]) => { const k = rowOf(head, e); return { head, cells: [k.cells[0], beta(e.b), ...k.cells.slice(1)] } }
      const indirect = (head: string, e: Estimate) => { const k = range(e); return { head, cells: [k[0], beta(e.value), ...k.slice(1), { v: null }] } }
      tables.push({
        title: t(`Como ${x} chega a ${y}`, `How ${x} reaches ${y}`), corner: t('Caminho', 'Path'), columns: [effect, t('Padronizado', 'Standardized'), ...ci, p],
        rows: [
          ...(r.total ? [line(t('Efeito total', 'Total effect'), r.total)] : []), ...(r.where ? [] : [line(t('Efeito direto', 'Direct effect'), r.direct[0])]),
          ...r.routes.map((k) => indirect(path(k.via), k.effects[0])), ...(r.indirect ? [indirect(t('Soma dos indiretos', 'Sum of the indirect effects'), r.indirect[0])] : []),
        ],
        note: t('O total é a soma do direto com os indiretos. Efeitos indiretos não têm valor-p: veja se a faixa de 95% deixa o zero de fora. Em negrito, os que passam.', 'The total is the direct effect plus the indirect ones. Indirect effects have no p-value: see whether the 95% range leaves zero out. In bold, those that pass.'),
      })
    }
  }
  if (r.region) {
    const edges = [r.region.range[0], ...r.region.limits, r.region.range[1]]
    tables.push({
      title: t('Em que faixa do moderador o efeito é significativo?', 'In which range of the moderator is the effect significant?'), corner: w, columns: [t('Efeito significativo', 'Significant effect')],
      rows: r.region.significant.map((ok, i) => ({ head: t(`de ${f(edges[i])} a ${f(edges[i + 1])}`, `from ${f(edges[i])} to ${f(edges[i + 1])}`), cells: [{ v: ok ? t('sim', 'yes') : t('não', 'no'), strong: ok }] })),
      note: t(`Técnica de Johnson-Neyman. ${formatNumber(100 * r.region.share, lang, 1)}% dos casos estão onde o efeito é significativo.`, `Johnson-Neyman technique. ${formatNumber(100 * r.region.share, lang, 1)}% of the cases are where the effect is significant.`),
    })
  }
  const term = (k: Coefficient) => (!k.of.length ? t('(constante)', '(intercept)') : k.level ? `${k.of[0]}: ${k.level}` : k.of.join(' × '))
  tables.push(...r.equations.map((e): Table => ({
    title: t(`Regressão de ${e.target}`, `Regression of ${e.target}`), corner: t('Variável', 'Variable'), columns: [t('Coeficiente', 'Coefficient'), t('Erro-padrão', 'Standard error'), p, ...ci], detail: true,
    rows: e.terms.map((k) => ({ head: term(k), cells: [{ v: k.b, strong: !!k.of.length && k.p < 0.05 }, { v: k.se }, { v: k.p, p: true }, { v: k.low }, { v: k.high }] })),
    note: `R² = ${formatNumber(e.r2, lang, 3)}.`,
  })))

  const codes = Object.entries(r.levels).map(([k, [a, b]]) => t(`${k}: ${a} vale 0 e ${b} vale 1.`, `${k}: ${a} is 0 and ${b} is 1.`))
  const strong = r.routes.filter((k) => holds(k.effects[0]))
  const sure = products.filter((k) => k.p < 0.05)
  const changing = r.routes.filter((k) => k.index && holds(k.index))
  const list = (v: string[]) => v.join('; ')
  const advice = [
    ...(r.where === 'direct' ? [sure.length ? t(`O efeito de ${x} em ${y} depende de ${w}. Relate o efeito em cada nível, e não um número só.`, `The effect of ${x} on ${y} depends on ${w}. Report the effect at each level, not a single number.`) : t(`Não há evidência de que ${w} mude o efeito de ${x} em ${y}.`, `There is no evidence that ${w} changes the effect of ${x} on ${y}.`)] : []),
    ...(moves ? [changing.length ? t(`O efeito indireto muda com ${w}: ${list(changing.map((k) => path(k.via)))}.`, `The indirect effect changes with ${w}: ${list(changing.map((k) => path(k.via)))}.`) : t(`Não há evidência de que ${w} mude o efeito indireto.`, `There is no evidence that ${w} changes the indirect effect.`)] : []),
    ...(r.routes.length && !moves ? [strong.length ? t(`Há efeito indireto por ${list(strong.map((k) => path(k.via)))}.`, `There is an indirect effect through ${list(strong.map((k) => path(k.via)))}.`) : t('Nenhum efeito indireto se sustenta: todas as faixas contêm zero.', 'No indirect effect holds: all ranges contain zero.')] : []),
    ...(strong.length && !r.where ? [r.direct[0].p < 0.05 ? t(`${x} também age diretamente em ${y}: a mediação é parcial.`, `${x} also acts directly on ${y}: the mediation is partial.`) : t(`O efeito direto não é significativo: ${x} chega a ${y} pelos mediadores.`, `The direct effect is not significant: ${x} reaches ${y} through the mediators.`)] : []),
    t('Cada coluna entra como está, sem descontar o erro de medida. Se o conceito tem vários itens, prefira desenhar o modelo.', 'Each column enters as it is, without discounting measurement error. If the concept has several items, prefer drawing the model.'),
    t('A ordem entre as variáveis vem da teoria; a análise não prova o que causa o quê.', 'The order between the variables comes from theory; the analysis does not prove what causes what.'),
    ...(r.failed ? [t(`${r.failed} subamostras não tiveram solução e ficaram de fora.`, `${r.failed} subsamples had no solution and were left out.`)] : []),
  ]
  return {
    id: 'process', group: 'data', title: `${kind}: ${x} → ${y}`,
    lead: [
      !r.mediators.length ? t(`Para quem, ou quando, ${x} afeta ${y}.`, `For whom, or when, ${x} affects ${y}.`) : t(`Por que caminho ${x} afeta ${y}${r.moderator ? `, e se isso depende de ${w}` : ''}.`, `Through which path ${x} affects ${y}${r.moderator ? `, and whether that depends on ${w}` : ''}.`),
      t(`${r.n} casos${r.excluded ? `; ${r.excluded} com resposta em branco ${r.excluded === 1 ? 'ficou' : 'ficaram'} de fora` : ''}.`, `${r.n} cases${r.excluded ? `; ${r.excluded} with blank answers ${r.excluded === 1 ? 'was' : 'were'} left out` : ''}.`),
      ...(r.controls.length ? [t(`Controles: ${r.controls.join(', ')}.`, `Controls: ${r.controls.join(', ')}.`)] : []), ...codes,
    ].join(' '),
    criteria: [
      ...(r.routes.length ? [from('preacher2008', t(`Efeito indireto: existe quando a faixa de 95% de ${r.samples.toLocaleString(lang)} subamostras não contém zero.`, `Indirect effect: it exists when the 95% range of ${r.samples.toLocaleString(lang)} subsamples does not contain zero.`))] : []),
      ...(r.routes.length && !r.where ? [from('zhao2010', t('O efeito total não precisa ser significativo para haver mediação.', 'The total effect does not need to be significant for mediation to exist.'))] : []),
      ...(moves ? [from('hayes2015', t('Há mediação moderada quando a faixa do índice não contém zero.', 'There is moderated mediation when the range of the index does not contain zero.'))] : []),
      ...(r.region ? [from('spiller2013', t('Faixa significativa: valores do moderador em que o efeito tem valor-p abaixo de 0,05.', 'Significant range: values of the moderator where the effect has a p-value below 0.05.'))] : []),
    ],
    tables, advice,
    plots: r.lines?.map((k) => ({ title: `${k.x} → ${k.y}`, x: k.x, y: k.y, moderator: w, lines: k.lines.map((l) => ({ level: level(r.probes[l.probe]), low: l.low, high: l.high, slope: l.slope })) })),
  }
}

/** O mesmo cálculo em R, com as subamostras sorteadas na mesma ordem: os números coincidem. */
export function processScript(r: Process, _o: Partial<ProcessOptions>, t: T, all: string): string {
  const m = r.mediators.map((_, i) => `m${i + 1}`)
  const c = r.controls.map((_, i) => `c${i + 1}`)
  const short = ['y', 'x', ...m, ...(r.moderator ? ['w'] : []), ...c]
  const long = [r.outcome, r.predictor, ...r.mediators, ...(r.moderator ? [r.moderator] : []), ...r.controls]
  const nick = new Map(long.map((k, i) => [k, short[i]]))
  const several = [...new Set(r.equations[0].terms.filter((k) => k.level).map((k) => nick.get(k.of[0])!))]
  const formula = (e: Process['equations'][number]) => `${nick.get(e.target)} ~ ${[...new Set(e.terms.filter((k) => k.of.length).map((k) => k.of.map((v) => nick.get(v)).join(':')))].join(' + ')}`
  const fits = r.equations.map((e) => `${nick.get(e.target)} = ${formula(e)}`)
  const b = (target: string, name: string) => `b$${target}[["${name}"]]`
  const last = r.equations.at(-1)!
  const routes = r.routes.map((k) => {
    const via = k.via.map((v) => nick.get(v)!)
    const end = via.at(-1)!
    const middle = via.slice(1).map((v, i) => b(v, via[i]))
    const [first, second] = [r.where === 'first', r.where === 'second' && last.terms.some((q) => q.of.length === 2 && nick.get(q.of[0]) === end)]
    const a = first ? `(${b(via[0], 'x')} + ${b(via[0], 'x:w')} * v)` : b(via[0], 'x')
    const z = second ? `(${b('y', end)} + ${b('y', `${end}:w`)} * v)` : b('y', end)
    const index = first ? [b(via[0], 'x:w'), ...middle, b('y', end)] : second ? [b(via[0], 'x'), ...middle, b('y', `${end}:w`)] : null
    return `    ${text2r(via.join('_'))} = ${[a, ...middle, z].join(' * ')}${index ? `,\n    ${text2r(`${t('indice', 'index')}_${via.join('_')}`)} = ${index.join(' * ')}` : ''}`
  })
  return `# ${processName(m.length, !!r.moderator, t)}: ${[r.predictor, r.outcome].join(' -> ').replace(/\s+/g, ' ')}
d <- na.omit(${all}[${list2r(long)}])
names(d) <- ${list2r(short)}
${Object.entries(r.levels).map(([k, v]) => `d$${nick.get(k)} <- as.integer(d$${nick.get(k)} == ${text2r(v[1])})\n`).join('')}${several.map((k) => `d$${k} <- factor(d$${k})\n`).join('')}${r.moderator ? `v <- ${r.probes[0].name ? 'sort(unique(d$w))' : 'mean(d$w) + c(-1, 0, 1) * sd(d$w)'}\n` : ''}formulas <- list(${fits.join(', ')})
for (f in formulas) print(summary(lm(f, d)))
${r.where === 'direct' ? `# ${t('Efeito de x em cada valor do moderador', 'Effect of x at each value of the moderator')}
m <- lm(formulas$y, d); V <- vcov(m); b <- coef(m)
efeito <- b[["x"]] + b[["x:w"]] * v
erro <- sqrt(V["x", "x"] + 2 * v * V["x", "x:w"] + v^2 * V["x:w", "x:w"])
print(data.frame(w = v, efeito, erro, p = 2 * pt(-abs(efeito / erro), df.residual(m))))
` : ''}${routes.length ? `# ${t('Efeitos indiretos e faixa de 95% por reamostragem', 'Indirect effects and 95% range by resampling')}
indiretos <- function(d) {
  b <- lapply(formulas, function(f) coef(lm(f, d)))
  unlist(list(
${routes.join(',\n')}))
}
rodadas <- sapply(1:${r.samples}, function(k) { set.seed(${r.seed} + k); indiretos(d[sample.int(nrow(d), replace = TRUE), ]) })
rodadas <- matrix(rodadas, ncol = ${r.samples})
efeitos <- cbind(efeito = indiretos(d), t(apply(rodadas, 1, quantile, c(0.025, 0.975), na.rm = TRUE)))
print(efeitos)
` : ''}`
}
