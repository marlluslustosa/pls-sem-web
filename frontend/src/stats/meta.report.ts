import type { T } from '../i18n.ts'
import type { Section } from '../report/types.ts'
import { text2r } from './columns.ts'
import { span } from './compare.report.ts'
import type { Meta, MetaOptions } from './meta.ts'
import { freedom, from, num, percent, pvalue, range95 } from './text.ts'

export function metaSection(r: Meta, t: T): Section {
  const cor = r.kind === 'r'
  const m = r.random
  const sure = m.p < 0.05
  const [low, high] = r.prediction!
  const word = r.i2 < 0.25 ? t('baixa', 'low') : r.i2 < 0.5 ? t('de baixa a moderada', 'low to moderate') : r.i2 < 0.75 ? t('de moderada a alta', 'moderate to high') : t('alta', 'high')
  const turn = r.without.filter((x) => x.p < 0.05 !== sure || Math.sign(x.value) !== Math.sign(m.value))
  const scale = (v: number) => (cor ? Math.atanh(v) : v)
  const most = Math.max(...r.studies.map((s) => s.se)) * 1.08
  const c = scale(r.fixed.value)
  const row = (head: string, x: Meta['random'], strong = false) => ({ head, cells: [{ v: x.value, strong }, { v: x.low }, { v: x.high }, { v: x.p, p: true }] })
  return {
    id: 'meta', group: 'data', title: t(`Meta-análise: ${r.effect}`, `Meta-analysis: ${r.effect}`),
    lead: t(`Junta os resultados de ${r.k} estudos em um só, dando mais peso aos mais precisos.${r.excluded ? ` ${r.excluded === 1 ? 'Uma linha ficou' : `${r.excluded} linhas ficaram`} de fora por falta de dados.` : ''}`, `Combines the results of ${r.k} studies into one, giving more weight to the more precise ones.${r.excluded ? ` ${r.excluded === 1 ? 'One row was' : `${r.excluded} rows were`} left out for lack of data.` : ''}`),
    criteria: [
      from('inthout2014', t('Foi usado o modelo de efeitos aleatórios com o ajuste de Hartung-Knapp: ele aceita que os estudos difiram de verdade entre si e não exagera a certeza quando são poucos.', 'The random-effects model with the Hartung-Knapp adjustment was used: it accepts that the studies truly differ from each other and does not overstate certainty when they are few.')),
      from('higgins2003', t('I²: quanto da diferença entre os estudos não é acaso. Perto de 25% é baixa, de 50% é moderada e de 75% é alta.', 'I²: how much of the difference between studies is not chance. Around 25% is low, 50% is moderate and 75% is high.')),
      ...(r.egger ? [from('egger1997', t('Teste de Egger: valor-p abaixo de 0,10 sugere que faltam estudos pequenos com resultado fraco, talvez nunca publicados.', "Egger's test: a p-value below 0.10 suggests that small studies with weak results are missing, perhaps never published."))] : []),
    ],
    tables: [
      { title: t('Qual é o efeito, juntando tudo?', 'What is the effect, putting it all together?'), corner: t('Modelo', 'Model'), columns: [t('Efeito', 'Effect'), ...range95(t), pvalue(t)], rows: [row(t('Efeitos aleatórios', 'Random effects'), m, true), { head: t('Onde cairia um estudo novo', 'Where a new study would fall'), cells: [{ v: null }, { v: low }, { v: high }, { v: null }] }, row(t('Efeito comum, para comparar', 'Common effect, for comparison'), r.fixed)], note: cor ? t('As correlações foram combinadas pela transformação z de Fisher e trazidas de volta.', "The correlations were combined through Fisher's z transformation and brought back.") : t('O efeito fica na mesma escala da coluna. Se ela traz logaritmos (por exemplo, da razão de chances), desfaça o logaritmo para ler.', 'The effect is on the same scale as the column. If it holds logarithms (for example, of the odds ratio), undo the logarithm to read it.') },
      { title: t('Os estudos combinam entre si?', 'Do the studies agree with each other?'), corner: t('Medida', 'Measure'), columns: [t('Valor', 'Value'), pvalue(t)], rows: [{ head: 'I²', cells: [{ v: percent(r.i2, t, 1), strong: true }, { v: null }] }, { head: t('Tau² (variação entre estudos)', 'Tau² (variation between studies)'), cells: [{ v: r.tau2 }, { v: null }] }, { head: t(`Q de Cochran (${freedom(r.q.df, t)})`, `Cochran's Q (${freedom(r.q.df, t)})`), cells: [{ v: r.q.stat, digits: 2 }, { v: r.q.p, p: true }] }, ...(r.egger ? [{ head: t('Egger: falta de estudos pequenos?', 'Egger: missing small studies?'), cells: [{ v: r.egger.t, digits: 2 }, { v: r.egger.p, p: true, status: r.egger.p < 0.1 ? 'warn' as const : 'ok' as const }] }] : [])] },
      { title: t('Cada estudo', 'Each study'), corner: t('Estudo', 'Study'), columns: [t('Efeito', 'Effect'), ...range95(t), t('Peso', 'Weight')], detail: true, rows: r.studies.map((s) => ({ head: s.name, cells: [{ v: s.y }, { v: s.low }, { v: s.high }, { v: percent(s.weight, t, 1) }] })) },
      ...(r.without.length ? [{ title: t('Resultado sem cada um dos estudos', 'Result without each of the studies'), corner: t('Sem', 'Without'), columns: [t('Efeito', 'Effect'), pvalue(t)], detail: true, rows: r.without.map((x) => ({ head: x.name, cells: [{ v: x.value }, { v: x.p, p: true }] })) }] : []),
    ],
    bars: [{ title: t('Cada estudo e o conjunto, com faixa de 95%', 'Each study and the whole, with 95% range'), rows: [...r.studies.map((s) => ({ name: s.name, v: s.y, low: s.low, high: s.high })), { name: t('CONJUNTO', 'WHOLE'), v: m.value, low: m.low, high: m.high, status: 'warn' as const }] }],
    scatters: [{ title: t('Funil: os estudos menores ficam embaixo e mais espalhados', 'Funnel: smaller studies are at the bottom and more spread out'), x: cor ? t('Efeito (z de Fisher)', "Effect (Fisher's z)") : t('Efeito', 'Effect'), y: t('Erro-padrão', 'Standard error'), mirror: true, points: r.studies.map((s) => ({ x: scale(s.y), y: -s.se })), lines: [{ name: t('Efeito do conjunto', 'Effect of the whole'), points: [[c, 0], [c, -most]] }, { name: t('Limites esperados', 'Expected limits'), points: [[c, 0], [c - 1.96 * most, -most]] }, { name: '', points: [[c, 0], [c + 1.96 * most, -most]] }], xRange: span([...r.studies.map((s) => scale(s.y)), c - 1.96 * most, c + 1.96 * most]), yRange: [-most, 0] }],
    advice: [
      sure ? t(`Juntando os estudos, há efeito: ${num(m.value, t)}, com faixa de ${num(m.low, t)} a ${num(m.high, t)}.`, `Putting the studies together, there is an effect: ${num(m.value, t)}, with a range from ${num(m.low, t)} to ${num(m.high, t)}.`) : t('Juntando os estudos, não há evidência de efeito.', 'Putting the studies together, there is no evidence of an effect.'),
      t(`A diferença real entre os estudos é ${word}.${sure && low < 0 !== high < 0 ? ' Em um estudo novo, o efeito pode sair nulo ou até ao contrário.' : ''}`, `The true difference between the studies is ${word}.${sure && low < 0 !== high < 0 ? ' In a new study, the effect may be null or even the opposite.' : ''}`),
      ...(r.i2 >= 0.5 ? [t('Procure o que distingue os estudos: público, país, forma de medir.', 'Look for what distinguishes the studies: audience, country, way of measuring.')] : []),
      ...(turn.length ? [t(`A conclusão muda sem: ${turn.map((x) => x.name).join(', ')}. Relate isso.`, `The conclusion changes without: ${turn.map((x) => x.name).join(', ')}. Report this.`)] : []),
      ...(r.egger && r.egger.p < 0.1 && r.k >= 10 ? [t('O funil sugere que faltam estudos pequenos com resultado fraco. O efeito do conjunto pode estar exagerado: procure teses, relatórios e estudos sem resultado.', 'The funnel suggests that small studies with weak results are missing. The effect of the whole may be overstated: look for theses, reports and studies without results.')] : []),
      ...(r.k < 10 ? [t('Com menos de dez estudos, o funil e o teste de Egger dizem pouco.', "With fewer than ten studies, the funnel and Egger's test say little.")] : []),
    ],
  }
}
export function metaScript(r: Meta, o: MetaOptions, t: T, all: string): string {
  const [e, s] = [text2r(o.roles.effect[0]), text2r(o.roles.precision[0])]
  return `# ${t('Meta-análise; requer', 'Meta-analysis; requires')} install.packages("metafor")
d <- ${all}[!is.na(${all}[[${e}]]) & !is.na(${all}[[${s}]]), ]
${r.kind === 'r' ? `d <- d[abs(d[[${e}]]) < 1 & d[[${s}]] > 3, ]; y <- atanh(d[[${e}]]); v <- 1 / (d[[${s}]] - 3)` : `d <- d[d[[${s}]] > 0, ]; y <- d[[${e}]]; v <- d[[${s}]]^2`}
if (requireNamespace("metafor", quietly = TRUE)) {
  m <- metafor::rma(y, v, method = "REML", test = "knha"); print(m); print(predict(m${r.kind === 'r' ? ', transf = tanh' : ''})); print(metafor::leave1out(m))
}
print(summary(lm(I(y / sqrt(v)) ~ I(1 / sqrt(v))))$coefficients) # ${t('Egger: linha da constante', 'Egger: intercept row')}
`
}
