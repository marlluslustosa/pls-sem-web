import type { T } from '../i18n.ts'
import type { Cell, Criterion, Section } from '../report/types.ts'
import { list2r, text2r, tick } from './columns.ts'
import type { Multilevel, MultilevelTerm } from './multilevel.ts'
import { cases, from, num, percent, pvalue, range95 } from './text.ts'

/** Critérios comuns às análises com pessoas dentro de grupos. */
export const nestedRules = (t: T): Criterion[] => [
  { text: t('ICC: parte da variação que está entre os grupos. Mesmo pequeno, com grupos grandes ele faz os erros-padrão comuns saírem menores do que deveriam.', 'ICC: share of the variation that lies between the groups. Even when small, with large groups it makes ordinary standard errors smaller than they should be.'), source: t('Observação', 'Remark') },
  from('maas2005', t('Com menos de 50 grupos, os erros-padrão da variação entre grupos saem menores do que deveriam. Os efeitos em si continuam confiáveis.', 'With fewer than 50 groups, the standard errors of the between-group variation come out smaller than they should. The effects themselves remain reliable.')),
  from('kuznetsova2017', t('Valores-p com graus de liberdade de Satterthwaite: abaixo de 0,05, o efeito é maior que o do acaso.', 'P-values with Satterthwaite degrees of freedom: below 0.05, the effect is greater than chance.')),
]

