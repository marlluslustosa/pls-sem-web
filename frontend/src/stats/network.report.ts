import type { T } from '../i18n.ts'
import type { GraphPlot, Section } from '../report/types.ts'
import { list2r, text2r } from './columns.ts'
import type { Net, TwoNets } from './network.ts'
import { cases, from, mark, num, percent, pvalue, range95 } from './text.ts'

const listed = (v: string[], t: T) => (v.length < 2 ? v.join('') : `${v.slice(0, -1).join(', ')} ${t('e', 'and')} ${v.at(-1)}`)
const how = (kind: Net['kind'], t: T) => ({
  pearson: t('correlações parciais, a partir de Pearson', 'partial correlations, from Pearson'), spearman: t('correlações parciais, a partir de Spearman', 'partial correlations, from Spearman'),
  polychoric: t('correlações parciais, a partir das policóricas', 'partial correlations, from polychoric ones'), ising: t('modelo de Ising, próprio para respostas de dois valores', 'Ising model, made for answers with two values'),
}[kind])
const base = (kind: Net['kind'], t: T) => (kind === 'ising'
  ? from('vanborkulo2014', t('Cada ligação vem de uma regressão logística que corta as mais fracas; só fica a que aparece dos dois lados.', 'Each link comes from a logistic regression that cuts the weakest ones; only those that appear on both sides stay.'))
  : from('epskamp2018a', t('Cada ligação é a relação entre duas perguntas depois de descontar todas as outras. As fracas são cortadas (EBICglasso).', 'Each link is the relationship between two questions after discounting all the others. Weak ones are cut (EBICglasso).')))

