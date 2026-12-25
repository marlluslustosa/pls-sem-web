import type { T } from '../i18n.ts'
import type { Section, Table } from '../report/types.ts'
import { list2r, text2r, tick } from './columns.ts'
import type { Compare, Compared, Pair, Repeated } from './compare.ts'
import { bayesCell, bayesRule, bayesSays, cases, freedom, from, num, pvalue, range95, sizeOf } from './text.ts'

const pairsTable = (pairs: Pair[], t: T, title: string): Table => ({
  title, corner: t('Par', 'Pair'), columns: [t('Diferença', 'Difference'), ...range95(t), t('Valor-p ajustado', 'Adjusted p-value'), t('d de Cohen', "Cohen's d")],
  rows: pairs.map((x) => ({ head: t(`${x.a} menos ${x.b}`, `${x.a} minus ${x.b}`), cells: [{ v: x.diff, strong: x.holm < 0.05 }, { v: x.low }, { v: x.high }, { v: x.holm, p: true }, { v: x.effect, digits: 2 }] })),
  note: t('Em negrito, os pares que diferem de verdade. O valor-p já desconta o número de comparações (Holm); a faixa de 95% é a de cada par sozinho.', 'In bold, the pairs that really differ. The p-value already discounts the number of comparisons (Holm); the 95% range is that of each pair on its own.'),
})

