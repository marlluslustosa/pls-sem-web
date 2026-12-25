import type { T } from '../i18n.ts'
import type { Cell, Section } from '../report/types.ts'
import { list2r, text2r, tick } from './columns.ts'
import type { Coefficient, Dyads, Surface } from './pairs.ts'
import { cases, from, num, percent, pvalue, range95 } from './text.ts'

const cellsOf = (e: Coefficient): Cell[] => [{ v: e.b, strong: e.p < 0.05 }, { v: e.se }, { v: e.p, p: true }, { v: e.low }, { v: e.high }]
const heads = (t: T, name = t('Efeito', 'Effect')) => [name, t('Erro-padrão', 'Standard error'), pvalue(t), ...range95(t)]

export function surfaceSection(r: Surface, t: T): Section {
  const { x, y, outcome: z } = r
  const [a1, a2, a3, a4, a5] = r.shape
  const reach = 2 * r.spread
  const steps = Array.from({ length: 41 }, (_, i) => -reach + (2 * reach * i) / 40)
  const agree = steps.map((v): [number, number] => [v, r.intercept + a1.b * v + a2.b * v * v])
  // Na linha da diferença, x sobe o mesmo tanto que y desce.
  const differ = steps.map((v): [number, number] => [v, r.intercept + a3.b * v + a4.b * v * v])
  const all = [...agree, ...differ].map((p) => p[1])
  const [low, high] = [Math.min(...all), Math.max(...all)]
  const pad = (high - low || 1) * 0.1
  const few = Math.min(r.sides[0], r.sides[2]) < 0.1 * r.n
  const said = {
    match: t(`${z} é maior quando ${x} e ${y} combinam e cai conforme se afastam. É o efeito do acordo.`, `${z} is higher when ${x} and ${y} match and falls as they move apart. This is the agreement effect.`),
    mismatch: t(`${z} é menor quando ${x} e ${y} combinam e sobe conforme se afastam.`, `${z} is lower when ${x} and ${y} match and rises as they move apart.`),
    shifted: t(`${z} cai quando ${x} e ${y} ficam muito distantes, mas o ponto alto não está na igualdade. Não é efeito do acordo puro: veja no gráfico para que lado ele pende.`, `${z} falls when ${x} and ${y} are far apart, but the high point is not at equality. It is not a pure agreement effect: see in the chart to which side it leans.`),
    curve: t('Há curva na relação, mas ela não mostra efeito do acordo. Descreva-a pelo gráfico.', 'There is a curve in the relation, but it does not show an agreement effect. Describe it from the chart.'),
    line: t(`A curva não acrescenta nada: ${x} e ${y} contam cada um por si, em linha reta. Não há evidência de efeito do acordo.`, `The curve adds nothing: ${x} and ${y} each count on their own, in a straight line. There is no evidence of an agreement effect.`),
    none: t(`Nem ${x}, nem ${y}, nem a combinação deles explica ${z} de forma clara.`, `Neither ${x}, nor ${y}, nor their combination clearly explains ${z}.`),
  }[r.verdict]
  return {
    id: 'surface', group: 'data', title: t(`Acordo e diferença: ${z}`, `Agreement and difference: ${z}`),
    lead: `${t(`Vê se ${z} depende de ${x} e ${y} combinarem, e não só do tamanho de cada um.`, `Sees whether ${z} depends on ${x} and ${y} matching, not only on the size of each.`)} ${cases(r.n, r.excluded, t)}`,
    criteria: [
      from('edwards1993', t('Em vez de subtrair uma medida da outra, a regressão usa as duas, os quadrados e o produto. A subtração esconde quem puxa o resultado.', 'Instead of subtracting one measure from the other, the regression uses both, the squares and the product. Subtraction hides which one drives the outcome.')),
      from('shanock2010', t('Linha da igualdade: o que acontece quando as duas sobem juntas (a1 e a2). Linha da diferença: o que acontece quando se afastam (a3 e a4).', 'Line of equality: what happens when both rise together (a1 and a2). Line of difference: what happens when they move apart (a3 and a4).')),
      from('schonbrodt2018', t('Efeito do acordo: a4 negativo, com a3 e a5 sem evidência de serem diferentes de zero.', 'Agreement effect: a4 negative, with a3 and a5 showing no evidence of being different from zero.')),
    ],
    tables: [
      {
        title: t('O formato da relação', 'The shape of the relation'), corner: t('Parte', 'Part'), columns: heads(t, t('Valor', 'Value')),
        rows: [
          { head: t('a1: as duas sobem juntas', 'a1: both rise together'), cells: cellsOf(a1) },
          { head: t('a2: curva ao subirem juntas', 'a2: curve as they rise together'), cells: cellsOf(a2) },
          { head: t(`a3: ${x} acima de ${y}`, `a3: ${x} above ${y}`), cells: cellsOf(a3) },
          { head: t('a4: curva ao se afastarem', 'a4: curve as they move apart'), cells: cellsOf(a4) },
          { head: t('a5: o topo sai da igualdade', 'a5: the top leaves equality'), cells: cellsOf(a5) },
        ],
      },
      {
        title: t('A curva ajuda a explicar?', 'Does the curve help to explain?'), corner: t('Modelo', 'Model'), columns: ['R²', 'F', pvalue(t)],
        rows: [{ head: t('Só linha reta', 'Straight line only'), cells: [{ v: r.linear }, { v: null }, { v: null }] }, { head: t('Com a curva', 'With the curve'), cells: [{ v: r.full }, { v: r.gain.stat, digits: 2 }, { v: r.gain.p, p: true, strong: r.gain.p < 0.05 }] }],
      },
      {
        title: t('Quem está em cada lado?', 'Who is on each side?'), corner: t('Situação', 'Situation'), detail: !few, columns: [t('Pessoas', 'People')],
        rows: [[t(`${x} maior`, `${x} higher`), r.sides[0]], [t('Parecidas', 'Alike'), r.sides[1]], [t(`${y} maior`, `${y} higher`), r.sides[2]]].map(([head, v]) => ({ head: String(head), cells: [{ v, digits: 0 }] })),
        note: t('Parecidas: até meio desvio-padrão de distância.', 'Alike: up to half a standard deviation apart.'),
      },
      {
        title: t('Coeficientes da regressão', 'Regression coefficients'), corner: t('Termo', 'Term'), detail: true, columns: heads(t),
        rows: [x, y, `${x}²`, `${x} × ${y}`, `${y}²`].map((head, i) => ({ head, cells: cellsOf(r.terms[i]) })),
        note: t(`${x} e ${y} centrados no mesmo ponto: ${num(r.centre, t)}.${r.covariates.length ? ` Descontando ${r.covariates.join(', ')}.` : ''}`, `${x} and ${y} centred at the same point: ${num(r.centre, t)}.${r.covariates.length ? ` Discounting ${r.covariates.join(', ')}.` : ''}`),
      },
    ],
    scatters: [{
      title: t(`${z} quando as duas combinam e quando se afastam`, `${z} when the two match and when they move apart`), distinct: true, x: t(`Distância do centro (${num(r.centre, t)})`, `Distance from the centre (${num(r.centre, t)})`), y: z, points: [],
      lines: [{ name: t('As duas iguais', 'Both equal'), points: agree }, { name: t(`Afastadas (à direita, ${x} maior)`, `Apart (to the right, ${x} higher)`), points: differ }],
      xRange: [-reach, reach], yRange: [low - pad, high + pad],
    }],
    advice: [
      said,
      few ? t('Pouca gente está em um dos lados. A parte do gráfico em que as medidas se afastam se apoia em poucos casos.', 'Few people are on one of the sides. The part of the chart where the measures move apart rests on few cases.') : '',
      t('Só vale se as duas medidas usam a mesma escala e falam da mesma coisa.', 'It only holds if both measures use the same scale and are about the same thing.'),
    ].filter(Boolean),
  }
}
export function surfaceScript(r: Surface, t: T, all: string): string {
  const cols = [r.outcome, r.x, r.y, ...r.covariates]
  return `# ${t('Acordo e diferença: regressão polinomial', 'Agreement and difference: polynomial regression')}
d <- na.omit(${all}[${list2r(cols)}]); m <- mean(c(d[[2]], d[[3]]))
.x <- d[[2]] - m; .y <- d[[3]] - m
p <- lm(${tick(r.outcome)} ~ .x + .y + I(.x^2) + I(.x * .y) + I(.y^2)${r.covariates.map((c) => ` + ${tick(c)}`).join('')}, d)
a <- rbind(a1 = c(1, 1, 0, 0, 0), a2 = c(0, 0, 1, 1, 1), a3 = c(1, -1, 0, 0, 0), a4 = c(0, 0, 1, -1, 1), a5 = c(0, 0, 1, 0, -1))
b <- a %*% coef(p)[2:6]; e <- sqrt(diag(a %*% vcov(p)[2:6, 2:6] %*% t(a)))
print(cbind(b, e, p = 2 * pt(-abs(b / e), p$df.residual)))
print(anova(update(p, . ~ . - I(.x^2) - I(.x * .y) - I(.y^2)), p))
`
}

