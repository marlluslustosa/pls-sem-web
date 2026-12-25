import type { T } from '../i18n.ts'
import type { Section } from '../report/types.ts'
import type { Roc, Survival } from './clinic.ts'
import { list2r, text2r, tick } from './columns.ts'
import { cases, from, mark, num, percent, pvalue, range95 } from './text.ts'

export function rocSection(r: Roc, t: T): Section {
  const best = [...r.curves].sort((a, b) => b.auc - a.auc)[0]
  const one = r.curves.length === 1
  return {
    id: 'roc', group: 'data', title: t(`Curva ROC: ${r.outcome}`, `ROC curve: ${r.outcome}`),
    lead: `${t(`Vê se ${r.curves.map((c) => c.name).join(', ')} ${one ? 'separa' : 'separam'} quem é “${r.positive}” de quem é “${r.negative}”, e em que valor cortar.`, `Sees whether ${r.curves.map((c) => c.name).join(', ')} ${one ? 'separates' : 'separate'} “${r.positive}” from “${r.negative}”, and at which value to cut.`)} ${cases(r.sizes[0] + r.sizes[1], r.excluded, t)}`,
    criteria: [
      from('hosmer2013', t('Área sob a curva: 0,50 é o mesmo que sortear; a partir de 0,70 é aceitável; a partir de 0,80 é excelente.', 'Area under the curve: 0.50 is the same as drawing lots; from 0.70 it is acceptable; from 0.80 it is excellent.')),
      from('youden1950', t('Corte sugerido: o que soma mais acertos nos dois grupos (índice de Youden).', "Suggested cut-off: the one that adds up more hits in both groups (Youden's index).")),
      from('delong1988', t(!r.difference ? 'A faixa de 95% da área segue o método de DeLong.' : 'As faixas de 95% e a comparação entre as áreas seguem o método de DeLong.', !r.difference ? "The 95% range of the area follows DeLong's method." : "The 95% ranges and the comparison between the areas follow DeLong's method.")),
    ],
    tables: [
      { title: t('Separa bem os grupos?', 'Does it separate the groups well?'), corner: t('Medida', 'Measure'), columns: [t('Área', 'Area'), ...range95(t), pvalue(t)], rows: r.curves.map((c) => ({ head: c.name, cells: [{ v: c.auc, strong: true, status: mark(c.auc >= 0.7) }, { v: c.low }, { v: c.high }, { v: c.p, p: true }] })), note: r.difference ? t(`Diferença entre as duas áreas: ${num(r.difference.value, t, 3)}, valor-p ${r.difference.p < 0.001 ? 'abaixo de 0,001' : num(r.difference.p, t, 3)}.`, `Difference between the two areas: ${num(r.difference.value, t, 3)}, p-value ${r.difference.p < 0.001 ? 'below 0.001' : num(r.difference.p, t, 3)}.`) : undefined },
      { title: t('Onde cortar?', 'Where to cut?'), corner: t('Medida', 'Measure'), columns: [t('Corte', 'Cut-off'), t('Sensibilidade', 'Sensitivity'), t('Especificidade', 'Specificity'), t('Acerto se passar', 'Right if it passes'), t('Acerto se não passar', 'Right if it does not')], rows: r.curves.map((c) => ({ head: c.name, cells: [{ v: `${c.inverted ? '≤' : '≥'} ${num(c.cut.value, t, 2)}`, strong: true }, { v: percent(c.cut.sensitivity, t, 1) }, { v: percent(c.cut.specificity, t, 1) }, { v: percent(c.cut.ppv, t, 1) }, { v: percent(c.cut.npv, t, 1) }] })), note: t(`Sensibilidade: dos que são “${r.positive}”, quantos o corte acha. Especificidade: dos que são “${r.negative}”, quantos o corte deixa de fora. As duas últimas colunas dependem de quantos casos de cada tipo há na amostra.`, `Sensitivity: of those who are “${r.positive}”, how many the cut-off finds. Specificity: of those who are “${r.negative}”, how many the cut-off leaves out. The last two columns depend on how many cases of each type are in the sample.`) },
    ],
    scatters: [{ title: t('Curva ROC: quanto mais perto do canto de cima, à esquerda, melhor', 'ROC curve: the closer to the top left corner, the better'), x: t('1 − especificidade', '1 − specificity'), y: t('Sensibilidade', 'Sensitivity'), points: [], distinct: true, lines: [...r.curves.map((c) => ({ name: c.name, points: c.points })), { name: t('Sorteio', 'Drawing lots'), points: [[0, 0], [1, 1]] }], xRange: [0, 1], yRange: [0, 1] }],
    advice: [
      best.auc >= 0.7 ? t(`${best.name} separa os grupos com área de ${num(best.auc, t)}. Corte sugerido: ${best.inverted ? 'até' : 'a partir de'} ${num(best.cut.value, t)}.`, `${best.name} separates the groups with an area of ${num(best.auc, t)}. Suggested cut-off: ${best.inverted ? 'up to' : 'from'} ${num(best.cut.value, t)}.`) : t(`${best.name} separa pouco os grupos: área de ${num(best.auc, t)}. Não use um corte para decidir.`, `${best.name} barely separates the groups: area of ${num(best.auc, t)}. Do not use a cut-off to decide.`),
      ...(r.curves.some((c) => c.inverted) ? [t(`Em ${r.curves.filter((c) => c.inverted).map((c) => c.name).join(', ')}, são os valores baixos que apontam “${r.positive}”.`, `In ${r.curves.filter((c) => c.inverted).map((c) => c.name).join(', ')}, the low values point to “${r.positive}”.`)] : []),
      t('O corte foi escolhido nestes mesmos dados e parece melhor do que é. Confira-o em outra amostra. Se um tipo de erro custa mais caro, mude o corte.', 'The cut-off was chosen on these same data and looks better than it is. Check it in another sample. If one type of error costs more, change the cut-off.'),
    ],
  }
}
export function rocScript(r: Roc, t: T, all: string): string {
  return `# ${t('Curva ROC; requer', 'ROC curve; requires')} install.packages("pROC")
d <- na.omit(${all}[${list2r([r.outcome, ...r.curves.map((c) => c.name)])}])
if (requireNamespace("pROC", quietly = TRUE)) {
${r.curves.map((c, i) => `  r${i + 1} <- pROC::roc(d[[1]], d[[${text2r(c.name)}]], levels = ${list2r([r.negative, r.positive])}, direction = "${c.inverted ? '>' : '<'}", quiet = TRUE)
  print(pROC::ci.auc(r${i + 1})); print(pROC::coords(r${i + 1}, "best", ret = c("threshold", "sensitivity", "specificity", "ppv", "npv")))`).join('\n')}
${r.difference ? '  print(pROC::roc.test(r1, r2, method = "delong"))\n' : ''}}
`
}