const chain = (x: Compared) => (x.ordered!.order === 'up' ? x.groups : [...x.groups].reverse()).map((g) => g.name).join(' ≤ ')
function one(r: Compare, x: Compared, t: T): Section {
  const two = x.groups.length === 2
  const named = (n: string) => (n === `${r.group} × ${r.second}` ? t(`${n} (a diferença muda de um para outro?)`, `${n} (does the difference change from one to another?)`) : n)
  const effects = x.terms
  const own = effects?.[0]
  const cross = r.second ? effects?.at(-1) : undefined
  const best = [...x.groups].sort((a, b) => (b.adjusted ?? b.mean) - (a.adjusted ?? a.mean))
  const m = x.main
  const apart = x.pairs.filter((p) => p.holm < 0.05)
  const small = x.groups.filter((g) => g.n < 30)
  const p = m?.p ?? own!.p
  const size = m ? (two ? sizeOf(m.effect, [0.2, 0.5, 0.8], t) : sizeOf(m.effect, [0.01, 0.06, 0.14], t)) : sizeOf(own!.effect, [0.01, 0.06, 0.14], t)
  const disagree = !!m && !!x.ranks && m.p < 0.05 !== x.ranks.p < 0.05
  return {
    id: 'compare', group: 'data', title: t(`Comparar médias: ${x.outcome}`, `Compare means: ${x.outcome}`),
    lead: [t(`Compara a média de ${x.outcome} entre os grupos de ${r.group}.`, `Compares the mean of ${x.outcome} between the groups of ${r.group}.`), cases(r.n, r.excluded, t),
      ...(r.covariates.length ? [t(`Com o efeito de ${r.covariates.join(', ')} descontado.`, `With the effect of ${r.covariates.join(', ')} discounted.`)] : [])].join(' '),
    criteria: [
      { text: t('Valor-p abaixo de 0,05: dificilmente a diferença é só acaso.', 'P-value below 0.05: the difference is hardly just chance.'), source: '' },
      ...(m ? [from('delacre2017', t('Foi usado o teste de Welch, que não exige a mesma variação em todos os grupos.', "Welch's test was used, which does not require the same spread in all groups."))] : []),
      from('cohen1988', two && m ? t('Tamanho do efeito (d): 0,2 é pequeno, 0,5 é médio e 0,8 é grande.', 'Effect size (d): 0.2 is small, 0.5 is medium and 0.8 is large.') : t('Tamanho do efeito (parte da variação explicada): 0,01 é pequeno, 0,06 é médio e 0,14 é grande.', 'Effect size (share of variation explained): 0.01 is small, 0.06 is medium and 0.14 is large.')),
      ...(x.ordered ? [from('vanbrabant2015', t('Ordem esperada: precisa passar nas duas perguntas. A primeira com valor-p abaixo de 0,05; a segunda, não.', 'Expected order: it must pass both questions. The first with a p-value below 0.05; the second, not.'))] : []),
      ...(m ? [bayesRule(t)] : []),
    ],
    tables: [
      {
        title: t('Média de cada grupo', 'Mean of each group'), corner: r.group,
        columns: [t('Casos', 'Cases'), t('Média', 'Mean'), ...(x.terms ? [t('Média ajustada', 'Adjusted mean')] : []), t('Desvio-padrão', 'Standard deviation'), t('Mediana', 'Median'), ...range95(t)],
        rows: x.groups.map((g) => ({ head: g.name, cells: [{ v: g.n, digits: 0 }, { v: g.mean }, ...(x.terms ? [{ v: g.adjusted ?? null }] : []), { v: g.sd }, { v: g.median }, { v: g.low }, { v: g.high }] })),
        note: x.terms ? t('A média ajustada é a que cada grupo teria se todos tivessem os mesmos valores nas outras variáveis.', 'The adjusted mean is the one each group would have if all had the same values in the other variables.') : t('A faixa de 95% é a da média.', 'The 95% range is that of the mean.'),
      },
      ...(m ? [{
        title: t('Os grupos são diferentes?', 'Are the groups different?'), corner: t('Teste', 'Test'), columns: [t('Estatística', 'Statistic'), t('Graus de liberdade', 'Degrees of freedom'), pvalue(t), t('Tamanho do efeito', 'Effect size')],
        rows: [
          { head: two ? t('Teste t de Welch', "Welch's t-test") : m.pooled ? t('ANOVA clássica (um grupo não varia)', 'Classic ANOVA (one group does not vary)') : t('ANOVA de Welch', "Welch's ANOVA"), cells: [{ v: m.stat, digits: 2 }, { v: two ? num(m.df2, t, 1) : `${m.df1}; ${num(m.df2, t, 1)}` }, { v: m.p, p: true, strong: m.p < 0.05 }, { v: m.effect, digits: 2, strong: true }] },
          { head: two ? t('Mann-Whitney (só a ordem)', 'Mann-Whitney (order only)') : t('Kruskal-Wallis (só a ordem)', 'Kruskal-Wallis (order only)'), cells: [{ v: x.ranks!.stat, digits: 2 }, { v: x.ranks!.df ?? null, digits: 0 }, { v: x.ranks!.p, p: true }, { v: x.ranks!.effect, digits: 2 }] },
          { head: t('Fator de Bayes', 'Bayes factor'), cells: [bayesCell(m.bayes, t), { v: null }, { v: null }, { v: null }] },
        ],
        note: two ? t(`Tamanho do efeito: g de Hedges, com faixa de 95% de ${num(m.effectLow!, t)} a ${num(m.effectHigh!, t)}. Na segunda linha, correlação bisserial de postos.`, `Effect size: Hedges' g, with a 95% range from ${num(m.effectLow!, t)} to ${num(m.effectHigh!, t)}. In the second row, rank-biserial correlation.`) : t('Tamanho do efeito: ômega ao quadrado e, na segunda linha, épsilon ao quadrado.', 'Effect size: omega squared and, in the second row, epsilon squared.'),
      }] : [{
        title: t('O que faz diferença?', 'What makes a difference?'), corner: t('Fonte', 'Source'), columns: ['F', t('Graus de liberdade', 'Degrees of freedom'), pvalue(t), t('Tamanho do efeito', 'Effect size')],
        rows: effects!.map((e) => ({ head: named(e.name), cells: [{ v: e.stat, digits: 2 }, { v: `${e.df1}; ${e.df2}` }, { v: e.p, p: true, strong: e.p < 0.05 }, { v: e.effect }] })),
        note: t(`Cada linha desconta o efeito das outras (soma de quadrados do tipo II). Tamanho do efeito: eta ao quadrado parcial. R² do conjunto: ${num(x.r2!, t, 3)}.`, `Each row discounts the effect of the others (type II sums of squares). Effect size: partial eta squared. R² of the whole: ${num(x.r2!, t, 3)}.`),
      }]),
      ...(x.ordered ? [{
        title: t('As médias seguem a ordem esperada?', 'Do the means follow the expected order?'), corner: t('Pergunta', 'Question'), columns: [t('Estatística', 'Statistic'), pvalue(t)],
        rows: [
          { head: t('Há aumento nessa ordem, em vez de médias iguais?', 'Is there a rise in this order, instead of equal means?'), cells: [{ v: x.ordered.a.stat, digits: 2 }, { v: x.ordered.a.p, p: true, strong: x.ordered.a.p < 0.05 }] },
          { head: t('Os dados contrariam a ordem?', 'Do the data contradict the order?'), cells: [{ v: x.ordered.b.stat, digits: 2 }, { v: x.ordered.b.p, p: true, strong: x.ordered.b.p < 0.05 }] },
        ],
        note: t(`Ordem testada, da menor para a maior: ${chain(x)}. Teste F-barra. A ordem só vale se foi decidida antes de ver os dados.`, `Order tested, from lowest to highest: ${chain(x)}. F-bar test. The order only counts if it was decided before seeing the data.`),
      }] : []),
      ...(m && !two ? [pairsTable(x.pairs, t, t('Quais grupos diferem entre si?', 'Which groups differ from each other?'))] : []),
      ...(m && two ? [{ title: t('Diferença entre as médias', 'Difference between the means'), corner: t('Par', 'Pair'), columns: [t('Diferença', 'Difference'), ...range95(t)], rows: x.pairs.map((k) => ({ head: t(`${k.a} menos ${k.b}`, `${k.a} minus ${k.b}`), cells: [{ v: k.diff, strong: k.p < 0.05 }, { v: k.low }, { v: k.high }] })) }] : []),
      {
        title: t('Conferência', 'Check'), corner: t('O que se confere', 'What is checked'), columns: ['F', pvalue(t)], detail: true,
        rows: [
          { head: t('Variação parecida nos grupos (Levene)', 'Similar spread in the groups (Levene)'), cells: [{ v: x.spread.stat, digits: 2 }, { v: x.spread.p, p: true }] },
          ...(x.classic ? [{ head: t('ANOVA clássica, para comparar', 'Classic ANOVA, for comparison'), cells: [{ v: x.classic.stat, digits: 2 }, { v: x.classic.p, p: true }] }] : []),
        ],
        note: m ? t('O teste de Welch vale com ou sem variação parecida.', "Welch's test holds with or without similar spread.") : t('Com variação muito desigual e grupos de tamanhos diferentes, leia os valores-p próximos de 0,05 com cautela.', 'With very unequal spread and groups of different sizes, read p-values close to 0.05 with caution.'),
      },
    ],
    bars: [{ title: x.terms ? t('Médias ajustadas', 'Adjusted means') : t('Médias, com faixa de 95%', 'Means, with 95% range'), rows: x.groups.map((g) => ({ name: g.name, v: g.adjusted ?? g.mean, ...(x.terms || !Number.isFinite(g.low) ? {} : { low: g.low, high: g.high }) })) }],
    advice: [
      p < 0.05 ? t(`Há diferença entre os grupos, de tamanho ${size}. A maior média é a de ${best[0].name}.`, `There is a difference between the groups, of ${size} size. The highest mean is that of ${best[0].name}.`) : t(`Não há evidência de diferença entre os grupos de ${r.group}.`, `There is no evidence of a difference between the groups of ${r.group}.`),
      ...(m && !two && m.p < 0.05 ? [apart.length ? t(`Diferem entre si: ${apart.map((k) => `${k.a} e ${k.b}`).join('; ')}.`, `They differ from each other: ${apart.map((k) => `${k.a} and ${k.b}`).join('; ')}.`) : t('O conjunto difere, mas nenhum par se destaca sozinho.', 'The whole differs, but no pair stands out alone.')] : []),
      ...(cross && cross.p < 0.05 ? [t(`A diferença entre os grupos de ${r.group} muda conforme ${r.second}. Compare os grupos dentro de cada ${r.second}.`, `The difference between the groups of ${r.group} changes with ${r.second}. Compare the groups within each ${r.second}.`)] : []),
      ...(x.ordered ? [x.ordered.b.p < 0.05 ? t('Os dados contrariam a ordem que você esperava.', 'The data contradict the order you expected.') : x.ordered.a.p < 0.05 ? t('As médias seguem a ordem que você esperava, e nada nos dados a contraria.', 'The means follow the order you expected, and nothing in the data contradicts it.') : t('Não há evidência de que as médias subam na ordem que você esperava.', 'There is no evidence that the means rise in the order you expected.')] : []),
      ...(m ? bayesSays(m.bayes, m.p, t) : []),
      ...(disagree ? [t('O teste pela média e o teste pela ordem não concordam. Veja se há valores muito distantes antes de concluir.', 'The test by the mean and the test by the order do not agree. See whether there are very distant values before concluding.')] : []),
      ...(small.length ? [t(`Grupo pequeno: ${small.map((g) => `${g.name} (${g.n})`).join(', ')}. Só diferenças grandes aparecem com tão poucos casos.`, `Small group: ${small.map((g) => `${g.name} (${g.n})`).join(', ')}. Only large differences show with so few cases.`)] : []),
    ],
  }
}
export function compareSections(r: Compare, t: T): Section[] {
  const all = r.outcomes.map((x) => one(r, x, t))
  const k = r.outcomes.length
  if (r.manova) {
    all[0].tables.push({
      title: t('Todos os resultados de uma vez (MANOVA)', 'All outcomes at once (MANOVA)'), corner: t('Teste', 'Test'), columns: [t('Traço de Pillai', "Pillai's trace"), 'F', t('Graus de liberdade', 'Degrees of freedom'), pvalue(t)],
      rows: [{ head: r.group, cells: [{ v: r.manova.stat }, { v: r.manova.f, digits: 2 }, { v: `${r.manova.df1}; ${num(r.manova.df2, t, 0)}` }, { v: r.manova.p, p: true, strong: r.manova.p < 0.05 }] }],
      note: t('Diz se os grupos diferem no conjunto dos resultados.', 'Tells whether the groups differ in the set of outcomes.'),
    })
  }
  if (k > 1) all.forEach((s) => s.advice.push(t(`Foram testados ${k} resultados. Quanto mais testes, mais fácil um dar diferença por acaso: para manter o rigor, exija valor-p abaixo de ${num(0.05 / k, t, 3)}.`, `${k} outcomes were tested. The more tests, the easier it is for one to show a difference by chance: to keep the rigor, require a p-value below ${num(0.05 / k, t, 3)}.`)))
  return all
}
export function compareScript(r: Compare, t: T, all: string): string {
  const right = [r.second ? `${tick(r.group)} * ${tick(r.second)}` : tick(r.group), ...r.covariates.map(tick)].join(' + ')
  const factors = [r.group, ...(r.second ? [r.second] : [])]
  const plain = !r.second && !r.covariates.length
  return `# ${t('Comparar médias', 'Compare means')}: ${r.group.replace(/\s+/g, ' ')}
d <- na.omit(${all}[${list2r([...r.outcomes.map((x) => x.outcome), ...factors, ...r.covariates])}])
for (v in ${list2r(factors)}) d[[v]] <- factor(d[[v]])
${r.outcomes.map(({ outcome, groups, ordered }) => plain
    ? `f <- ${tick(outcome)} ~ ${tick(r.group)}
print(aggregate(f, d, function(v) c(media = mean(v), dp = sd(v), n = length(v))))
print(oneway.test(f, d)); print(${groups.length === 2 ? 'wilcox.test(f, d, exact = FALSE)' : 'kruskal.test(f, d)'})
${groups.length > 2 ? `print(pairwise.t.test(d[[${text2r(outcome)}]], d[[${text2r(r.group)}]], p.adjust.method = "holm", pool.sd = FALSE))\n` : ''}${ordered ? `# ${t('Ordem esperada; requer', 'Expected order; requires')} install.packages("restriktor")
if (requireNamespace("restriktor", quietly = TRUE)) {
  o <- data.frame(y = d[[${text2r(outcome)}]], g = factor(as.integer(d[[${text2r(r.group)}]]))); m <- lm(y ~ 0 + g, o)
  h <- ${text2r(Array.from({ length: groups.length - 1 }, (_, i) => `g${i + 1} ${ordered.order === 'up' ? '<' : '>'} g${i + 2}`).join('; '))}
  print(restriktor::iht(m, constraints = h, type = "A")); print(restriktor::iht(m, constraints = h, type = "B"))
}
` : ''}# ${t('Fator de Bayes; requer', 'Bayes factor; requires')} install.packages("BayesFactor")
if (requireNamespace("BayesFactor", quietly = TRUE)) print(BayesFactor::${groups.length === 2 ? 'ttestBF(formula = f, data = d)' : 'anovaBF(f, data = d, progress = FALSE)'})`
    : `m <- lm(${tick(outcome)} ~ ${right}, data = d)
print(summary(m))
# ${t('Tabela do tipo II; requer', 'Type II table; requires')} install.packages("car")
if (requireNamespace("car", quietly = TRUE)) print(car::Anova(m, type = 2))`).join('\n')}
${r.manova ? `print(summary(manova(as.matrix(d[${list2r(r.outcomes.map((x) => x.outcome))}]) ~ d[[${text2r(r.group)}]])))\n` : ''}`
}

