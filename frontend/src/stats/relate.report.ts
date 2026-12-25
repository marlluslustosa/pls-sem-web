import type { T } from '../i18n.ts'
import type { Section, Table } from '../report/types.ts'
import { span } from './compare.report.ts'
import { list2r } from './columns.ts'
import type { Agreement, Crosstab, Relate } from './relate.ts'
import { bayesCell, bayesRule, cases, freedom, from, mark, num, percent, pvalue, range95, sizeOf } from './text.ts'

// ------------------------------------------------------------------ correlação
export const methodName = (m: Relate['method']) => ({ pearson: 'Pearson', spearman: 'Spearman', kendall: 'Kendall' })[m]
export function relateSection(r: Relate, t: T): Section {
  const several = r.links.length > 1
  const real = r.links.filter((l) => l.holm < 0.05).sort((a, b) => Math.abs(b.r) - Math.abs(a.r))
  const ns = r.links.map((l) => l.n)
  const [lo, hi] = [Math.min(...ns), Math.max(...ns)]
  const at = (a: string, b: string) => r.links.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))!
  const bayes = r.links.some((l) => l.bayes !== undefined)
  const ranged = r.links.some((l) => l.low !== undefined)
  const sorted = [...r.links].sort((a, b) => Math.abs(b.r) - Math.abs(a.r))
  const matrix: Table = {
    title: t('Matriz de correlação', 'Correlation matrix'), corner: '', columns: r.variables.slice(0, -1),
    rows: r.variables.slice(1).map((v, i) => ({ head: v, cells: r.variables.slice(0, -1).map((w, j) => (j <= i ? { v: at(v, w).r, digits: 2, strong: at(v, w).holm < 0.05 } : { v: '' })) })),
    note: t('Em negrito, as correlações com valor-p ajustado abaixo de 0,05.', 'In bold, the correlations with an adjusted p-value below 0.05.'),
  }
  const strongest = sorted[0]
  const same = r.links.filter((l) => Math.abs(l.r) >= 0.9)
  return {
    id: 'relate', group: 'data', title: t(`Correlação: ${r.variables.length === 2 ? r.variables.join(t(' e ', ' and ')) : `${r.variables.length} colunas`}`, `Correlation: ${r.variables.length === 2 ? r.variables.join(' and ') : `${r.variables.length} columns`}`),
    lead: [t('Mostra quais colunas sobem e descem juntas.', 'Shows which columns go up and down together.'), r.controls.length ? t(`O efeito de ${r.controls.join(', ')} foi descontado (correlação parcial).`, `The effect of ${r.controls.join(', ')} was discounted (partial correlation).`) : '',
      lo === hi ? t(`${lo} casos.`, `${lo} cases.`) : t(`Cada par usa quem respondeu às duas colunas: de ${lo} a ${hi} casos.`, `Each pair uses whoever answered both columns: from ${lo} to ${hi} cases.`)].filter(Boolean).join(' '),
    criteria: [
      { text: t('A correlação vai de −1 a 1. Perto de 0, não há relação; o sinal negativo diz que uma sobe quando a outra desce.', 'Correlation goes from −1 to 1. Close to 0, there is no relationship; the negative sign says that one goes up when the other goes down.'), source: '' },
      from('cohen1988', t('Força: 0,10 é pequena, 0,30 é média e 0,50 é grande, sem contar o sinal.', 'Strength: 0.10 is small, 0.30 is medium and 0.50 is large, regardless of the sign.')),
      ...(bayes ? [bayesRule(t)] : []),
    ],
    tables: [
      ...(r.variables.length > 2 ? [matrix] : []),
      {
        title: t('Cada par, do mais forte ao mais fraco', 'Each pair, from strongest to weakest'), corner: t('Par', 'Pair'), detail: r.variables.length > 2,
        columns: [t(`Correlação de ${methodName(r.method)}`, `${methodName(r.method)} correlation`), ...(ranged ? range95(t) : []), pvalue(t), ...(several ? [t('Valor-p ajustado', 'Adjusted p-value')] : []), ...(bayes ? [t('Fator de Bayes', 'Bayes factor')] : []), t('Casos', 'Cases')],
        rows: sorted.map((l) => ({ head: `${l.a} – ${l.b}`, cells: [{ v: l.r, strong: l.holm < 0.05 }, ...(ranged ? [{ v: l.low ?? null }, { v: l.high ?? null }] : []), { v: l.p, p: true }, ...(several ? [{ v: l.holm, p: true }] : []), ...(bayes ? [bayesCell(l.bayes ?? NaN, t)] : []), { v: l.n, digits: 0 }] })),
        note: several ? t('O valor-p ajustado desconta o número de pares testados (Holm).', 'The adjusted p-value discounts the number of pairs tested (Holm).') : undefined,
      },
    ],
    advice: [
      real.length ? t(`${several ? `${real.length} de ${r.links.length} pares têm` : 'Há'} relação que dificilmente é acaso. A mais forte é entre ${real[0].a} e ${real[0].b}: ${num(real[0].r, t)}, de tamanho ${sizeOf(real[0].r, [0.1, 0.3, 0.5], t)}.`, `${several ? `${real.length} of ${r.links.length} pairs have` : 'There is'} a relationship that is hardly chance. The strongest is between ${real[0].a} and ${real[0].b}: ${num(real[0].r, t)}, of ${sizeOf(real[0].r, [0.1, 0.3, 0.5], t)} size.`)
        : t(`Nenhum par tem relação clara. A maior foi ${num(strongest.r, t)}.`, `No pair has a clear relationship. The largest was ${num(strongest.r, t)}.`),
      ...(same.length ? [t(`Quase iguais: ${same.slice(0, 5).map((l) => `${l.a} e ${l.b}`).join('; ')}. Podem estar medindo a mesma coisa.`, `Almost equal: ${same.slice(0, 5).map((l) => `${l.a} and ${l.b}`).join('; ')}. They may be measuring the same thing.`)] : []),
      ...(r.method === 'pearson' ? [t('Pearson só enxerga relações em linha reta. Com respostas em ordem ou valores muito distantes, confira com Spearman, em Mais opções.', 'Pearson only sees straight-line relationships. With ordered answers or very distant values, check with Spearman, in More options.')] : []),
      t('Andar junto não quer dizer que uma causa a outra.', 'Moving together does not mean that one causes the other.'),
    ],
  }
}
export function relateScript(r: Relate, t: T, all: string): string {
  const partial = r.controls.length > 0
  return `# ${t('Correlação', 'Correlation')} (${methodName(r.method)})
d <- ${all}[${list2r([...r.variables, ...r.controls])}]
${partial ? `# ${t('Correlação parcial; requer', 'Partial correlation; requires')} install.packages("ppcor")
if (requireNamespace("ppcor", quietly = TRUE)) for (par in combn(${list2r(r.variables)}, 2, simplify = FALSE)) {
  x <- na.omit(d[c(par, ${list2r(r.controls)})])
  print(par); print(ppcor::pcor.test(x[[1]], x[[2]], x[-(1:2)], method = "${r.method}"))
}` : `print(round(cor(d, use = "pairwise.complete.obs", method = "${r.method}"), 3))
for (par in combn(names(d), 2, simplify = FALSE)) { print(par); print(cor.test(d[[par[1]]], d[[par[2]]], method = "${r.method}"${r.method === 'pearson' ? '' : ', exact = FALSE'})) }`}
`
}

