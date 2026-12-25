import type { T } from '../i18n.ts'
import type { Section } from '../report/types.ts'
import { list2r } from './columns.ts'
import type { Factor, Reliability } from './factor.ts'
import { cases, freedom, from, mark, num, percent, pvalue, range95 } from './text.ts'

export function factorSection(r: Factor, t: T): Section {
  const k = r.factors
  const F = (j: number) => t(`Fator ${j + 1}`, `Factor ${j + 1}`)
  const best = r.loadings.map((x) => x.reduce((a, v, j) => (Math.abs(v) > Math.abs(x[a]) ? j : a), 0))
  const order = r.items.map((_, i) => i).sort((a, b) => best[a] - best[b] || Math.abs(r.loadings[b][best[b]]) - Math.abs(r.loadings[a][best[a]]))
  const weak = r.items.filter((_, i) => Math.abs(r.loadings[i][best[i]]) < 0.4)
  const torn = r.items.filter((_, i) => r.loadings[i].filter((v) => Math.abs(v) >= 0.4).length > 1)
  const poor = r.items.filter((_, i) => r.msa[i] < 0.5)
  const thin = Array.from({ length: k }, (_, j) => j).filter((j) => best.filter((b, i) => b === j && Math.abs(r.loadings[i][j]) >= 0.4).length < 3)
  const total = r.explained.reduce((a, b) => a + b, 0)
  const forced = k !== Math.max(1, r.suggested)
  return {
    id: 'factor', group: 'data', title: t(`Análise fatorial: ${r.items.length} perguntas`, `Factor analysis: ${r.items.length} questions`),
    lead: `${t('Junta as perguntas que são respondidas de forma parecida. Cada grupo de perguntas é um fator.', 'Gathers the questions that are answered in a similar way. Each group of questions is a factor.')} ${cases(r.n, r.excluded, t)}`,
    criteria: [
      from('kaiser1974', t('KMO: diz se as perguntas têm o bastante em comum. Abaixo de 0,50 é inaceitável; a partir de 0,80 é bom.', 'KMO: tells whether the questions have enough in common. Below 0.50 is unacceptable; from 0.80 up it is good.')),
      from('horn1965', t('Número de fatores: ficam os que explicam mais do que dados embaralhados explicariam (análise paralela).', 'Number of factors: those that explain more than shuffled data would are kept (parallel analysis).')),
      ...(k > 1 && r.phi ? [from('fabrigar1999', t('Os fatores podem se relacionar entre si (rotação oblimin), porque nas ciências humanas é raro que conceitos sejam independentes.', 'The factors may relate to each other (oblimin rotation), because in the human sciences concepts are rarely independent.'))] : []),
      { text: t('Carga: a força da ligação da pergunta com o fator. As de 0,40 ou mais estão em negrito, para ajudar a leitura.', 'Loading: the strength of the link between the question and the factor. Those of 0.40 or more are in bold, to help reading.'), source: '' },
    ],
    tables: [
      {
        title: t('Que perguntas andam juntas?', 'Which questions go together?'), corner: t('Pergunta', 'Question'), columns: [...Array.from({ length: k }, (_, j) => F(j)), t('Comunalidade', 'Communality')],
        rows: [...order.map((i) => ({ head: r.items[i], cells: [...r.loadings[i].map((v) => ({ v, digits: 2, strong: Math.abs(v) >= 0.4 })), { v: r.communality[i], digits: 2 }] })), { head: t('Variação explicada', 'Variation explained'), cells: [...r.explained.map((v) => ({ v: percent(v, t, 1) })), { v: percent(total, t, 1) }] }],
        note: t('Comunalidade: a parte da pergunta que os fatores explicam.', 'Communality: the share of the question that the factors explain.'),
      },
      ...(r.phi ? [{ title: t('Os fatores se relacionam?', 'Are the factors related?'), corner: '', columns: Array.from({ length: k - 1 }, (_, j) => F(j)), rows: r.phi.slice(1).map((x, i) => ({ head: F(i + 1), cells: x.slice(0, k - 1).map((v, j) => (j <= i ? { v, digits: 2 } : { v: '' })) })) }] : []),
      {
        title: t('Dá para fazer a análise?', 'Can the analysis be done?'), corner: t('Medida', 'Measure'), columns: [t('Valor', 'Value'), pvalue(t)],
        rows: [{ head: 'KMO', cells: [{ v: r.kmo, digits: 2, status: r.kmo < 0.5 ? 'bad' as const : mark(r.kmo >= 0.6) }, { v: null }] }, { head: t(`Bartlett (qui-quadrado, ${freedom(r.bartlett.df, t)})`, `Bartlett (chi-square, ${freedom(r.bartlett.df, t)})`), cells: [{ v: r.bartlett.stat, digits: 1 }, { v: r.bartlett.p, p: true, status: mark(r.bartlett.p < 0.05) }] }, { head: t('Resíduo médio das correlações (RMSR)', 'Mean residual of the correlations (RMSR)'), cells: [{ v: r.rmsr }, { v: null }] }],
        note: t('No teste de Bartlett, valor-p abaixo de 0,05 é o desejado: as perguntas têm relação entre si.', 'In the Bartlett test, a p-value below 0.05 is what you want: the questions are related to each other.'),
      },
      { title: t('Quantos fatores?', 'How many factors?'), corner: t('Fator', 'Factor'), columns: [t('Autovalor', 'Eigenvalue'), t('Dados embaralhados (95%)', 'Shuffled data (95%)')], detail: true, rows: r.eigen.map((v, j) => ({ head: String(j + 1), cells: [{ v, digits: 2, strong: j < r.suggested }, { v: r.random[j], digits: 2 }] })) },
      { title: t('KMO de cada pergunta', 'KMO of each question'), corner: t('Pergunta', 'Question'), columns: ['KMO'], detail: true, rows: r.items.map((n, i) => ({ head: n, cells: [{ v: r.msa[i], digits: 2, status: mark(r.msa[i] >= 0.5) }] })) },
    ],
    scatters: [{ title: t('Autovalores: dados e acaso', 'Eigenvalues: data and chance'), x: t('Fator', 'Factor'), whole: true, y: t('Autovalor', 'Eigenvalue'), points: [], lines: [{ name: t('Seus dados', 'Your data'), points: r.eigen.map((v, i): [number, number] => [i + 1, v]) }, { name: t('Dados embaralhados', 'Shuffled data'), points: r.random.map((v, i): [number, number] => [i + 1, v]) }], xRange: [1, r.items.length], yRange: [0, Math.max(...r.eigen) * 1.08] }],
    advice: [
      ...(r.kmo < 0.5 ? [t('As perguntas têm pouco em comum: a análise fatorial não serve para estes dados.', 'The questions have little in common: factor analysis does not suit these data.')] : []),
      ...(r.suggested === 0 ? [t('Nenhum fator explica mais do que o acaso. Mostramos um só para leitura.', 'No factor explains more than chance. One is shown only for reading.')] : forced ? [t(`A análise paralela sugere ${r.suggested} ${r.suggested === 1 ? 'fator' : 'fatores'}; aqui foram usados ${k}${k < r.suggested ? '' : ', a seu pedido'}.`, `Parallel analysis suggests ${r.suggested} ${r.suggested === 1 ? 'factor' : 'factors'}; ${k} were used here${k < r.suggested ? '' : ', at your request'}.`)] : [t(`${k === 1 ? 'Um fator resume' : `${k} fatores resumem`} as perguntas e ${k === 1 ? 'explica' : 'explicam'} ${percent(total, t)} da variação.`, `${k === 1 ? 'One factor sums' : `${k} factors sum`} up the questions and ${k === 1 ? 'explains' : 'explain'} ${percent(total, t)} of the variation.`)]),
      t('Dê nome a cada fator lendo as perguntas em negrito. O número não diz o que elas têm em comum; você diz.', 'Name each factor by reading the questions in bold. The number does not say what they have in common; you do.'),
      ...(weak.length ? [t(`Não se ligam bem a nenhum fator: ${weak.join(', ')}. Reveja o texto delas.`, `They do not link well to any factor: ${weak.join(', ')}. Review their wording.`)] : []),
      ...(torn.length ? [t(`Pertencem a mais de um fator: ${torn.join(', ')}.`, `They belong to more than one factor: ${torn.join(', ')}.`)] : []),
      ...(poor.length ? [t(`KMO abaixo de 0,50: ${poor.join(', ')}. Tire uma por vez e refaça.`, `KMO below 0.50: ${poor.join(', ')}. Remove one at a time and redo it.`)] : []),
      ...(k > 1 && thin.length ? [t(`${thin.map(F).join(', ')}: menos de três perguntas fortes. Um fator assim costuma não se repetir em outra amostra.`, `${thin.map(F).join(', ')}: fewer than three strong questions. A factor like this usually does not repeat in another sample.`)] : []),
      t('Para confirmar os fatores, use outra amostra: a exploração e a confirmação nos mesmos dados sempre combinam.', 'To confirm the factors, use another sample: exploration and confirmation on the same data always match.'),
    ],
  }
}
export function factorScript(r: Factor, t: T, all: string): string {
  return `# ${t('Análise fatorial exploratória; requer', 'Exploratory factor analysis; requires')} install.packages(c("psych", "GPArotation"))
d <- na.omit(${all}[${list2r(r.items)}])
if (requireNamespace("psych", quietly = TRUE) && requireNamespace("GPArotation", quietly = TRUE)) {
  print(psych::KMO(d)); print(psych::cortest.bartlett(cor(d), nrow(d)))
  set.seed(123); print(psych::fa.parallel(d, fa = "pc", sim = FALSE, quant = 0.95, plot = FALSE)$ncomp)
  print(psych::fa(d, ${r.factors}, rotate = "${r.factors > 1 ? r.rotation : 'none'}", fm = "minres"))
}
`
}