export function networkSection(r: Net, t: T): Section {
  const p = r.items.length
  const drawn = r.edges.filter((e) => e.v !== 0).sort((a, b) => Math.abs(b.v) - Math.abs(a.v))
  const name = (e: { a: number; b: number }) => `${r.items[e.a]} – ${r.items[e.b]}`
  const order = r.strength.map((_, i) => i).sort((a, b) => r.strength[b] - r.strength[a])
  const top = order[0]
  const teams = [...new Set(r.groups)].map((g) => r.items.filter((_, i) => r.groups[i] === g))
  const real = teams.filter((g) => g.length > 1)
  const alone = teams.filter((g) => g.length === 1).map((g) => g[0])
  const agree = r.blocks ? r.items.every((_, i) => r.items.every((__, j) => (r.blocks![i] === r.blocks![j]) === (r.groups[i] === r.groups[j]))) : null
  const astray = r.blocks ? r.items.filter((_, i) => { const mates = r.items.map((__, j) => j).filter((j) => j !== i && r.blocks![j] === r.blocks![i]); return mates.length > 0 && !mates.some((j) => r.groups[j] === r.groups[i]) }) : []
  // Constructos com a maioria das perguntas na mesma comunidade de outro constructo.
  const joined = r.blocks ? real.map((g) => [...new Set(g.map((n) => r.blocks![r.items.indexOf(n)]))].filter((b) => 2 * g.filter((n) => r.blocks![r.items.indexOf(n)] === b).length > r.blocks!.filter((x) => x === b).length)).find((b) => b.length > 1) : undefined
  const graph: GraphPlot = { title: t('A rede: cada círculo é uma pergunta, cada linha é uma ligação', 'The network: each circle is a question, each line is a link'), by: t('cor do círculo: comunidade', 'circle colour: community'), nodes: r.items.map((n, i) => ({ name: n, x: r.place[i][0], y: r.place[i][1], group: r.groups[i] })), edges: drawn.map(({ a, b, v }) => ({ a, b, v })) }
  const cs = (v: number) => ({ v: percent(v, t), strong: true, status: v < 0.25 ? 'bad' as const : mark(v >= 0.5) })
  const [first] = r.counts
  const unsure = drawn.filter((e) => e.kept < 0.5)
  const [lo, hi] = [r.drops[0].drop, r.drops.at(-1)!.drop]
  return {
    id: 'network', group: 'data', title: t(`Rede: ${p} perguntas`, `Network: ${p} questions`),
    lead: `${t(`Mostra quais perguntas estão ligadas diretamente umas às outras, descontando todas as demais. Não supõe um conceito escondido por trás delas, como o PLS-SEM faz.`, 'Shows which questions are directly linked to each other, discounting all the rest. It does not assume a hidden concept behind them, as PLS-SEM does.')} ${cases(r.n, r.excluded, t)}`,
    graphs: [graph],
    criteria: [
      base(r.kind, t),
      from('epskamp2018b', t('Estabilidade (CS): parte dos casos que se pode tirar sem mudar a ordem das perguntas. Precisa passar de 25% e, de preferência, de 50%.', 'Stability (CS): share of the cases that can be removed without changing the order of the questions. It must be above 25% and, preferably, above 50%.')),
      from('robinaugh2016', t('Força: soma das ligações da pergunta, sem o sinal. Influência esperada: a mesma soma, com o sinal.', 'Strength: sum of the links of the question, ignoring the sign. Expected influence: the same sum, with the sign.')),
      from('golino2017', t('Comunidades: perguntas mais ligadas entre si do que com as outras (análise gráfica exploratória).', 'Communities: questions more linked to each other than to the others (exploratory graph analysis).')),
      from('christensen2021', t('Estabilidade das comunidades: abaixo de cerca de 70%, a pergunta troca de comunidade de uma amostra para outra (nas simulações, a faixa foi de 65% a 75%).', 'Stability of the communities: below about 70%, the question changes community from one sample to another (in the simulations, the range was 65% to 75%).')),
      ...(r.r2 ? [from('haslbeck2018', t('Previsão: quanto da variação de uma pergunta as vizinhas explicam.', 'Predictability: how much of the variation of a question its neighbours explain.'))] : []),
    ],
    tables: [
      {
        title: t('Que perguntas são mais centrais?', 'Which questions are more central?'), corner: t('Pergunta', 'Question'), columns: [t('Força', 'Strength'), t('Influência esperada', 'Expected influence'), ...(r.r2 ? [t('Previsão', 'Predictability')] : []), t('Comunidade', 'Community')],
        rows: order.map((i) => ({ head: r.items[i], cells: [{ v: r.strength[i], strong: i === top || r.tied.includes(i) }, { v: r.influence[i] }, ...(r.r2 ? [{ v: percent(r.r2[i], t) }] : []), { v: r.groups[i] + 1, digits: 0 }] })),
        note: t(`Em negrito, a de maior força e as que não se distinguem dela nas reamostragens.`, 'In bold, the strongest one and those that cannot be told apart from it in the resamples.'),
      },
      { title: t('Dá para confiar nessa ordem?', 'Can this order be trusted?'), corner: t('Medida', 'Measure'), columns: [t('Casos que se pode tirar', 'Cases that can be removed')], rows: [{ head: t('Força', 'Strength'), cells: [cs(r.cs.strength)] }, { head: t('Influência esperada', 'Expected influence'), cells: [cs(r.cs.influence)] }, { head: t('Ligações', 'Links'), cells: [cs(r.cs.edges)] }], note: t(`Coeficiente CS: a maior parte retirada em que a correlação com a rede original passa de 0,70 em 95% das vezes. Foram testadas retiradas de ${percent(lo, t)} a ${percent(hi, t)}.`, `CS coefficient: the largest share removed for which the correlation with the original network is above 0.70 in 95% of the runs. Removals from ${percent(lo, t)} to ${percent(hi, t)} were tested.`) },
      { title: t('Comunidades', 'Communities'), corner: t('Comunidade', 'Community'), columns: [t('Perguntas', 'Questions'), t('Estabilidade média', 'Average stability')], rows: teams.map((g, k) => ({ head: String(k + 1), cells: [{ v: g.join(', ') }, { v: percent(g.reduce((s, n) => s + r.stable[r.items.indexOf(n)], 0) / g.length, t), status: mark(g.reduce((s, n) => s + r.stable[r.items.indexOf(n)], 0) / g.length >= 0.7) }] })), note: t(`Estabilidade: em quantas reamostragens a pergunta caiu na mesma comunidade. O número mais comum foi ${first?.k ?? '–'}, em ${percent(first?.share ?? 0, t)} delas.`, `Stability: in how many resamples the question fell in the same community. The most common number was ${first?.k ?? '–'}, in ${percent(first?.share ?? 0, t)} of them.`) },
      { title: t('Ligações, da mais forte à mais fraca', 'Links, from strongest to weakest'), corner: t('Ligação', 'Link'), columns: [t('Peso', 'Weight'), ...range95(t), t('Apareceu em', 'Appeared in')], detail: true, rows: drawn.map((e) => ({ head: name(e), cells: [{ v: e.v, strong: e.kept >= 0.95 }, { v: e.low }, { v: e.high }, { v: percent(e.kept, t) }] })), note: `${t('A faixa mostra quanto o peso varia de uma amostra para outra. Não é um teste contra zero: o corte das ligações fracas já fez essa escolha.', 'The range shows how much the weight varies from one sample to another. It is not a test against zero: the cut of the weak links already made that choice.')} ${t(`Método: ${how(r.kind, t)}.${r.lambda === undefined ? '' : ` Penalidade escolhida: ${num(r.lambda, t, 4)}.`} ${r.samples} reamostragens e ${r.samples} retiradas de casos.`, `Method: ${how(r.kind, t)}.${r.lambda === undefined ? '' : ` Chosen penalty: ${num(r.lambda, t, 4)}.`} ${r.samples} resamples and ${r.samples} case removals.`)}` },
      { title: t('Proximidade e intermediação', 'Closeness and betweenness'), corner: t('Pergunta', 'Question'), columns: [t('Proximidade', 'Closeness'), t('Intermediação', 'Betweenness')], detail: true, rows: r.items.map((n, i) => ({ head: n, cells: [{ v: r.closeness[i], digits: 4 }, { v: r.betweenness[i], digits: 0 }] })), note: t('Use com cautela: estas duas costumam ser instáveis e difíceis de interpretar em redes psicológicas (Bringmann e outros, 2019).', 'Use with caution: these two tend to be unstable and hard to interpret in psychological networks (Bringmann et al., 2019).') },
    ],
    scatters: [{ title: t('O que acontece com a ordem quando se tiram casos', 'What happens to the order when cases are removed'), x: t('Casos retirados (%)', 'Cases removed (%)'), y: t('Correlação com a rede original', 'Correlation with the original network'), points: [], distinct: true, lines: ([['strength', t('Força', 'Strength')], ['influence', t('Influência esperada', 'Expected influence')], ['edges', t('Ligações', 'Links')]] as const).map(([key, label]) => ({ name: label, points: r.drops.filter((d) => Number.isFinite(d[key])).map((d): [number, number] => [100 * d.drop, d[key]]) })), xRange: [0, 80], yRange: [Math.min(0, ...r.drops.flatMap((d) => [d.strength, d.influence, d.edges]).filter(Number.isFinite)), 1] }],
    advice: [
      ...(!drawn.length ? [t('Nenhuma ligação ficou de pé: a amostra é pequena para tantas perguntas, ou elas não se relacionam.', 'No link stood: the sample is small for so many questions, or they are not related.')] : [
        t(`A rede tem ${drawn.length} de ${r.edges.length} ligações possíveis. A mais forte é ${name(drawn[0])}.`, `The network has ${drawn.length} of ${r.edges.length} possible links. The strongest is ${name(drawn[0])}.`),
        r.cs.strength < 0.25 ? t('A ordem de centralidade não é estável: não diga qual pergunta é a mais central. É preciso mais gente.', 'The centrality order is not stable: do not say which question is the most central. More people are needed.')
        : !r.tied.length ? t(`${r.items[top]} é a pergunta mais central.${r.cs.strength < 0.5 ? ' A estabilidade é só razoável: relate com cautela.' : ''}`, `${r.items[top]} is the most central question.${r.cs.strength < 0.5 ? ' Stability is only fair: report with caution.' : ''}`)
        : t(`${r.items[top]} tem a maior força, mas não se distingue de ${r.tied.length > 4 ? `outras ${r.tied.length} perguntas` : listed(r.tied.map((i) => r.items[i]), t)}.`, `${r.items[top]} has the greatest strength, but cannot be told apart from ${r.tied.length > 4 ? `${r.tied.length} other questions` : listed(r.tied.map((i) => r.items[i]), t)}.`),
        real.length ? t(`${real.length === 1 ? 'Todas as perguntas ligadas formam uma comunidade só' : `As perguntas formam ${real.length} comunidades`}.${agree ? ' Elas coincidem com os constructos do modelo.' : astray.length ? ` Diferente do modelo: ${listed(astray, t)} ${astray.length === 1 ? 'ficou longe' : 'ficaram longe'} das outras do próprio constructo.` : joined ? ` Diferente do modelo: ${listed(joined, t)} ficaram na mesma comunidade.` : agree === false ? ' Elas não coincidem por inteiro com os constructos do modelo.' : ''}`, `${real.length === 1 ? 'All the linked questions form a single community' : `The questions form ${real.length} communities`}.${agree ? ' They match the constructs of the model.' : astray.length ? ` Unlike the model: ${listed(astray, t)} ended up away from the others of the same construct.` : joined ? ` Unlike the model: ${listed(joined, t)} ended up in the same community.` : agree === false ? ' They do not fully match the constructs of the model.' : ''}`) : '',
        alone.length ? t(`Sem comunidade: ${listed(alone, t)}.`, `Without a community: ${listed(alone, t)}.`) : '',
        unsure.length ? t(`${unsure.length} ${unsure.length === 1 ? 'ligação apareceu' : 'ligações apareceram'} em menos da metade das reamostragens. Não tire conclusões ${unsure.length === 1 ? 'dela' : 'delas'}.`, `${unsure.length} ${unsure.length === 1 ? 'link' : 'links'} appeared in fewer than half of the resamples. Do not draw conclusions from ${unsure.length === 1 ? 'it' : 'them'}.`) : '',
      ].filter(Boolean)),
      ...(r.dense && r.search !== 'strict' ? [t('A rede ficou densa: as ligações mais fracas podem ser falsas. Para cortá-las, escolha “Só as mais seguras”, em Mais opções.', 'The network came out dense: the weakest links may be false. To cut them, choose “Only the safest ones”, in More options.')] : []),
      ...(r.failed ? [t(`${r.failed} reamostragens não tiveram solução e ficaram de fora.`, `${r.failed} resamples had no solution and were left out.`)] : []),
      t('Ligação não é causa, e a falta de uma linha não prova que as perguntas sejam independentes.', 'A link is not a cause, and the lack of a line does not prove that the questions are independent.'),
    ],
  }
}