export function survivalSection(r: Survival, t: T): Section {
  const hazard = r.cox
  const real = hazard?.terms.filter((x) => x.p < 0.05) ?? []
  const label = (x: NonNullable<Survival['cox']>['terms'][number]) => (x.level ? t(`${x.name}: ${x.level} (em relação a ${x.reference})`, `${x.name}: ${x.level} (compared with ${x.reference})`) : x.name)
  const last = Math.max(...r.curves.flatMap((c) => c.steps.map((s) => s.time)))
  const never = r.curves.filter((c) => c.median === null)
  return {
    id: 'survival', group: 'data', title: t(`Tempo até acontecer: ${r.event}`, `Time until it happens: ${r.event}`),
    lead: `${t(`Vê quanto tempo passa até ${r.event} ser “${r.eventLevel}”. Quem ainda não chegou lá também conta, até onde foi observado.`, `Sees how long it takes until ${r.event} is “${r.eventLevel}”. Those who have not got there yet also count, for as long as they were observed.`)} ${cases(r.n, r.excluded, t)}`,
    criteria: [
      from('kaplan1958', t('Curva de Kaplan-Meier: a parte das pessoas que ainda não passou pelo acontecimento em cada tempo.', 'Kaplan-Meier curve: the share of people who have not yet gone through the event at each time.')),
      ...(r.logrank ? [{ text: t('Teste log-rank: valor-p abaixo de 0,05 indica que as curvas dos grupos são diferentes.', 'Log-rank test: a p-value below 0.05 indicates that the curves of the groups are different.'), source: '' }] : []),
      ...(hazard ? [from('cox1972', t('Razão de risco da regressão de Cox: acima de 1, o acontecimento vem mais cedo; abaixo de 1, demora mais. Supõe que essa razão não muda com o tempo.', 'Hazard ratio of the Cox regression: above 1, the event comes sooner; below 1, it takes longer. It assumes that this ratio does not change over time.'))] : []),
    ],
    tables: [
      { title: t('Quanto tempo leva?', 'How long does it take?'), corner: r.group ?? t('Casos', 'Cases'), columns: [t('Casos', 'Cases'), t('Aconteceu', 'Happened'), t('Tempo mediano', 'Median time'), ...range95(t)], rows: r.curves.map((c) => ({ head: c.name || t('Todos', 'All'), cells: [{ v: c.n, digits: 0 }, { v: `${c.events} (${percent(c.events / c.n, t)})` }, { v: c.median, digits: 1, strong: true }, { v: c.low, digits: 1 }, { v: c.high, digits: 1 }] })), note: t('Tempo mediano: quando metade das pessoas já passou pelo acontecimento. Um travessão indica que isso não chegou a ocorrer durante a observação.', 'Median time: when half of the people have gone through the event. A dash indicates that this did not occur during the observation.') },
      ...(r.logrank ? [{ title: t('As curvas são diferentes?', 'Are the curves different?'), corner: t('Teste', 'Test'), columns: [t('Qui-quadrado', 'Chi-square'), t('Graus de liberdade', 'Degrees of freedom'), pvalue(t)], rows: [{ head: 'Log-rank', cells: [{ v: r.logrank.stat, digits: 2 }, { v: r.logrank.df, digits: 0 }, { v: r.logrank.p, p: true, strong: r.logrank.p < 0.05 }] }] }] : []),
      ...(hazard ? [{ title: t('O que apressa ou atrasa?', 'What speeds it up or delays it?'), corner: t('Variável', 'Variable'), columns: [t('Razão de risco', 'Hazard ratio'), ...range95(t), pvalue(t)], rows: hazard.terms.map((x) => ({ head: label(x), cells: [{ v: x.ratio, strong: x.p < 0.05 }, { v: x.low }, { v: x.high }, { v: x.p, p: true }] })), note: t(`Cada linha desconta o efeito das outras. Concordância: ${num(hazard.concordance, t, 3)} (0,50 é sorte; 1 é ordem perfeita).`, `Each row discounts the effect of the others. Concordance: ${num(hazard.concordance, t, 3)} (0.50 is luck; 1 is perfect order).`) }] : []),
      { title: t('A curva em números', 'The curve in numbers'), corner: t('Grupo e tempo', 'Group and time'), columns: [t('Ainda em observação', 'Still under observation'), t('Sem o acontecimento', 'Without the event'), ...range95(t)], detail: true, rows: r.curves.flatMap((c) => { const steps = c.steps.filter((s) => s.events); const jump = Math.max(1, Math.ceil(steps.length / 15)); return steps.filter((_, i) => i % jump === 0).map((s) => ({ head: `${c.name ? `${c.name}: ` : ''}${t('tempo', 'time')} ${num(s.time, t, s.time % 1 ? 1 : 0)}`, cells: [{ v: s.risk, digits: 0 }, { v: percent(s.s, t, 1) }, { v: percent(s.low, t, 1) }, { v: percent(s.high, t, 1) }] })) }) },
    ],
    scatters: [{ title: t('Parte das pessoas sem o acontecimento, ao longo do tempo', 'Share of people without the event, over time'), x: r.time, y: t('Sem o acontecimento', 'Without the event'), points: [], distinct: true, lines: r.curves.slice(0, 6).map((c) => ({ name: c.name, points: [[0, 1] as [number, number], ...c.steps.flatMap((s, i): [number, number][] => [[s.time, i ? c.steps[i - 1].s : 1], [s.time, s.s]])] })), xRange: [0, last], yRange: [0, 1] }],
    advice: [
      ...(r.logrank ? [r.logrank.p < 0.05 ? t(`O tempo é diferente entre os grupos de ${r.group}.`, `The time is different between the groups of ${r.group}.`) : t(`Não há evidência de que o tempo mude entre os grupos de ${r.group}.`, `There is no evidence that the time changes between the groups of ${r.group}.`)] : []),
      ...real.slice(0, 3).map((x) => t(`${label(x)}: ${x.ratio > 1 ? `aumenta o risco em ${percent(x.ratio - 1, t)}` : `reduz o risco em ${percent(1 - x.ratio, t)}`}${x.level ? '' : ' a cada unidade'}.`, `${label(x)}: ${x.ratio > 1 ? `raises the risk by ${percent(x.ratio - 1, t)}` : `lowers the risk by ${percent(1 - x.ratio, t)}`}${x.level ? '' : ' per unit'}.`)),
      ...(never.length ? [t('Em parte dos casos, menos da metade chegou ao acontecimento: compare a curva, e não o tempo mediano.', 'In some cases, fewer than half reached the event: compare the curve, not the median time.')] : []),
      ...(hazard && r.events < 10 * hazard.terms.length ? [t(`Só ${r.events} acontecimentos para ${hazard.terms.length} variáveis. Use menos variáveis: o usual é ter ao menos dez para cada uma.`, `Only ${r.events} events for ${hazard.terms.length} variables. Use fewer variables: at least ten for each is usual.`)] : []),
      ...(hazard ? [t('Se as curvas se cruzam no gráfico, a razão de risco muda com o tempo, e um número só não a resume.', 'If the curves cross in the chart, the hazard ratio changes over time, and a single number does not sum it up.')] : []),
    ],
  }
}
export function survivalScript(r: Survival, t: T, all: string): string {
  const terms = [...new Map((r.cox?.terms ?? []).map((x) => [x.name, !!x.level]))]
  const right = terms.map(([n, f]) => (f ? `factor(${tick(n)})` : tick(n)))
  return `# ${t('Tempo até acontecer', 'Time until it happens')} (survival)
library(survival)
d <- na.omit(${all}[${list2r([...new Set([r.time, r.event, ...(r.group ? [r.group] : []), ...terms.map(([n]) => n)])])}])
y <- Surv(d[[${text2r(r.time)}]], d[[${text2r(r.event)}]] == ${text2r(r.eventLevel)})
print(survfit(y ~ ${r.group ? tick(r.group) : '1'}, d))
${r.group ? `print(survdiff(y ~ ${tick(r.group)}, d))\n` : ''}${right.length ? `m <- coxph(y ~ ${right.join(' + ')}, d); print(summary(m))\nprint(cox.zph(m)) # ${t('a razão de risco muda com o tempo?', 'does the hazard ratio change over time?')}\n` : ''}`
}
