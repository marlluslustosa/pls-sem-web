import type { T } from '../i18n.ts'
import type { Section } from '../report/types.ts'
import { list2r, text2r, tick } from './columns.ts'
import { span } from './compare.report.ts'
import type { Canonical, Discriminant } from './discriminant.ts'
import { cases, from, mark, num, percent, pvalue } from './text.ts'

export function discriminantSection(r: Discriminant, t: T): Section {
  const F = (i: number) => t(`Função ${i + 1}`, `Function ${i + 1}`)
  const real = r.functions.filter((f) => f.p < 0.05)
  const first = r.functions[0]
  const strong = r.variables.map((name, i) => ({ name, v: Math.abs(first.structure[i]) })).sort((a, b) => b.v - a.v).slice(0, 3)
  const p = r.plot
  return {
    id: 'discriminant-data', group: 'data', title: t(`O que separa os grupos: ${r.group}`, `What separates the groups: ${r.group}`),
    lead: `${t(`Procura a combinação das variáveis que melhor separa os grupos de ${r.group}, e vê se ela acerta o grupo de cada caso.`, `Looks for the combination of variables that best separates the groups of ${r.group}, and sees whether it gets the group of each case right.`)} ${cases(r.n, r.excluded, t)}`,
    criteria: [
      from('fisher1936', t('Função discriminante linear: a soma ponderada das variáveis que mais afasta os grupos.', 'Linear discriminant function: the weighted sum of the variables that moves the groups farthest apart.')),
      { text: t('Lambda de Wilks: perto de 0, os grupos ficam bem separados; perto de 1, misturados.', "Wilks' lambda: close to 0, the groups are well separated; close to 1, mixed."), source: '' },
      { text: t('O acerto é medido em cada caso sem que ele participe do cálculo, para não parecer melhor do que é.', 'The hits are measured in each case without it taking part in the calculation, so as not to look better than it is.'), source: '' },
    ],
    tables: [
      { title: t('Acerta o grupo?', 'Does it get the group right?'), corner: t('Grupo verdadeiro', 'True group'), columns: [...r.levels.map((l) => t(`Previu ${l}`, `Predicted ${l}`)), t('Acerto', 'Hits')], rows: r.hits.map((h, i) => ({ head: r.levels[i], cells: [...h.map((v, j) => ({ v, digits: 0, strong: i === j })), { v: percent(h[i] / r.sizes[i], t, 1) }] })), note: t(`No total, acerta ${percent(r.correct, t, 1)}. Apostar sempre no maior grupo acertaria ${percent(r.chance, t, 1)}.`, `Overall, it gets ${percent(r.correct, t, 1)} right. Always betting on the largest group would get ${percent(r.chance, t, 1)} right.`) },
      { title: t('O que mais separa?', 'What separates the most?'), corner: t('Variável', 'Variable'), columns: r.functions.map((_, i) => F(i)), rows: r.variables.map((name, i) => ({ head: name, cells: r.functions.map((f) => ({ v: f.structure[i], digits: 2, strong: Math.abs(f.structure[i]) >= 0.3 })) })), note: t('Correlação de cada variável com a função. Em negrito, 0,30 ou mais.', 'Correlation of each variable with the function. In bold, 0.30 or more.') },
      { title: t('Quantas funções importam?', 'How many functions matter?'), corner: t('Função', 'Function'), columns: [t('Parte da separação', 'Share of the separation'), t('Correlação canônica', 'Canonical correlation'), t('Lambda de Wilks', "Wilks' lambda"), t('Qui-quadrado', 'Chi-square'), t('Graus de liberdade', 'Degrees of freedom'), pvalue(t)], rows: r.functions.map((f, i) => ({ head: F(i), cells: [{ v: percent(f.share, t, 1) }, { v: f.correlation, digits: 2 }, { v: f.wilks }, { v: f.stat, digits: 1 }, { v: f.df, digits: 0 }, { v: f.p, p: true, strong: f.p < 0.05 }] })) },
      { title: t('Pesos padronizados', 'Standardized weights'), corner: t('Variável', 'Variable'), columns: r.functions.map((_, i) => F(i)), detail: true, rows: r.variables.map((name, i) => ({ head: name, cells: r.functions.map((f) => ({ v: f.coefficients[i] })) })) },
      { title: t('Centro de cada grupo', 'Centre of each group'), corner: r.group, columns: r.functions.map((_, i) => F(i)), detail: true, rows: r.levels.map((l, j) => ({ head: l, cells: r.functions.map((f) => ({ v: f.centroids[j] })) })) },
    ],
    ...(p && r.levels.length <= 6 ? { scatters: [{ title: t('Os casos nas duas primeiras funções, com o contorno de cada grupo', 'The cases on the first two functions, with the outline of each group'), x: F(0), y: F(1), points: p.map((q) => ({ x: q.x, y: q.y })), distinct: true, lines: r.levels.map((l, j) => ({ name: l, points: outline(p.filter((q) => q.group === j)) })), xRange: span(p.map((q) => q.x)), yRange: span(p.map((q) => q.y)) }] } : {}),
    advice: [
      !real.length ? t('As variáveis não separam os grupos melhor do que o acaso.', 'The variables do not separate the groups better than chance.') : t(`As variáveis separam os grupos. As que mais pesam: ${strong.map((x) => x.name).join(', ')}.`, `The variables separate the groups. Those that weigh most: ${strong.map((x) => x.name).join(', ')}.`),
      r.correct > r.chance + 0.05 ? t(`O acerto (${percent(r.correct, t)}) passa do que se teria apostando no maior grupo (${percent(r.chance, t)}).`, `The hit rate (${percent(r.correct, t)}) is above what you would get by betting on the largest group (${percent(r.chance, t)}).`) : t(`O acerto (${percent(r.correct, t)}) quase não passa do que se teria apostando no maior grupo (${percent(r.chance, t)}). Não use para classificar casos novos.`, `The hit rate (${percent(r.correct, t)}) is barely above what you would get by betting on the largest group (${percent(r.chance, t)}). Do not use it to classify new cases.`),
      ...(Math.min(...r.sizes) <= r.variables.length ? [t('O menor grupo tem menos casos do que variáveis. Use menos variáveis.', 'The smallest group has fewer cases than variables. Use fewer variables.')] : []),
    ],
  }
}
/** Contorno convexo dos pontos de um grupo. */
function outline(points: { x: number; y: number }[]): [number, number][] {
  const p = points.map((q): [number, number] => [q.x, q.y]).sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (p.length < 3) return p
  const half = (list: [number, number][]) => {
    const h: [number, number][] = []
    for (const q of list) { while (h.length > 1 && (h.at(-1)![0] - h.at(-2)![0]) * (q[1] - h.at(-2)![1]) - (h.at(-1)![1] - h.at(-2)![1]) * (q[0] - h.at(-2)![0]) <= 0) h.pop(); h.push(q) }
    return h
  }
  return [...half(p), ...half([...p].reverse()).slice(1)]
}
export function discriminantScript(r: Discriminant, t: T, all: string): string {
  return `# ${t('Análise discriminante', 'Discriminant analysis')} (MASS)
d <- na.omit(${all}[${list2r([r.group, ...r.variables])}])
f <- factor(${tick(r.group)}) ~ ${r.variables.map(tick).join(' + ')}
print(MASS::lda(f, d))
v <- MASS::lda(f, d, CV = TRUE); print(table(d[[${text2r(r.group)}]], v$class)); print(mean(v$class == d[[${text2r(r.group)}]]))
${r.variables.length > 1 ? `print(summary(manova(as.matrix(d[${list2r(r.variables)}]) ~ factor(d[[${text2r(r.group)}]])), test = "Wilks"))\n` : ''}`
}