export function networkScript(r: Net, t: T, all: string): string {
  const gamma = r.search === 'explore' ? 0 : 0.5
  return `# ${t('Rede psicológica; requer', 'Psychological network; requires')} install.packages(c("bootnet", "qgraph"${r.kind === 'ising' ? ', "IsingFit"' : ''}, "igraph"))
d <- na.omit(${all}[${list2r(r.items)}])
if (requireNamespace("bootnet", quietly = TRUE)) {
${r.kind === 'ising'
    ? `  d[] <- lapply(d, function(x) as.integer(factor(x)) - 1L)
  rede <- bootnet::estimateNetwork(d, default = "IsingFit", tuning = ${gamma / 2})`
    : `  rede <- bootnet::estimateNetwork(d, default = "EBICglasso", tuning = ${gamma}, corMethod = ${r.kind === 'polychoric' ? '"cor_auto"' : `"cor", corArgs = list(method = "${r.kind}")`}${r.search === 'strict' ? ', threshold = TRUE' : ''})`}
  print(round(rede$graph, 3))
  print(qgraph::centrality(rede$graph)[c("OutDegree", "OutExpectedInfluence", "Closeness", "Betweenness")])
  if (requireNamespace("igraph", quietly = TRUE)) print(igraph::cluster_walktrap(igraph::graph_from_adjacency_matrix(abs(rede$graph), "undirected", weighted = TRUE, diag = FALSE)))
  # ${t('Precisão e estabilidade: demora alguns minutos; tire o # para rodar', 'Accuracy and stability: takes a few minutes; remove the # to run')}
  # b1 <- bootnet::bootnet(rede, nBoots = ${r.samples}); plot(b1)
  # b2 <- bootnet::bootnet(rede, nBoots = ${r.samples}, type = "case", statistics = c("strength", "expectedInfluence", "edge")); print(bootnet::corStability(b2))
}
`
}