export function multilevelSection(r: Multilevel, t: T): Section {
  const part = (x: MultilevelTerm) => (x.part === 'within' ? t(' (dentro do grupo)', ' (within the group)') : x.part ? t(' (média do grupo)', ' (group mean)') : '')
  const name = (x: MultilevelTerm) => (!x.variable ? t('(constante)', '(intercept)') : x.level ? t(`${x.variable}: ${x.level} (em relação a ${x.reference})`, `${x.variable}: ${x.level} (compared with ${x.reference})`) : `${x.variable}${part(x)}`)
  const sig = r.terms.filter((x) => x.variable && x.p < 0.05)
  const c = r.cluster
  const heavy = c.p < 0.05
  // Efeitos que só pareciam significativos por ignorar os grupos.
  const lost = r.terms.filter((x, i) => x.variable && x.p >= 0.05 && Math.abs(x.b) > 1.96 * r.plain[i])
  const shown = r.shifts.length > 24 ? [...r.shifts.slice(0, 12), ...r.shifts.slice(-12)] : r.shifts
  return {
    id: 'multilevel', group: 'data', title: t(`Pessoas em grupos: ${r.outcome}`, `People in groups: ${r.outcome}`),
    lead: `${t(`Explica ${r.outcome} levando em conta que as pessoas do mesmo grupo (${r.group}) se parecem.`, `Explains ${r.outcome} taking into account that people in the same group (${r.group}) are alike.`)} ${cases(r.n, r.excluded, t)}`,
    criteria: [
      ...nestedRules(t),
      from('nakagawa2013', t('R² marginal: o que as variáveis explicam. R² condicional: o que elas e os grupos explicam juntos.', 'Marginal R²: what the variables explain. Conditional R²: what they and the groups explain together.')),
      ...(r.split ? [from('enders2007', t('Dentro do grupo: comparar colegas do mesmo grupo. Média do grupo: comparar um grupo com outro. São perguntas diferentes, e as respostas podem ser opostas.', 'Within the group: comparing members of the same group. Group mean: comparing one group with another. They are different questions, and the answers may be opposite.'))] : []),
    ],
    tables: [
      {
        title: t('O grupo pesa no resultado?', 'Does the group weigh on the outcome?'), corner: t('Medida', 'Measure'), columns: [t('Valor', 'Value')],
        rows: [
          { head: t('Variação entre os grupos (ICC)', 'Variation between the groups (ICC)'), cells: [{ v: percent(c.icc, t), strong: true }] },
          { head: t('Teste do grupo: valor-p', 'Test of the group: p-value'), cells: [{ v: c.p, p: true }] },
          { head: t('Quantas vezes a variância real é maior que a calculada sem os grupos', 'How many times the real variance is larger than the one computed without the groups'), cells: [{ v: t(`${num(c.design, t)} vezes`, `${num(c.design, t)} times`) }] },
          { head: t('Grupos', 'Groups'), cells: [{ v: c.groups, digits: 0 }] },
          { head: t('Pessoas por grupo', 'People per group'), cells: [{ v: t(`de ${c.sizes[0]} a ${c.sizes[2]}`, `${c.sizes[0]} to ${c.sizes[2]}`) }] },
        ],
      },
      {
        title: t('Efeito de cada variável', 'Effect of each variable'), corner: t('Variável', 'Variable'), columns: [t('Coeficiente', 'Coefficient'), t('Erro-padrão', 'Standard error'), pvalue(t), ...range95(t), t('Erro-padrão sem os grupos', 'Standard error without the groups')],
        rows: r.terms.map((x, i) => ({ head: name(x), cells: [{ v: x.b, strong: !!x.variable && x.p < 0.05 }, { v: x.se }, { v: x.p, p: true }, { v: x.low }, { v: x.high }, { v: r.plain[i] }] })),
        note: t(`Coeficiente: quanto ${r.outcome} muda quando a variável sobe uma unidade, com as outras paradas. A última coluna mostra o erro-padrão de uma regressão comum, só para comparar.`, `Coefficient: how much ${r.outcome} changes when the variable goes up one unit, with the others held still. The last column shows the standard error of an ordinary regression, for comparison only.`),
      },
      ...(r.varying.length ? [{
        title: t('O efeito muda de um grupo para outro?', 'Does the effect change from one group to another?'), corner: t('Variável', 'Variable'), columns: [t('Desvio-padrão entre os grupos', 'Standard deviation between groups'), t('Efeito em 95% dos grupos: de', 'Effect in 95% of the groups: from'), t('a', 'to'), pvalue(t)],
        rows: r.varying.map((x) => { const b = r.terms.find((k) => k.variable === x.variable && k.part !== 'between')!.b; return { head: x.variable, cells: [{ v: x.sd }, { v: b - 1.96 * x.sd }, { v: b + 1.96 * x.sd }, { v: x.p, p: true, strong: x.p < 0.05 }] as Cell[] } }),
      }] : []),
      {
        title: t('O modelo explica o resultado?', 'Does the model explain the outcome?'), corner: t('Medida', 'Measure'), columns: [t('Valor', 'Value')],
        rows: [{ head: t('R² marginal (variáveis)', 'Marginal R² (variables)'), cells: [{ v: r.r2.fixed }] }, { head: t('R² condicional (variáveis e grupos)', 'Conditional R² (variables and groups)'), cells: [{ v: r.r2.all }] }, { head: t('Desvio-padrão entre os grupos', 'Standard deviation between groups'), cells: [{ v: r.between }] }, { head: t('Desvio-padrão dentro dos grupos', 'Standard deviation within groups'), cells: [{ v: r.sigma }] }],
      },
    ],
    ...(r.between > 1e-6 ? { bars: [{ title: r.shifts.length > shown.length ? t('Grupos mais distantes do esperado: os 12 mais altos e os 12 mais baixos', 'Groups furthest from the expected: the 12 highest and the 12 lowest') : t('Quanto cada grupo fica acima ou abaixo do esperado', 'How far each group is above or below the expected'), rows: shown.map((x) => ({ name: `${x.name} (n = ${x.n})`, v: x.v })) }] } : {}),
    advice: [
      heavy ? t(`O grupo pesa: ${percent(c.icc, t)} da variação de ${r.outcome} está entre os grupos. Relate esta análise, e não a regressão comum.`, `The group weighs: ${percent(c.icc, t)} of the variation of ${r.outcome} lies between the groups. Report this analysis, not the ordinary regression.`)
        : r.varying.some((x) => x.p < 0.05) ? t(`Em média, os grupos não se distinguem em ${r.outcome}, mas o efeito de uma variável muda entre eles.`, `On average, the groups do not differ in ${r.outcome}, but the effect of a variable changes between them.`)
        : t(`Não há evidência de que o grupo pese em ${r.outcome}. A regressão comum tende a dar uma leitura parecida.`, `There is no evidence that the group weighs on ${r.outcome}. The ordinary regression tends to give a similar reading.`),
      sig.length ? t(`${sig.map(name).join('; ')}: ${sig.length === 1 ? 'efeito significativo' : 'efeitos significativos'}.`, `${sig.map(name).join('; ')}: significant ${sig.length === 1 ? 'effect' : 'effects'}.`) : r.terms.length > 1 ? t('Nenhuma variável teve efeito significativo.', 'No variable had a significant effect.') : '',
      lost.length ? t(`Sem levar os grupos em conta, ${lost.map(name).join('; ')} ${lost.length === 1 ? 'pareceria significativo' : 'pareceriam significativos'}, e não ${lost.length === 1 ? 'é' : 'são'}.`, `Without taking the groups into account, ${lost.map(name).join('; ')} would seem significant, and ${lost.length === 1 ? 'is' : 'are'} not.`) : '',
      r.varying.length && r.singular ? t('O modelo chegou ao limite do que estes dados sustentam. Leia a variação do efeito entre os grupos com cautela e, se puder, refaça sem ela.', 'The model reached the limit of what these data can support. Read the variation of the effect between groups with caution and, if you can, run it again without it.') : '',
      ...r.varying.map((x) => (x.p < 0.05 ? t(`O efeito de ${x.variable} muda de um grupo para outro. Procure o que os grupos têm de diferente.`, `The effect of ${x.variable} changes from one group to another. Look for what is different about the groups.`) : t(`Não há evidência de que o efeito de ${x.variable} mude entre os grupos. Para um modelo mais simples, refaça sem essa opção.`, `There is no evidence that the effect of ${x.variable} changes between groups. For a simpler model, run it again without that option.`))),
      c.groups < 20 ? t(`São só ${c.groups} grupos: trate a variação entre eles como indicação.`, `There are only ${c.groups} groups: treat the variation between them as an indication.`) : '',
    ].filter(Boolean),
  }
}
export function multilevelScript(r: Multilevel, t: T, all: string): string {
  const own = [...new Set(r.terms.flatMap((x) => (x.variable ? [x.variable] : [])))]
  const slopes = r.varying.map((x) => x.variable)
  const split = own.filter((v) => r.terms.some((x) => x.variable === v && x.part))
  const [inside, mean] = [(v: string) => tick(`${v}.d`), (v: string) => tick(`${v}.m`)]
  const has = (v: string, k: 'within' | 'between') => r.terms.some((x) => x.variable === v && x.part === k)
  const terms = own.flatMap((v) => (split.includes(v) ? [...(has(v, 'within') ? [inside(v)] : []), ...(has(v, 'between') ? [mean(v)] : [])] : [tick(v)]))
  const texts = own.filter((v) => r.terms.some((x) => x.variable === v && x.level))
  return `# ${t('Pessoas dentro de grupos: regressão multinível; requer', 'People within groups: multilevel regression; requires')} install.packages("lme4"${t(' e, para os valores-p,', ' and, for the p-values,')} "lmerTest")
d <- na.omit(${all}[${list2r([r.outcome, r.group, ...own])}])
${texts.map((v) => `d[[${text2r(v)}]] <- factor(d[[${text2r(v)}]])\n`).join('')}${split.map((v) => `d[[${text2r(`${v}.m`)}]] <- ave(d[[${text2r(v)}]], d[[${text2r(r.group)}]]); d[[${text2r(`${v}.d`)}]] <- d[[${text2r(v)}]] - d[[${text2r(`${v}.m`)}]]\n`).join('')}if (requireNamespace("lme4", quietly = TRUE)) {
  lmer <- if (requireNamespace("lmerTest", quietly = TRUE)) lmerTest::lmer else lme4::lmer
  vazio <- lmer(${tick(r.outcome)} ~ 1 + (1 | ${tick(r.group)}), d); v <- as.data.frame(lme4::VarCorr(vazio))$vcov
  cat("ICC", v[1] / sum(v), "\\n")
  m <- lmer(${tick(r.outcome)} ~ ${terms.join(' + ') || '1'} + (${slopes.length ? slopes.map((v) => (split.includes(v) ? inside(v) : tick(v))).join(' + ') : '1'} | ${tick(r.group)}), d)
  print(summary(m))
}
`
}