export function canonicalSection(r: Canonical, t: T): Section {
  const real = r.pairs.filter((p) => p.p < 0.05)
  const P = (i: number) => t(`Par ${i + 1}`, `Pair ${i + 1}`)
  const loads = (names: string[], key: 'first' | 'second', title: string) => ({ title, corner: t('Variável', 'Variable'), columns: r.pairs.map((_, i) => P(i)), rows: names.map((n, j) => ({ head: n, cells: r.pairs.map((p) => ({ v: p[key][j], digits: 2, strong: Math.abs(p[key][j]) >= 0.3 })) })), note: t('Correlação de cada variável com o resumo do seu conjunto. Em negrito, 0,30 ou mais.', 'Correlation of each variable with the summary of its set. In bold, 0.30 or more.') })
  const top = (names: string[], v: number[]) => names.map((n, i) => ({ n, v: Math.abs(v[i]) })).filter((x) => x.v >= 0.3).sort((a, b) => b.v - a.v).slice(0, 3).map((x) => x.n).join(', ')
  return {
    id: 'canonical', group: 'data', title: t(`Dois conjuntos: ${r.first.length} e ${r.second.length} variáveis`, `Two sets: ${r.first.length} and ${r.second.length} variables`),
    lead: `${t('Resume cada conjunto em um número e procura o par de resumos que mais anda junto. Depois procura outro par no que sobrou.', 'Sums up each set in one number and looks for the pair of summaries that move together the most. Then it looks for another pair in what is left.')} ${cases(r.n, r.excluded, t)}`,
    criteria: [from('hotelling1936', t('Correlação canônica: vai de 0 a 1. Leia só os pares com valor-p abaixo de 0,05.', 'Canonical correlation: goes from 0 to 1. Read only the pairs with a p-value below 0.05.'))],
    tables: [
      { title: t('Quantos pares importam?', 'How many pairs matter?'), corner: t('Par', 'Pair'), columns: [t('Correlação canônica', 'Canonical correlation'), t('Lambda de Wilks', "Wilks' lambda"), 'F', t('Graus de liberdade', 'Degrees of freedom'), pvalue(t)], rows: r.pairs.map((p, i) => ({ head: P(i), cells: [{ v: p.r, strong: p.p < 0.05 }, { v: p.wilks }, { v: p.f, digits: 2 }, { v: `${p.df1}; ${num(p.df2, t, 1)}` }, { v: p.p, p: true, status: mark(p.p < 0.05), tag: p.p < 0.05 ? t('importa', 'matters') : t('não importa', 'does not matter') }] })) },
      loads(r.first, 'first', t('Primeiro conjunto', 'First set')), loads(r.second, 'second', t('Segundo conjunto', 'Second set')),
      { title: t('Quanto um conjunto explica do outro?', 'How much does one set explain of the other?'), corner: t('Conjunto', 'Set'), columns: [t('Variação explicada pelo outro', 'Variation explained by the other')], rows: [{ head: t('Primeiro', 'First'), cells: [{ v: percent(r.redundancy.first, t, 1) }] }, { head: t('Segundo', 'Second'), cells: [{ v: percent(r.redundancy.second, t, 1) }] }], note: t('Índice de redundância. Costuma ser bem menor que a correlação canônica, e é a leitura mais prudente.', 'Redundancy index. It is usually much smaller than the canonical correlation, and is the more prudent reading.') },
    ],
    advice: [
      real.length ? t(`Os dois conjuntos estão ligados por ${real.length === 1 ? 'um par' : `${real.length} pares`}. No primeiro, ${top(r.first, r.pairs[0].first) || 'nenhuma variável'} de um lado e ${top(r.second, r.pairs[0].second) || 'nenhuma variável'} do outro.`, `The two sets are linked by ${real.length === 1 ? 'one pair' : `${real.length} pairs`}. In the first, ${top(r.first, r.pairs[0].first) || 'no variable'} on one side and ${top(r.second, r.pairs[0].second) || 'no variable'} on the other.`) : t('Não há evidência de ligação entre os dois conjuntos.', 'There is no evidence of a link between the two sets.'),
      t('Se um conjunto é a causa do outro, desenhe o modelo: o PLS-SEM responde a isso de forma mais direta.', 'If one set causes the other, draw the model: PLS-SEM answers that more directly.'),
    ],
  }
}
export function canonicalScript(r: Canonical, t: T, all: string): string {
  return `# ${t('Correlação canônica', 'Canonical correlation')}
d <- na.omit(${all}[${list2r([...r.first, ...r.second])}])
x <- as.matrix(d[${list2r(r.first)}]); y <- as.matrix(d[${list2r(r.second)}])
m <- cancor(x, y); print(m$cor)
k <- seq_along(m$cor)
print(round(cor(x, x %*% m$xcoef[, k]), 3)); print(round(cor(y, y %*% m$ycoef[, k]), 3))
`
}