// ------------------------------------------------------------------ duas categorias
export function crosstabSection(r: Crosstab, t: T): Section {
  const p = r.exact?.p ?? r.p
  const k = Math.min(r.rows.length, r.columns.length) - 1
  const cuts: [number, number, number] = [0.1 / Math.sqrt(k), 0.3 / Math.sqrt(k), 0.5 / Math.sqrt(k)]
  const total = r.counts.map((x) => x.reduce((a, b) => a + b, 0))
  const cells = r.residuals.flatMap((x, i) => x.map((v, j) => ({ v, i, j }))).sort((a, b) => b.v - a.v)
  const more = cells.filter((c) => c.v >= 2).slice(0, 3)
  return {
    id: 'crosstab', group: 'data', title: t(`Tabela cruzada: ${r.row} e ${r.column}`, `Cross-tabulation: ${r.row} and ${r.column}`),
    lead: `${t(`Vê se as respostas de ${r.column} mudam conforme ${r.row}.`, `Sees whether the answers of ${r.column} change with ${r.row}.`)} ${cases(r.n, r.excluded, t)}`,
    criteria: [
      { text: t('Valor-p abaixo de 0,05: as duas colunas estão ligadas.', 'P-value below 0.05: the two columns are linked.'), source: '' },
      from('cohen1988', t(`V de Cramér, a força da ligação. Nesta tabela, ${num(cuts[0], t)} é pequena, ${num(cuts[1], t)} é média e ${num(cuts[2], t)} é grande.`, `Cramér's V, the strength of the link. In this table, ${num(cuts[0], t)} is small, ${num(cuts[1], t)} is medium and ${num(cuts[2], t)} is large.`)),
      { text: t('Resíduo ajustado acima de 2 ou abaixo de −2: a combinação aparece mais, ou menos, do que o acaso faria.', 'Adjusted residual above 2 or below −2: the combination appears more, or less, than chance would make it.'), source: '' },
    ],
    tables: [
      { title: t('Porcentagem em cada linha', 'Percentage in each row'), corner: r.row, columns: [...r.columns, t('Casos', 'Cases')], rows: r.rows.map((name, i) => ({ head: name, cells: [...r.counts[i].map((v, j) => ({ v: `${percent(v / total[i], t, 1)} (${v})`, strong: r.residuals[i][j] >= 2 })), { v: total[i], digits: 0 }] })), note: t('Entre parênteses, o número de casos. Em negrito, o que aparece mais do que o acaso faria.', 'In brackets, the number of cases. In bold, what appears more than chance would make it.') },
      {
        title: t('As duas estão ligadas?', 'Are the two linked?'), corner: t('Medida', 'Measure'), columns: [t('Valor', 'Value'), pvalue(t)],
        rows: [
          { head: t(`Qui-quadrado (${freedom(r.df, t)})`, `Chi-square (${freedom(r.df, t)})`), cells: [{ v: r.stat, digits: 2 }, { v: r.p, p: true, strong: !r.exact && r.p < 0.05 }] },
          ...(r.exact ? [{ head: r.exact.simulated ? t('Qui-quadrado por sorteio', 'Chi-square by simulation') : t('Teste exato de Fisher', "Fisher's exact test"), cells: [{ v: null }, { v: r.exact.p, p: true, strong: r.exact.p < 0.05 }] }] : []),
          { head: t('V de Cramér', "Cramér's V"), cells: [{ v: r.v, digits: 2, strong: true }, { v: null }] },
          ...(r.odds ? [{ head: t('Razão de chances', 'Odds ratio'), cells: [{ v: r.odds.value, digits: 2 }, { v: null }] }] : []),
        ],
        note: [r.odds ? t(`Razão de chances com faixa de 95% de ${num(r.odds.low, t)} a ${num(r.odds.high, t)}.`, `Odds ratio with a 95% range from ${num(r.odds.low, t)} to ${num(r.odds.high, t)}.`) : '', r.exact ? t(`A conclusão segue ${r.exact.simulated ? 'o sorteio, com 10.000 repetições, porque há casas com poucos casos' : 'o teste exato, que vale em qualquer tamanho de amostra'}.`, `The conclusion follows ${r.exact.simulated ? 'the simulation, with 10,000 repetitions, because some cells have few cases' : 'the exact test, which holds for any sample size'}.`) : ''].filter(Boolean).join(' ') || undefined,
      },
      { title: t('Resíduos ajustados', 'Adjusted residuals'), corner: r.row, columns: r.columns, detail: true, rows: r.rows.map((name, i) => ({ head: name, cells: r.residuals[i].map((v) => ({ v, digits: 2, strong: Math.abs(v) >= 2 })) })) },
    ],
    advice: [
      p < 0.05 ? t(`As duas colunas estão ligadas, com força de tamanho ${sizeOf(r.v, cuts, t)}.`, `The two columns are linked, with a strength of ${sizeOf(r.v, cuts, t)} size.`) : t(`Não há evidência de ligação entre ${r.row} e ${r.column}.`, `There is no evidence of a link between ${r.row} and ${r.column}.`),
      ...(p < 0.05 && more.length ? [t(`Aparecem mais do que o acaso faria: ${more.map((c) => `${r.rows[c.i]} com ${r.columns[c.j]}`).join('; ')}.`, `They appear more than chance would make them: ${more.map((c) => `${r.rows[c.i]} with ${r.columns[c.j]}`).join('; ')}.`)] : []),
      ...(r.small > 0.2 ? [t('Muitas combinações têm poucos casos. Junte categorias parecidas em Preparar os dados e refaça.', 'Many combinations have few cases. Merge similar categories in Prepare the data and redo it.')] : []),
    ],
  }
}
export function crosstabScript(r: Crosstab, t: T, all: string): string {
  return `# ${t('Tabela cruzada', 'Cross-tabulation')}
d <- na.omit(${all}[${list2r([r.row, r.column])}])
tabela <- table(d[[1]], d[[2]]); print(prop.table(tabela, 1))
q <- chisq.test(tabela, correct = FALSE); print(q); print(q$stdres)
print(c(V = sqrt(unname(q$statistic) / (sum(tabela) * (min(dim(tabela)) - 1)))))
${r.exact ? (r.exact.simulated ? 'set.seed(123); print(chisq.test(tabela, simulate.p.value = TRUE, B = 10000))\n' : 'print(fisher.test(tabela))\n') : ''}`
}