export function repeatedSection(r: Repeated, t: T): Section {
  const two = r.measures.length === 2
  const [time] = r.tests
  const cross = r.tests.find((x) => x.name === 'interaction')
  const between = r.tests.find((x) => x.name === 'between')
  const names = { time: t('Entre os momentos', 'Between the moments'), interaction: t('Um grupo mudou mais que o outro?', 'Did one group change more than the other?'), between: t('Entre os grupos, no geral', 'Between the groups, overall') } as Record<string, string>
  const f = (x: Repeated['tests'][number]) => ({ head: names[x.name], cells: [{ v: x.stat, digits: 2 }, { v: `${x.df1}; ${x.df2}` }, { v: x.corrected, p: true, strong: x.corrected < 0.05 }, { v: x.effect }] })
  const [first, last] = [r.measures[0], r.measures.at(-1)!]
  const pair = r.pairs[0]
  const apart = r.pairs.filter((p) => p.holm < 0.05)
  const list = r.measures.map((m) => m.name).join(', ')
  return {
    id: 'repeated', group: 'data', title: t(`Antes e depois: ${two ? `${first.name} e ${last.name}` : `${r.measures.length} momentos`}`, `Before and after: ${two ? `${first.name} and ${last.name}` : `${r.measures.length} moments`}`),
    lead: `${t(`Compara ${list} nas mesmas pessoas.`, `Compares ${list} in the same people.`)} ${cases(r.n, r.excluded, t)}`,
    criteria: [
      { text: t('Valor-p abaixo de 0,05: dificilmente a mudança é só acaso.', 'P-value below 0.05: the change is hardly just chance.'), source: '' },
      ...(two ? [] : [from('greenhouse1959', t('O valor-p já traz a correção de Greenhouse-Geisser, que protege quando a variação muda de um momento para outro.', 'The p-value already carries the Greenhouse-Geisser correction, which protects when the spread changes from one moment to another.'))]),
      from('cohen1988', two ? t('Tamanho do efeito (d): 0,2 é pequeno, 0,5 é médio e 0,8 é grande.', 'Effect size (d): 0.2 is small, 0.5 is medium and 0.8 is large.') : t('Tamanho do efeito (parte da variação explicada): 0,01 é pequeno, 0,06 é médio e 0,14 é grande.', 'Effect size (share of variation explained): 0.01 is small, 0.06 is medium and 0.14 is large.')),
      ...(r.bayes === undefined ? [] : [bayesRule(t)]),
    ],
    tables: [
      { title: t('Média em cada momento', 'Mean at each moment'), corner: t('Momento', 'Moment'), columns: [t('Média', 'Mean'), t('Desvio-padrão', 'Standard deviation'), t('Mediana', 'Median'), ...range95(t)], rows: r.measures.map((m) => ({ head: m.name, cells: [{ v: m.mean }, { v: m.sd }, { v: m.median }, { v: m.low }, { v: m.high }] })) },
      ...(r.group ? [{ title: t('Média de cada grupo', 'Mean of each group'), corner: r.group.name, columns: [t('Casos', 'Cases'), ...r.measures.map((m) => m.name)], rows: r.group.levels.map((l, i) => ({ head: l, cells: [{ v: r.group!.sizes[i], digits: 0 }, ...r.group!.means[i].map((v) => ({ v }))] })) }] : []),
      two && !r.group ? {
        title: t('Houve mudança?', 'Was there a change?'), corner: t('Teste', 'Test'), columns: [t('Estatística', 'Statistic'), pvalue(t), t('Tamanho do efeito', 'Effect size')],
        rows: [
          { head: t(`Teste t pareado (${freedom(pair.df, t)})`, `Paired t-test (${freedom(pair.df, t)})`), cells: [{ v: pair.stat, digits: 2 }, { v: pair.p, p: true, strong: pair.p < 0.05 }, { v: pair.effect, digits: 2, strong: true }] },
          { head: t('Wilcoxon (só a ordem)', 'Wilcoxon (order only)'), cells: [{ v: r.ranks.stat, digits: 1 }, { v: r.ranks.p, p: true }, { v: r.ranks.effect, digits: 2 }] },
          { head: t('Fator de Bayes', 'Bayes factor'), cells: [bayesCell(r.bayes!, t), { v: null }, { v: null }] },
        ],
        note: t(`Mudança média de ${num(pair.diff, t)}, com faixa de 95% de ${num(pair.low, t)} a ${num(pair.high, t)}. Tamanho do efeito: d das diferenças e, na segunda linha, correlação bisserial de postos.`, `Mean change of ${num(pair.diff, t)}, with a 95% range from ${num(pair.low, t)} to ${num(pair.high, t)}. Effect size: d of the differences and, in the second row, rank-biserial correlation.`),
      } : {
        title: t('Houve mudança?', 'Was there a change?'), corner: t('Fonte', 'Source'), columns: ['F', t('Graus de liberdade', 'Degrees of freedom'), pvalue(t), t('Tamanho do efeito', 'Effect size')], rows: r.tests.map(f),
        note: t(`Tamanho do efeito: eta ao quadrado parcial.${two ? '' : ` Épsilon da correção: ${num(r.epsilon, t, 3)}. Só pela ordem (Friedman): qui-quadrado ${num(r.ranks.stat, t)}, valor-p ${r.ranks.p < 0.001 ? 'abaixo de 0,001' : num(r.ranks.p, t, 3)}.`}`, `Effect size: partial eta squared.${two ? '' : ` Epsilon of the correction: ${num(r.epsilon, t, 3)}. By order only (Friedman): chi-square ${num(r.ranks.stat, t)}, p-value ${r.ranks.p < 0.001 ? 'below 0.001' : num(r.ranks.p, t, 3)}.`}`),
      },
      ...(two ? [] : [pairsTable(r.pairs, t, t('De qual momento para qual?', 'From which moment to which?'))]),
    ],
    ...(r.group && r.group.levels.length <= 6 ? { scatters: [{ title: t('Média de cada grupo em cada momento', 'Mean of each group at each moment'), whole: true, x: t(`Momento (1 = ${first.name})`, `Moment (1 = ${first.name})`), y: t('Média', 'Mean'), points: [], distinct: true, lines: r.group.levels.map((l, i) => ({ name: l, points: r.group!.means[i].map((v, j): [number, number] => [j + 1, v]) })), xRange: [1, r.measures.length] as [number, number], yRange: span(r.group.means.flat()) }] }
      : { bars: [{ title: t('Médias, com faixa de 95%', 'Means, with 95% range'), rows: r.measures.map((m) => ({ name: m.name, v: m.mean, low: m.low, high: m.high })) }] }),
    advice: [
      cross && cross.corrected < 0.05 ? t(`Os grupos de ${r.group!.name} mudaram de forma diferente. Leia a mudança de cada um; a média geral esconde isso.`, `The groups of ${r.group!.name} changed in different ways. Read the change of each one; the overall mean hides this.`)
        : time.corrected < 0.05 ? t(`Houve mudança: a média foi de ${num(first.mean, t)} em ${first.name} para ${num(last.mean, t)} em ${last.name}.`, `There was a change: the mean went from ${num(first.mean, t)} in ${first.name} to ${num(last.mean, t)} in ${last.name}.`) : t('Não há evidência de mudança entre os momentos.', 'There is no evidence of change between the moments.'),
      ...(cross && cross.corrected >= 0.05 ? [t('Não há evidência de que um grupo tenha mudado mais que o outro.', 'There is no evidence that one group changed more than the other.')] : []),
      ...(between && between.p < 0.05 ? [t('Os grupos já diferem no geral, somando todos os momentos.', 'The groups already differ overall, adding up all the moments.')] : []),
      ...(!two && time.corrected < 0.05 && apart.length ? [t(`Diferem entre si: ${apart.map((k) => `${k.a} e ${k.b}`).join('; ')}.`, `They differ from each other: ${apart.map((k) => `${k.a} and ${k.b}`).join('; ')}.`)] : []),
      ...(r.bayes === undefined ? [] : bayesSays(r.bayes, pair.p, t)),
      ...(r.group ? [] : [t('Sem um grupo de comparação, a mudança pode ter outra causa: o tempo, a repetição da pergunta ou um acontecimento.', 'Without a comparison group, the change may have another cause: time, the repeated question or some event.')]),
    ],
  }
}
/** Faixa do eixo com folga. */
export const span = (v: number[]): [number, number] => {
  const [lo, hi] = [v.reduce((a, b) => Math.min(a, b), Infinity), v.reduce((a, b) => Math.max(a, b), -Infinity)]
  const room = (hi - lo || Math.abs(hi) || 1) * 0.08
  return [lo - room, hi + room]
}
export function repeatedScript(r: Repeated, t: T, all: string): string {
  const names = r.measures.map((m) => m.name)
  const g = r.group ? `factor(d[[${text2r(r.group.name)}]])` : '1'
  return `# ${t('Antes e depois', 'Before and after')}
d <- na.omit(${all}[${list2r([...names, ...(r.group ? [r.group.name] : [])])}])
y <- as.matrix(d[${list2r(names)}])
print(colMeans(y))
${names.length === 2 && !r.group ? `print(t.test(y[, 2], y[, 1], paired = TRUE)); print(wilcox.test(y[, 2], y[, 1], paired = TRUE, exact = FALSE))` : `print(friedman.test(y))
# ${t('Medidas repetidas; requer', 'Repeated measures; requires')} install.packages("car")
if (requireNamespace("car", quietly = TRUE)) {
  momento <- data.frame(momento = factor(seq_len(ncol(y))))
  print(summary(car::Anova(lm(y ~ ${g}), idata = momento, idesign = ~momento, type = ${r.group ? 2 : 3}), multivariate = FALSE))
}`}
`
}