export function dyadsSection(r: Dyads, t: T): Section {
  const actor = r.effects.filter((e) => e.kind === 'actor')
  const partner = r.effects.filter((e) => e.kind === 'partner')
  const where = (e: Dyads['effects'][number]) => r.outcomes[e.person]
  const spot = (l: Dyads['effects']) => (r.same ? t('no resultado', 'on the outcome') : `${t('em', 'on')} ${l.map(where).join(t(' e ', ' and '))}`)
  const other = partner.filter((e) => e.p < 0.05)
  const own = actor.filter((e) => e.p < 0.05)
  const differ = r.equality.p < 0.05
  const name = (e: Dyads['effects'][number]) => r.same ? (e.kind === 'actor' ? t('A própria pessoa', 'The person themself') : t('A outra pessoa da dupla', 'The other person in the pair'))
    : `${r.predictors[e.kind === 'actor' ? e.person : 1 - e.person]} → ${r.outcomes[e.person]}`
  return {
    id: 'dyads', group: 'data', title: t(`Duplas: ${r.outcomes[0]} e ${r.outcomes[1]}`, `Pairs: ${r.outcomes[0]} and ${r.outcomes[1]}`),
    lead: `${t('Separa o que vem da própria pessoa do que vem da outra pessoa da dupla.', 'Separates what comes from the person from what comes from the other person in the pair.')} ${t(`${r.n} duplas${r.excluded ? `; ${r.excluded} com resposta em branco ${r.excluded === 1 ? 'ficou' : 'ficaram'} de fora` : ''}.`, `${r.n} pairs${r.excluded ? `; ${r.excluded} with blank answers ${r.excluded === 1 ? 'was' : 'were'} left out` : ''}.`)}`,
    criteria: [from('cook2005', t('Efeito do ator: a característica da pessoa sobre o próprio resultado. Efeito do parceiro: a mesma característica sobre o resultado da outra pessoa.', "Actor effect: the person's characteristic on their own outcome. Partner effect: the same characteristic on the other person's outcome."))],
    tables: [
      {
        title: t('O que vem de cada um?', 'What comes from each one?'), corner: t('Caminho', 'Path'), columns: [t('Tipo', 'Kind'), ...heads(t), t('Padronizado', 'Standardized')],
        rows: [...actor, ...partner].map((e) => ({ head: name(e), cells: [{ v: e.kind === 'actor' ? t('Ator', 'Actor') : t('Parceiro', 'Partner') }, ...cellsOf(e), { v: e.standard }] })),
        note: t('Erros-padrão robustos.', 'Robust standard errors.'),
      },
      {
        title: r.same ? t('As duas pessoas são mesmo trocáveis?', 'Are the two people really interchangeable?') : t('Os efeitos são iguais nos dois papéis?', 'Are the effects the same in both roles?'), corner: t('Teste', 'Test'), columns: [t('Qui-quadrado', 'Chi-square'), t('Graus de liberdade', 'Degrees of freedom'), pvalue(t)],
        rows: [{ head: r.same ? t('Médias, variações e efeitos iguais', 'Equal means, spreads and effects') : t('Ator igual a ator, parceiro igual a parceiro', 'Actor equal to actor, partner equal to partner'), cells: [{ v: r.equality.chi2, digits: 2 }, { v: r.equality.df, digits: 0 }, { v: r.equality.p, p: true, strong: differ }] }],
      },
      {
        title: t('O que a dupla tem em comum', 'What the pair has in common'), corner: t('Medida', 'Measure'), detail: true, columns: [t('Valor', 'Value')],
        rows: [
          { head: t(`Correlação entre ${r.predictors[0]} e ${r.predictors[1]}`, `Correlation between ${r.predictors[0]} and ${r.predictors[1]}`), cells: [{ v: r.alike }] },
          { head: t('Correlação que sobra entre os resultados', 'Correlation left between the outcomes'), cells: [{ v: r.left }] },
          { head: t(`Explicado em ${r.outcomes[0]}`, `Explained in ${r.outcomes[0]}`), cells: [{ v: percent(r.r2[0], t) }] },
          ...(r.same ? [] : [{ head: t(`Explicado em ${r.outcomes[1]}`, `Explained in ${r.outcomes[1]}`), cells: [{ v: percent(r.r2[1], t) }] }]),
        ],
      },
    ],
    advice: [
      other.length ? t(`A outra pessoa pesa ${spot(other)}. Analisar cada um sozinho esconderia isso.`, `The other person weighs ${spot(other)}. Analysing each one alone would hide this.`) : t('Não há evidência de que a característica de uma pessoa pese no resultado da outra.', "There is no evidence that one person's characteristic weighs on the other's outcome."),
      own.length ? t(`A característica da própria pessoa pesa ${spot(own)}.`, `The person's own characteristic weighs ${spot(own)}.`) : '',
      r.same ? differ ? t('As duas pessoas não parecem trocáveis. Se há um papel que as separa, como chefe e funcionário, use essa ordem nas colunas e escolha papéis diferentes.', 'The two people do not seem interchangeable. If a role separates them, such as manager and employee, use that order in the columns and choose different roles.') : ''
        : differ ? t('Os efeitos mudam conforme o papel. Relate os dois lados separados.', 'The effects change with the role. Report both sides separately.') : t('Não há evidência de que os efeitos mudem conforme o papel. Não compare os dois lados só pelos valores-p.', 'There is no evidence that the effects change with the role. Do not compare the two sides only by their p-values.'),
      t('Os dados são de um só momento: “pesa” quer dizer associação, e não causa.', 'The data are from a single moment: “weighs” means association, not cause.'),
    ].filter(Boolean),
  }
}
export function dyadsScript(r: Dyads, t: T, all: string): string {
  const s = r.same
  return `# ${t('Duplas: modelo ator-parceiro; requer', 'Pairs: actor-partner model; requires')} install.packages("lavaan")
d <- setNames(na.omit(${all}[c(${[...r.outcomes, ...r.predictors].map(text2r).join(', ')})]), c("y1", "y2", "x1", "x2"))
if (requireNamespace("lavaan", quietly = TRUE)) {
  m <- '
    y1 ~ a1*x1 + p1*x2
    y2 ~ ${s ? 'a1*x2 + p1*x1' : 'a2*x2 + p2*x1'}
    y1 ~~ y2 ; x1 ~~ x2
    ${s ? 'y1 ~~ v*y1 ; y2 ~~ v*y2 ; x1 ~~ w*x1 ; x2 ~~ w*x2\n    y1 ~ i*1 ; y2 ~ i*1 ; x1 ~ j*1 ; x2 ~ j*1' : 'x1 ~~ x1 ; x2 ~~ x2 ; x1 ~ 1 ; x2 ~ 1'}
  '
  f <- lavaan::sem(m, d, meanstructure = TRUE, estimator = "MLR", fixed.x = FALSE)
  print(lavaan::parameterEstimates(f, standardized = TRUE)[1:4, ])
  ${s ? 'print(lavaan::fitMeasures(f, c("chisq.scaled", "df.scaled", "pvalue.scaled")))' : 'print(lavaan::lavTestWald(f, "a1 == a2\\np1 == p2"))'}
}
`
}