// ------------------------------------------------------------------ concordância
export function agreementSection(r: Agreement, t: T): Section {
  const list = r.raters.join(', ')
  const base = { id: 'agreement', group: 'data' as const, title: t(`Concordância: ${r.raters.length === 2 ? r.raters.join(' e ') : `${r.raters.length} avaliadores`}`, `Agreement: ${r.raters.length === 2 ? r.raters.join(' and ') : `${r.raters.length} raters`}`) }
  const lead = `${t(`Vê se ${list} dão o mesmo resultado para o mesmo caso.`, `Sees whether ${list} give the same result for the same case.`)} ${cases(r.n, r.excluded, t)}`
  if (r.icc) {
    const pick = (type: string) => r.icc!.find((x) => x.type === type)!
    const [one, mean] = [pick('ICC2'), pick('ICC2k')]
    const names: Record<string, string> = {
      ICC2: t('Um avaliador sozinho', 'A single rater'), ICC2k: t('A média de todos', 'The average of all'), ICC1: t('ICC(1,1), avaliadores diferentes a cada caso', 'ICC(1,1), different raters for each case'), ICC1k: t('ICC(1,k), a média deles', 'ICC(1,k), their average'),
      ICC3: t('ICC(3,1), só a consistência, avaliadores fixos', 'ICC(3,1), consistency only, fixed raters'), ICC3k: t('ICC(3,k), a média deles', 'ICC(3,k), their average'),
    }
    const word = (v: number) => (v < 0.5 ? t('fraca', 'poor') : v < 0.75 ? t('moderada', 'moderate') : v < 0.9 ? t('boa', 'good') : t('excelente', 'excellent'))
    const row = (type: string) => { const x = pick(type); return { head: names[type], cells: [{ v: x.value, strong: type === 'ICC2', ...(type === 'ICC2' ? { status: mark(x.value >= 0.75) } : {}) }, { v: x.low }, { v: x.high }, { v: x.p, p: true }] } }
    const b = r.bland
    const xs = b?.points.map((p) => p.x) ?? []
    return {
      ...base, lead,
      criteria: [
        from('koo2016', t('Coeficiente de correlação intraclasse (ICC): abaixo de 0,50 é fraco, de 0,50 a 0,75 é moderado, de 0,75 a 0,90 é bom e acima de 0,90 é excelente. Leia também o menor valor da faixa.', 'Intraclass correlation coefficient (ICC): below 0.50 is poor, from 0.50 to 0.75 is moderate, from 0.75 to 0.90 is good and above 0.90 is excellent. Also read the lowest value of the range.')),
        ...(b ? [from('bland1986', t('Gráfico de Bland-Altman: cerca de 95% das diferenças ficam entre as duas linhas tracejadas. Quem decide se essa distância é aceitável é o uso que se fará da medida.', 'Bland-Altman plot: about 95% of the differences are between the two dashed lines. Whether that distance is acceptable depends on the use of the measure.'))] : []),
      ],
      tables: [
        { title: t('Quanto concordam?', 'How much do they agree?'), corner: t('Usar', 'Use'), columns: ['ICC', ...range95(t), pvalue(t)], rows: [row('ICC2'), row('ICC2k')], note: t('ICC(2,1) e ICC(2,k), de concordância absoluta: contam também a diferença de nível entre os avaliadores.', 'ICC(2,1) and ICC(2,k), absolute agreement: they also count the difference in level between raters.') },
        ...(b ? [{ title: t('Diferença entre os dois', 'Difference between the two'), corner: t('Medida', 'Measure'), columns: [t('Valor', 'Value')], rows: [{ head: t(`Diferença média (${r.raters[0]} menos ${r.raters[1]})`, `Mean difference (${r.raters[0]} minus ${r.raters[1]})`), cells: [{ v: b.bias }] }, { head: t('Limite inferior de concordância', 'Lower limit of agreement'), cells: [{ v: b.low }] }, { head: t('Limite superior de concordância', 'Upper limit of agreement'), cells: [{ v: b.high }] }, { head: t('Casos fora dos limites', 'Cases outside the limits'), cells: [{ v: `${b.outside} (${percent(b.outside / r.n, t, 1)})` }] }] }] : []),
        { title: t('Outras formas do ICC', 'Other forms of the ICC'), corner: t('Forma', 'Form'), columns: ['ICC', ...range95(t), pvalue(t)], detail: true, rows: ['ICC1', 'ICC1k', 'ICC3', 'ICC3k'].map(row) },
      ],
      ...(b ? { scatters: [{ title: t('Bland-Altman: diferença em cada caso', 'Bland-Altman: difference in each case'), x: t('Média dos dois', 'Mean of the two'), y: t('Diferença', 'Difference'), points: b.points, zero: true, lines: [{ name: t('Diferença média', 'Mean difference'), points: [[span(xs)[0], b.bias], [span(xs)[1], b.bias]] as [number, number][] }, { name: t('Limites de concordância', 'Limits of agreement'), points: [[span(xs)[0], b.low], [span(xs)[1], b.low]] as [number, number][] }, { name: '', points: [[span(xs)[0], b.high], [span(xs)[1], b.high]] as [number, number][] }], xRange: span(xs), yRange: span([...b.points.map((p) => p.y), b.low, b.high, 0]) }] } : {}),
      advice: [
        t(`A concordância de um avaliador sozinho é ${word(one.value)}: ${num(one.value, t)}. ${mean.value >= 0.75 && one.value < 0.75 ? `Use a média de todos: ela chega a ${num(mean.value, t)}.` : ''}`, `The agreement of a single rater is ${word(one.value)}: ${num(one.value, t)}. ${mean.value >= 0.75 && one.value < 0.75 ? `Use the average of all: it reaches ${num(mean.value, t)}.` : ''}`).trim(),
        ...(one.value < 0.5 ? [t('Reveja o manual com os avaliadores e repita com novos casos. Se o uso permitir, trabalhe com a média de vários avaliadores.', 'Review the manual with the raters and repeat with new cases. If the use allows it, work with the average of several raters.')] : []),
        ...(one.low < 0.5 && one.value >= 0.5 ? [t(`A faixa de 95% começa em ${num(one.low, t)}: com mais casos, a conclusão pode mudar.`, `The 95% range starts at ${num(one.low, t)}: with more cases, the conclusion may change.`)] : []),
        ...(b && b.slopeP < 0.05 ? [t('A diferença muda com o tamanho da medida. Os limites de concordância não valem igual para valores baixos e altos.', 'The difference changes with the size of the measure. The limits of agreement do not hold equally for low and high values.')] : []),
      ],
    }
  }
  const k = r.kappa!
  const word = k.value <= 0 ? t('nenhuma', 'none') : k.value <= 0.2 ? t('muito leve', 'slight') : k.value <= 0.4 ? t('fraca', 'fair') : k.value <= 0.6 ? t('moderada', 'moderate') : k.value <= 0.8 ? t('substancial', 'substantial') : t('quase perfeita', 'almost perfect')
  const name = k.fleiss ? t('Kappa de Fleiss', "Fleiss' kappa") : k.weighted ? t('Kappa com pesos', 'Weighted kappa') : t('Kappa de Cohen', "Cohen's kappa")
  return {
    ...base, lead,
    criteria: [
      from('landis1977', t('Kappa: a concordância que sobra depois de descontar o acaso. Até 0,20 é muito leve; até 0,40, fraca; até 0,60, moderada; até 0,80, substancial; acima, quase perfeita.', 'Kappa: the agreement left after discounting chance. Up to 0.20 is slight; up to 0.40, fair; up to 0.60, moderate; up to 0.80, substantial; above, almost perfect.')),
      ...(k.weighted ? [from('cohen1968', t('Com respostas em ordem, errar por uma casa pesa menos do que errar por várias (pesos quadráticos).', 'With ordered answers, missing by one step weighs less than missing by several (quadratic weights).'))] : []),
    ],
    tables: [
      { title: t('Quanto concordam?', 'How much do they agree?'), corner: t('Medida', 'Measure'), columns: [t('Valor', 'Value'), ...range95(t), pvalue(t)], rows: [{ head: name, cells: [{ v: k.value, strong: true, status: mark(k.value > 0.6) }, { v: k.low }, { v: k.high }, { v: k.p, p: true }] }, { head: t('Respostas iguais', 'Equal answers'), cells: [{ v: percent(k.observed, t, 1) }, { v: null }, { v: null }, { v: null }] }] },
      ...(k.table ? [{ title: t('Onde concordam e onde não', 'Where they agree and where they do not'), corner: `${r.raters[0]} \\ ${r.raters[1]}`, columns: k.levels, rows: k.table.map((x, i) => ({ head: k.levels[i], cells: x.map((v, j) => ({ v, digits: 0, strong: i === j })) })), note: t('Na diagonal, em negrito, as respostas iguais.', 'On the diagonal, in bold, the equal answers.') }] : []),
    ],
    advice: [
      t(`A concordância é ${word}: ${num(k.value, t)}.`, `The agreement is ${word}: ${num(k.value, t)}.`),
      ...(k.value <= 0.6 ? [t('Antes de usar as avaliações, reveja o manual com os avaliadores e repita com novos casos.', 'Before using the ratings, review the manual with the raters and repeat with new cases.')] : []),
      ...(k.observed > 0.8 && k.value < 0.6 ? [t('Há muitas respostas iguais, mas quase todas na mesma categoria. Nessa situação, o kappa fica baixo; relate os dois números.', 'There are many equal answers, but almost all in the same category. In that situation, kappa is low; report both numbers.')] : []),
    ],
  }
}
export function agreementScript(r: Agreement, t: T, all: string): string {
  const k = r.kappa
  return `# ${t('Concordância', 'Agreement')}
d <- na.omit(${all}[${list2r(r.raters)}])
${r.icc ? `# ${t('ICC; requer', 'ICC; requires')} install.packages("psych")
if (requireNamespace("psych", quietly = TRUE)) print(psych::ICC(d, lmer = FALSE))
${r.bland ? 'dif <- d[[1]] - d[[2]]\nprint(mean(dif) + c(inferior = -1, media = 0, superior = 1) * qnorm(0.975) * sd(dif))\n' : ''}` : `# ${t('Kappa; requer', 'Kappa; requires')} install.packages("irr")
if (requireNamespace("irr", quietly = TRUE)) print(${k!.fleiss ? 'irr::kappam.fleiss(d)' : `irr::kappa2(data.frame(lapply(d, factor, levels = ${list2r(k!.levels)}, ordered = TRUE)), weight = "${k!.weighted ? 'squared' : 'unweighted'}")`})
`}`
}