export function reliabilitySection(r: Reliability, t: T): Section {
  const main = r.omega ?? r.alpha
  const back = r.each.filter((e) => e.rest < 0)
  const better = r.each.filter((e) => e.dropped !== undefined && e.dropped > r.alpha + 0.01 && e.rest >= 0)
  const name = r.omega === undefined ? t('Alfa de Cronbach', "Cronbach's alpha") : t('Ômega de McDonald', "McDonald's omega")
  return {
    id: 'reliability-data', group: 'data', title: t(`Confiabilidade: ${r.items.length} perguntas`, `Reliability: ${r.items.length} questions`),
    lead: `${t('Vê se estas perguntas medem a mesma coisa com pouca oscilação, para poder somá-las em um número só.', 'Sees whether these questions measure the same thing with little noise, so that they can be added into a single number.')} ${cases(r.n, r.excluded, t)}`,
    criteria: [
      from('hair2019', t('De 0,70 a 0,95: boa confiabilidade. Acima de 0,95, as perguntas podem ser repetidas; de 0,60 a 0,70, só em pesquisa exploratória.', 'From 0.70 to 0.95: good reliability. Above 0.95, the questions may be repeated; from 0.60 to 0.70, only in exploratory research.')),
      from('mcneish2018', t('Prefira o ômega: o alfa supõe que todas as perguntas têm a mesma força, o que é raro.', 'Prefer omega: alpha assumes that all questions have the same strength, which is rare.')),
    ],
    tables: [
      { title: t('A escala é confiável?', 'Is the scale reliable?'), corner: t('Medida', 'Measure'), columns: [t('Valor', 'Value'), ...range95(t)], rows: [...(r.omega === undefined ? [] : [{ head: t('Ômega de McDonald', "McDonald's omega"), cells: [{ v: r.omega, strong: true, status: mark(r.omega >= 0.7 && r.omega <= 0.95) }, { v: null }, { v: null }] }]), { head: t('Alfa de Cronbach', "Cronbach's alpha"), cells: [{ v: r.alpha, status: mark(r.alpha >= 0.7 && r.alpha <= 0.95) }, { v: r.low }, { v: r.high }] }, { head: t('Alfa padronizado', 'Standardized alpha'), cells: [{ v: r.standardized }, { v: null }, { v: null }] }] },
      { title: t('Cada pergunta', 'Each question'), corner: t('Pergunta', 'Question'), columns: [t('Média', 'Mean'), t('Desvio-padrão', 'Standard deviation'), t('Relação com as outras', 'Relationship with the others'), ...(r.omega === undefined ? [] : [t('Carga', 'Loading')]), ...(r.items.length > 2 ? [t('Alfa sem ela', 'Alpha without it')] : [])], rows: r.each.map((e) => ({ head: e.name, cells: [{ v: e.mean, digits: 2 }, { v: e.sd, digits: 2 }, { v: e.rest, digits: 2, status: mark(e.rest >= 0.3) }, ...(r.omega === undefined ? [] : [{ v: e.loading ?? null, digits: 2 }]), ...(r.items.length > 2 ? [{ v: e.dropped ?? null }] : [])] })), note: t('Relação com as outras: correlação da pergunta com a soma das demais. Abaixo de 0,30, ela destoa.', 'Relationship with the others: correlation of the question with the sum of the rest. Below 0.30, it stands apart.') },
    ],
    advice: [
      ...(back.length ? [t(`Vai no sentido contrário das outras: ${back.map((e) => e.name).join(', ')}. Se foi escrita ao contrário, inverta a escala em Preparar os dados e refaça.`, `Goes in the opposite direction of the others: ${back.map((e) => e.name).join(', ')}. If it was worded in reverse, reverse the scale in Prepare the data and redo it.`)]
        : [main >= 0.7 ? t(`${name} de ${num(main, t)}: as perguntas podem ser somadas ou usadas juntas.`, `${name} of ${num(main, t)}: the questions can be added or used together.`) : t(`${name} de ${num(main, t)}: a escala oscila muito. Reveja as perguntas mais fracas antes de somá-las.`, `${name} of ${num(main, t)}: the scale is too noisy. Review the weakest questions before adding them.`)]),
      ...(main > 0.95 ? [t('Valor muito alto: veja se há perguntas quase iguais.', 'Very high value: see whether there are almost identical questions.')] : []),
      ...(better.length && !back.length ? [t(`O alfa sobe um pouco sem ${better.map((e) => e.name).join(' ou sem ')}. Só tire se o texto da pergunta também justificar.`, `Alpha rises a little without ${better.map((e) => e.name).join(' or without ')}. Remove only if the wording of the question also justifies it.`)] : []),
      t('Confiabilidade alta não prova que as perguntas medem um conceito só. Para isso, use a Análise fatorial.', 'High reliability does not prove that the questions measure a single concept. For that, use Factor analysis.'),
    ],
  }
}
export function reliabilityScript(r: Reliability, t: T, all: string): string {
  return `# ${t('Confiabilidade; requer', 'Reliability; requires')} install.packages(c("psych", "lavaan"))
d <- na.omit(${all}[${list2r(r.items)}])
if (requireNamespace("psych", quietly = TRUE)) print(psych::alpha(d, check.keys = FALSE))
${r.omega === undefined ? '' : `if (requireNamespace("lavaan", quietly = TRUE)) {
  x <- setNames(d, paste0("i", seq_along(d)))
  e <- lavaan::lavInspect(lavaan::cfa(paste("f =~", paste(names(x), collapse = " + ")), x, std.lv = TRUE), "est")
  print(c(omega = sum(e$lambda)^2 / (sum(e$lambda)^2 + sum(diag(e$theta)))))
}
`}`
}
