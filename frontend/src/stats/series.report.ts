import type { T } from '../i18n.ts'
import type { Section } from '../report/types.ts'
import { text2r } from './columns.ts'
import { span } from './compare.report.ts'
import type { Series } from './series.ts'
import { from, mark, num, percent, pvalue, range95 } from './text.ts'

export function seriesSection(r: Series, t: T): Section {
  const up = r.trend.p < 0.05
  const s = r.smoothing
  const pattern = r.left.p < 0.05
  const useful = r.error.mae < r.error.naive
  const ahead = r.forecast.map((x, i): [number, number, number, number] => [r.n + i + 1, x.value, x.low, x.high])
  const limit = Math.max(...r.values.map(Math.abs)) * 10
  type Line = { name: string; points: [number, number][] }
  const shown = ahead.filter((x) => Math.abs(x[2]) < limit && Math.abs(x[3]) < limit)
  return {
    id: 'series', group: 'data', title: t(`Série no tempo: ${r.name}`, `Time series: ${r.name}`),
    lead: t(`Lê ${r.name} na ordem das linhas, da mais antiga à mais nova: ${r.n} momentos. Vê se sobe ou desce e o que esperar adiante.`, `Reads ${r.name} in the order of the rows, from oldest to newest: ${r.n} moments. Sees whether it goes up or down and what to expect ahead.`),
    criteria: [
      from('sen1968', t('Tendência: o teste de Mann-Kendall diz se há; a inclinação de Sen diz quanto muda por passo, sem se abalar com valores distantes.', "Trend: the Mann-Kendall test tells whether there is one; Sen's slope tells how much it changes per step, without being shaken by distant values.")),
      from('winters1960', t('Previsão por suavização de Holt-Winters: dá mais peso ao que é recente.', 'Forecast by Holt-Winters smoothing: gives more weight to what is recent.')),
      from('ljung1978', t('Teste de Ljung-Box: valor-p abaixo de 0,05 indica que sobrou algum padrão que a previsão não pegou.', 'Ljung-Box test: a p-value below 0.05 indicates that some pattern was left that the forecast did not catch.')),
    ],
    tables: [
      { title: t('O que esperar adiante?', 'What to expect ahead?'), corner: t('Momento', 'Moment'), columns: [t('Previsão', 'Forecast'), ...range95(t)], rows: ahead.map(([i, v, a, b]) => ({ head: String(i), cells: [{ v, digits: 2, strong: true }, { v: a, digits: 2 }, { v: b, digits: 2 }] })), note: t('A faixa cresce com a distância: quanto mais longe, menos certeza.', 'The range grows with distance: the farther, the less certainty.') },
      { title: t('Sobe ou desce?', 'Up or down?'), corner: t('Medida', 'Measure'), columns: [t('Valor', 'Value'), pvalue(t)], rows: [{ head: t('Tendência (tau de Kendall)', "Trend (Kendall's tau)"), cells: [{ v: r.trend.tau, digits: 2 }, { v: r.trend.p, p: true, strong: up }] }, { head: t('Mudança típica por passo (Sen)', 'Typical change per step (Sen)'), cells: [{ v: r.trend.slope, strong: up }, { v: null }] }] },
      { title: t('A previsão é boa?', 'Is the forecast good?'), corner: t('Medida', 'Measure'), columns: [t('Valor', 'Value')], rows: [{ head: t('Erro médio', 'Mean error'), cells: [{ v: r.error.mae, digits: 2, status: mark(useful) }] }, { head: r.period ? t('Erro de repetir o valor da estação anterior', 'Error of repeating the value of the previous season') : t('Erro de repetir o último valor', 'Error of repeating the last value'), cells: [{ v: r.error.naive, digits: 2 }] }, ...(r.error.mape === undefined ? [] : [{ head: t('Erro médio em porcentagem', 'Mean error as a percentage'), cells: [{ v: percent(r.error.mape, t, 1) }] }]), { head: t('Ljung-Box (valor-p)', 'Ljung-Box (p-value)'), cells: [{ v: r.left.p, p: true, status: mark(!pattern) }] }], note: t('Erros da previsão de um passo adiante, nos próprios dados.', 'Errors of the one-step-ahead forecast, on the data themselves.') },
      { title: t('Quanto o passado pesa', 'How much the past weighs'), corner: t('Distância', 'Distance'), columns: [t('Autocorrelação', 'Autocorrelation')], detail: true, rows: r.acf.map((v, i) => ({ head: String(i + 1), cells: [{ v, digits: 2, strong: Math.abs(v) > 1.96 / Math.sqrt(r.n) }] })), note: t(`Correlação de cada valor com o de 1, 2, 3… passos antes. Pesos da suavização: nível ${num(s.alpha, t, 3)}, tendência ${num(s.beta, t, 3)}${s.gamma === undefined ? '' : `, estação ${num(s.gamma, t, 3)}`}.`, `Correlation of each value with that of 1, 2, 3… steps before. Smoothing weights: level ${num(s.alpha, t, 3)}, trend ${num(s.beta, t, 3)}${s.gamma === undefined ? '' : `, season ${num(s.gamma, t, 3)}`}.`) },
    ],
    scatters: [{ title: t('Os dados e a previsão', 'The data and the forecast'), x: t('Momento', 'Moment'), y: r.name, points: [], distinct: true, lines: ([{ name: t('Dados', 'Data'), points: r.values.map((v, i): [number, number] => [i + 1, v]) }, { name: t('Previsão', 'Forecast'), points: [[r.n, r.values.at(-1)!], ...ahead.map((x): [number, number] => [x[0], x[1]])] }, { name: t('Faixa de 95%', '95% range'), points: shown.map((x): [number, number] => [x[0], x[2]]) }, { name: '', points: shown.map((x): [number, number] => [x[0], x[3]]) }] as Line[]).filter((l) => l.points.length), xRange: [1, r.n + r.forecast.length], yRange: span([...r.values, ...ahead.map((x) => x[1]), ...shown.flatMap((x) => [x[2], x[3]])]) }],
    advice: [
      up ? t(`${r.name} ${r.trend.slope > 0 ? 'sobe' : 'desce'} com o tempo: cerca de ${num(Math.abs(r.trend.slope), t, 2)} por passo.`, `${r.name} goes ${r.trend.slope > 0 ? 'up' : 'down'} over time: about ${num(Math.abs(r.trend.slope), t, 2)} per step.`) : t(`Não há tendência clara em ${r.name}.`, `There is no clear trend in ${r.name}.`),
      useful ? t('A previsão erra menos do que repetir o valor anterior.', 'The forecast errs less than repeating the previous value.') : t('A previsão não erra menos do que repetir o valor anterior: prefira o caminho simples.', 'The forecast does not err less than repeating the previous value: prefer the simple way.'),
      ...(pattern ? [r.period ? t('Sobrou um padrão que a previsão não pegou. Trate a faixa de 95% como estreita demais.', 'A pattern was left that the forecast did not catch. Treat the 95% range as too narrow.') : t('Sobrou um padrão que a previsão não pegou. Se os dados têm estações, como meses, informe o ciclo em Mais opções.', 'A pattern was left that the forecast did not catch. If the data have seasons, such as months, give the cycle in More options.')] : []),
      t('A previsão supõe que o futuro repete o passado recente. Mudanças novas não estão nela.', 'The forecast assumes that the future repeats the recent past. New changes are not in it.'),
    ],
  }
}
export function seriesScript(r: Series, t: T, all: string): string {
  const s = r.smoothing
  return `# ${t('Série no tempo', 'Time series')}
x <- ts(na.omit(${all}[[${text2r(r.name)}]]), frequency = ${r.period || 1})
print(cor.test(as.numeric(x), seq_along(x), method = "kendall", exact = FALSE))
m <- HoltWinters(x, alpha = ${s.alpha}, beta = ${s.beta}, gamma = ${s.gamma ?? 'FALSE'})
print(predict(m, ${r.forecast.length}, prediction.interval = TRUE))
print(Box.test(residuals(m), lag = ${Math.min(r.period ? 2 * r.period : 10, Math.floor(r.n / 5))}, type = "Ljung-Box"))
`
}