export function networksSection(r: TwoNets, t: T): Section {
  const name = (e: { a: number; b: number }) => `${r.items[e.a]} – ${r.items[e.b]}`
  const top = Math.max(...r.edges.flatMap((e) => [Math.abs(e.first), Math.abs(e.second)]), 1e-9)
  const graph = (k: 0 | 1): GraphPlot => ({ title: `${r.group}: ${r.levels[k]} (${r.sizes[k]} ${t('casos', 'cases')})`, top, nodes: r.items.map((n, i) => ({ name: n, x: r.place[i][0], y: r.place[i][1], group: 0 })), edges: r.edges.map((e) => ({ a: e.a, b: e.b, v: k ? e.second : e.first })).filter((e) => e.v) })
  const differ = r.structure.p < 0.05
  const most = [...r.edges].sort((x, y) => Math.abs(y.first - y.second) - Math.abs(x.first - x.second)).filter((e) => e.first !== e.second)
  const small = Math.min(...r.sizes)
  return {
    id: 'networks', group: 'data', title: t(`Duas redes: ${r.group}`, `Two networks: ${r.group}`),
    lead: `${t(`Compara a rede de “${r.levels[0]}” com a de “${r.levels[1]}”. Embaralha os grupos muitas vezes para saber que diferença o acaso faria.`, `Compares the network of “${r.levels[0]}” with that of “${r.levels[1]}”. Shuffles the groups many times to find out what difference chance would make.`)} ${cases(r.sizes[0] + r.sizes[1], r.excluded, t)}`,
    graphs: [graph(0), graph(1)],
    criteria: [from('vanborkulo2022', t('Teste de comparação de redes: valor-p abaixo de 0,05 indica diferença maior que a do acaso. Olhe primeiro a rede inteira e só depois cada ligação.', 'Network comparison test: a p-value below 0.05 indicates a difference greater than chance. Look at the whole network first and only then at each link.')), base(r.kind, t)],
    tables: [
      { title: t('As redes são diferentes?', 'Are the networks different?'), corner: t('Pergunta', 'Question'), columns: [r.levels[0], r.levels[1], t('Diferença', 'Difference'), pvalue(t)], rows: [{ head: t('Alguma ligação muda? (estrutura)', 'Does any link change? (structure)'), cells: [{ v: null }, { v: null }, { v: r.structure.value }, { v: r.structure.p, p: true, strong: differ }] }, { head: t('Uma rede é mais ligada? (força global)', 'Is one network more connected? (global strength)'), cells: [{ v: r.overall.first }, { v: r.overall.second }, { v: r.overall.value }, { v: r.overall.p, p: true, strong: r.overall.p < 0.05 }] }], note: t(`${r.samples} embaralhamentos.${r.failed ? ` ${r.failed} não tiveram solução.` : ''}`, `${r.samples} shuffles.${r.failed ? ` ${r.failed} had no solution.` : ''}`) },
      { title: t('Ligações que mais mudam', 'Links that change the most'), corner: t('Ligação', 'Link'), columns: [r.levels[0], r.levels[1], t('Diferença', 'Difference'), pvalue(t)], detail: !differ, rows: most.slice(0, 15).map((e) => ({ head: name(e), cells: [{ v: e.first }, { v: e.second }, { v: e.first - e.second }, { v: e.p, p: true, strong: differ && e.p < 0.05 }] })), note: t('Os valores-p não foram ajustados pelo número de ligações. Só valem como pista, e só se a rede inteira for diferente.', 'The p-values were not adjusted for the number of links. They only serve as a clue, and only if the whole network is different.') },
      { title: t('Força de cada pergunta', 'Strength of each question'), corner: t('Pergunta', 'Question'), columns: [r.levels[0], r.levels[1]], detail: true, rows: r.items.map((n, i) => ({ head: n, cells: [{ v: r.strength[0][i] }, { v: r.strength[1][i] }] })) },
    ],
    advice: [
      differ ? t(`A estrutura das redes é diferente. A ligação que mais muda é ${name(most[0])}.`, `The structure of the networks is different. The link that changes the most is ${name(most[0])}.`) : t('Não há evidência de que a estrutura das redes seja diferente. As diferenças que se veem no desenho podem ser acaso.', 'There is no evidence that the structure of the networks is different. The differences seen in the drawing may be chance.'),
      ...(r.overall.p < 0.05 ? [t(`A rede de “${r.levels[r.overall.first > r.overall.second ? 0 : 1]}” é mais ligada no conjunto.`, `The network of “${r.levels[r.overall.first > r.overall.second ? 0 : 1]}” is more connected overall.`)] : []),
      ...(Math.max(...r.sizes) > 2 * small ? [t('Um grupo tem mais do dobro do outro. O maior mostra mais ligações só por ter mais casos: compare com cautela.', 'One group has more than twice the other. The larger one shows more links just for having more cases: compare with caution.')] : []),
      ...(small < 100 ? [t(`O menor grupo tem ${small} casos: só diferenças grandes aparecem.`, `The smallest group has ${small} cases: only large differences appear.`)] : []),
    ],
  }
}
export function networksScript(r: TwoNets, t: T, all: string): string {
  return `# ${t('Comparação de redes; requer', 'Network comparison; requires')} install.packages("NetworkComparisonTest")
d <- na.omit(${all}[${list2r([...r.items, r.group])}])
g <- as.character(d[[${text2r(r.group)}]])
if (requireNamespace("NetworkComparisonTest", quietly = TRUE)) {
  itens <- ${list2r(r.items)}; set.seed(1)
${r.kind === 'ising' ? '  d[itens] <- lapply(d[itens], function(x) as.integer(factor(x)) - 1L)\n' : ''}${r.kind === 'spearman' ? '  d[itens] <- lapply(d[itens], rank)\n' : ''}  m <- NetworkComparisonTest::NCT(d[g == ${text2r(r.levels[0])}, itens], d[g == ${text2r(r.levels[1])}, itens], gamma = ${(r.search === 'explore' ? 0 : 0.5) / (r.kind === 'ising' ? 2 : 1)}, it = 100, binary.data = ${r.kind === 'ising' ? 'TRUE' : 'FALSE'}, progressbar = FALSE)
  print(m$nwinv.real); print(m$nwinv.pval); print(m$glstrinv.sep); print(m$glstrinv.pval) # ${t('aqui, só 100 embaralhamentos', 'here, only 100 shuffles')}
}
`
}
