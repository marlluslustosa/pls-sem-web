import type { T } from '../i18n.ts'
import { normalCdf } from '../core/distributions.ts'
import { holds, type Level } from '../analyses/invariance.ts'
import type { Cell, Criterion, Section, Table } from '../report/types.ts'
import { list2r } from './columns.ts'
import type { Effect, Estimate, Growth, Panel, PanelModel, Stability, TimeFit } from './longitudinal.ts'
import { cases, from, mark, num, percent, pvalue, range95 } from './text.ts'

/** O nome comum das colunas: nota_1, nota_2 e nota_3 viram "nota". */
export function stem(names: string[]): string {
  let i = 0
  while (names.every((n) => i < n.length && n[i] === names[0][i])) i++
  const s = names[0].slice(0, i).replace(/[\s_.-]*\d*$/, '')
  return s.length > 1 || names.length === 1 ? s || names[0] : names[0]
}
/** Com um ou dois graus de liberdade o RMSEA condena modelos bons, e não conta. */
const fits = (f: TimeFit) => f.cfi >= 0.95 && (f.df < 3 || f.rmsea <= 0.06)
const fitRule = (t: T): Criterion => from('hu1999', t('Bom ajuste: CFI perto de 0,95 ou mais e RMSEA perto de 0,06 ou menos.', 'Good fit: CFI close to 0.95 or above and RMSEA close to 0.06 or below.'))
const smallRule = (f: TimeFit, t: T): Criterion[] => (f.df && f.df < 3 ? [from('kenny2015', t('Com um ou dois graus de liberdade, o RMSEA sai alto mesmo em modelos certos. Aqui, julgue pelo CFI e pelo valor-p.', 'With one or two degrees of freedom, the RMSEA comes out high even in correct models. Here, judge by the CFI and the p-value.'))] : [])
const fitTable = (list: { name: string; f: TimeFit }[], t: T): Table => ({
  title: t('O modelo combina com os dados?', 'Does the model fit the data?'), corner: t('Modelo', 'Model'), columns: ['CFI', 'RMSEA', t('Qui-quadrado', 'Chi-square'), t('Graus de liberdade', 'Degrees of freedom'), pvalue(t)],
  rows: list.map(({ name, f }) => ({ head: name, cells: f.df ? [{ v: f.cfi, status: mark(f.cfi >= 0.95) }, { v: f.rmsea, ...(f.df < 3 ? {} : { status: mark(f.rmsea <= 0.06) }) }, { v: f.chi2, digits: 2 }, { v: f.df, digits: 0 }, { v: f.p, p: true }] : [{ v: null }, { v: null }, { v: null }, { v: 0, digits: 0 }, { v: null }] })),
  note: t('Máxima verossimilhança, com correção para dados não normais. Só entram as pessoas com todos os momentos.', 'Maximum likelihood, with correction for nonnormal data. Only people with all moments are included.') + (list.some((x) => !x.f.df) ? t(' Com 0 graus de liberdade, o ajuste é perfeito por construção e não informa nada.', ' With 0 degrees of freedom, the fit is perfect by construction and says nothing.') : ''),
})
const line = (e: Estimate): Cell[] => [{ v: e.b, strong: e.p < 0.05 }, { v: e.se }, { v: e.p, p: true }, { v: e.b - 1.96 * e.se }, { v: e.b + 1.96 * e.se }]
const lineColumns = (t: T) => [t('Valor', 'Value'), t('Erro-padrão', 'Standard error'), pvalue(t), ...range95(t)]
/** A escala mostra pelo menos um desvio-padrão, para não exagerar mudanças pequenas. */
const tall = (v: number[], sd: number): [number, number] => { const [a, b] = span(v); const m = Math.max(0, sd - (b - a)) / 2; return [a - m, b + m] }
const span = (v: number[]): [number, number] => { const [a, b] = [Math.min(...v), Math.max(...v)]; const m = (b - a || 1) * 0.15; return [a - m, b + m] }

// ------------------------------------------------------------ curva de crescimento
export function growthSection(r: Growth, t: T): Section {
  const name = stem(r.waves)
  const [start, slope, bend] = r.parts
  const sd = Math.sqrt(Math.max(0, slope.variance.b))
  const spread = slope.variance.b > 0 && slope.variance.p < 0.05
  const share = sd > 0 ? 1 - normalCdf(-slope.mean.b / sd) : NaN
  const up = slope.mean.b > 0
  const rate = `${up ? '+' : '−'}${num(Math.abs(slope.mean.b), t)}`
  const factor = [t('Ponto de partida', 'Starting point'), r.shape === 'line' ? t('Mudança por unidade de tempo', 'Change per unit of time') : t('Mudança no começo', 'Change at the beginning'), t('Curvatura', 'Curvature')]
  const bad = !fits(r.fit)
  return {
    id: 'growth', group: 'data', title: t(`Mudança no tempo: ${name}`, `Change over time: ${name}`),
    lead: `${t('Traça uma trajetória para cada pessoa e mostra a média delas, quanto as pessoas diferem e o que explica a diferença.', 'Draws a trajectory for each person and shows their average, how much people differ and what explains the difference.')} ${cases(r.n, r.excluded, t)}`,
    criteria: [
      fitRule(t), ...smallRule(r.fit, t), from('curran2010', t('São precisos pelo menos três momentos. Com três, só dá para testar uma reta.', 'At least three moments are needed. With three, only a straight line can be tested.')),
      ...(r.bend ? [from('satorra2001', t('A curva só substitui a reta quando melhora o ajuste (valor-p abaixo de 0,05).', 'The curve only replaces the straight line when it improves the fit (p-value below 0.05).'))] : []),
    ],
    tables: [
      { title: t('Como é a trajetória média?', 'What is the average trajectory like?'), corner: t('Parte', 'Part'), columns: lineColumns(t), rows: r.parts.map((p, i) => ({ head: factor[i], cells: line(p.mean) })),
        note: t(`O tempo começa em 0, em ${r.waves[0]}.${r.times.some((x, i) => x !== i) ? ` Tempos usados: ${r.times.join(', ')}.` : ''}${r.covariates.length ? ' Valores para uma pessoa média nas características.' : ''}`, `Time starts at 0, at ${r.waves[0]}.${r.times.some((x, i) => x !== i) ? ` Times used: ${r.times.join(', ')}.` : ''}${r.covariates.length ? ' Values for a person who is average on the characteristics.' : ''}`) },
      ...(r.covariates.length ? [{
        title: t('O que explica a diferença entre as pessoas?', 'What explains the difference between people?'), corner: t('Característica', 'Characteristic'), columns: factor.slice(0, r.parts.length).flatMap((f) => [f, pvalue(t)]),
        rows: r.covariates.map((c) => ({ head: c.name, cells: c.effects.flatMap((e): Cell[] => [{ v: e.b, strong: e.p < 0.05 }, { v: e.p, p: true }]) })),
        note: t('Quanto cada parte da trajetória muda quando a característica sobe uma unidade.', 'How much each part of the trajectory changes when the characteristic goes up one unit.'),
      }] : []),
      { title: t('As pessoas diferem entre si?', 'Do people differ from each other?'), corner: t('Parte', 'Part'), columns: [t('Desvio-padrão', 'Standard deviation'), t('Valor-p da variação', 'P-value of the variation')], rows: r.parts.map((p, i) => ({ head: factor[i], cells: [{ v: p.variance.b > 0 ? Math.sqrt(p.variance.b) : 0 }, { v: p.variance.p, p: true, strong: p.variance.p < 0.05 }] })),
        ...(r.covariates.length ? { note: t('Variação que sobra depois das características.', 'Variation left after the characteristics.') } : {}) },
      fitTable([{ name: r.shape === 'line' ? t('Reta', 'Straight line') : t('Curva', 'Curve'), f: r.fit }], t),
      ...(r.bend ? [{ title: t('A mudança é uma reta ou uma curva?', 'Is the change a straight line or a curve?'), corner: t('Teste', 'Test'), columns: [t('Qui-quadrado', 'Chi-square'), t('Graus de liberdade', 'Degrees of freedom'), pvalue(t)], detail: true, rows: [{ head: t('Ganho da curva sobre a reta', 'Gain of the curve over the line'), cells: [{ v: r.bend.chi2, digits: 2 }, { v: r.bend.df, digits: 0 }, { v: r.bend.p, p: true }] as Cell[] }] }] : []),
    ],
    scatters: [{ title: t('A trajetória média e as médias observadas', 'The average trajectory and the observed means'), whole: r.times.every(Number.isInteger) && r.times.at(-1)! < 9, x: t('Tempo', 'Time'), y: name, points: r.times.map((x, i) => ({ x, y: r.observed[i], name: r.waves[i] })), lines: [{ name: t('Trajetória', 'Trajectory'), points: Array.from({ length: 21 }, (_, i): [number, number] => { const x = (r.times.at(-1)! * i) / 20; return [x, r.parts.reduce((a, p, k) => a + p.mean.b * x ** k, 0)] }) }], xRange: span(r.times), yRange: tall([...r.observed, ...r.expected], r.sd) }],
    advice: [
      r.improper ? t('A solução tem variância negativa, o que não existe. Trate os números como indicação; costuma faltar gente ou haver pouca diferença entre as pessoas.', 'The solution has a negative variance, which cannot exist. Treat the numbers as an indication; there are usually too few people or little difference between them.') : '',
      bad ? t('O ajuste ficou abaixo do recomendado: a trajetória desenhada não descreve bem os dados. Compare a linha com os pontos do gráfico antes de concluir.', 'The fit is below the recommended: the drawn trajectory does not describe the data well. Compare the line with the points of the chart before concluding.') : '',
      r.shape === 'line'
        ? slope.mean.p < 0.05 ? t(`Em média, ${name} muda ${rate} por unidade de tempo.`, `On average, ${name} changes ${rate} per unit of time.`) : t(`Não há evidência de que a média de ${name} mude com o tempo.`, `There is no evidence that the mean of ${name} changes over time.`)
        : bend.mean.p >= 0.05
          ? slope.mean.p < 0.05 ? t(`Em média, ${name} muda ${rate} por unidade de tempo no começo. As trajetórias são curvas, mas em sentidos diferentes de uma pessoa para outra.`, `On average, ${name} changes ${rate} per unit of time at the beginning. The trajectories are curved, but in different directions from one person to another.`)
            : t(`Na média, ${name} não muda. As pessoas é que têm trajetórias curvas e diferentes entre si.`, `On average, ${name} does not change. It is the people who have curved trajectories that differ from each other.`)
        : t(`A mudança não é constante: começa em ${rate} por unidade de tempo e ${Math.sign(bend.mean.b) === Math.sign(slope.mean.b) ? 'acelera' : 'perde força'}.`, `The change is not constant: it starts at ${rate} per unit of time and ${Math.sign(bend.mean.b) === Math.sign(slope.mean.b) ? 'speeds up' : 'loses strength'}.`),
      spread && r.shape === 'line' && !r.covariates.length ? t(`As pessoas mudam em ritmos diferentes: pelo modelo, cerca de ${percent(up ? share : 1 - share, t)} ${up ? 'sobem' : 'descem'}. Procure características que expliquem isso.`, `People change at different rates: according to the model, about ${percent(up ? share : 1 - share, t)} go ${up ? 'up' : 'down'}. Look for characteristics that explain it.`) : '',
      r.link.p < 0.05 && Math.abs(r.link.r) <= 1 ? (r.link.b > 0 ? t('Quem começa mais alto tende a subir mais.', 'Those who start higher tend to rise more.') : t('Quem começa mais alto tende a subir menos.', 'Those who start higher tend to rise less.')) : '',
      ...r.covariates.flatMap((c) => (c.effects[1].p < 0.05 ? [t(`${c.name} está ligada ao ritmo da mudança.`, `${c.name} is linked to the rate of change.`)] : [])),
      start.variance.p >= 0.05 && !r.improper ? t('As pessoas partem de níveis parecidos.', 'People start from similar levels.') : '',
    ].filter(Boolean),
  }
}
const lavaanHead = (title: string, t: T) => `# ${title}; ${t('requer', 'requires')} install.packages("lavaan")\n`
const wrap = (body: string) => `if (requireNamespace("lavaan", quietly = TRUE)) {\n${body}}\n`
export function growthScript(r: Growth, t: T, all: string): string {
  const [T, x] = [r.waves.map((_, i) => `m${i + 1}`), r.covariates.map((_, i) => `x${i + 1}`)]
  const factor = (f: string, k: number) => `${f} =~ ${T.map((m, i) => `${r.times[i] ** k}*${m}`).join(' + ')}`
  const parts = ['i', 's', 'q'].slice(0, r.parts.length)
  const lines = [...parts.map(factor), ...(x.length ? [`${parts.join(' + ')} ~ ${x.join(' + ')}`, ...x.map((v) => `${v} ~ 1`), ...x.flatMap((a, i) => x.slice(0, i).map((b) => `${a} ~~ ${b}`))] : [])]
  return `${lavaanHead(t('Curva de crescimento', 'Growth curve'), t)}d <- setNames(na.omit(${all}[${list2r([...r.waves, ...r.covariates.map((c) => c.name)])}]), ${list2r([...T, ...x])})
${x.map((v) => `d$${v} <- d$${v} - mean(d$${v})\n`).join('')}${wrap(`  m <- lavaan::growth("${lines.join('\n    ')}", d, estimator = "MLR"${x.length ? ', fixed.x = FALSE' : ''})
  print(lavaan::summary(m, fit.measures = TRUE))
`)}`
}

// ------------------------------------------------------------ painel cruzado
export function panelSection(r: Panel, t: T): Section {
  const name = { x: stem(r.x), y: stem(r.y) }
  const main = r.within && !r.within.improper ? r.within : r.classic
  const random = main === r.within
  const step = (e: Effect) => `${r[e.from][e.wave - 1]} → ${r[e.to][e.wave]}`
  const list = (m: PanelModel) => (m.same ? m.effects.filter((e) => e.wave === 1) : m.effects)
  const head = (e: Effect, same: boolean) => (same ? (e.from === e.to ? t(`${name[e.from]} se mantém`, `${name[e.from]} carries over`) : t(`${name[e.from]} → ${name[e.to]} depois`, `${name[e.from]} → later ${name[e.to]}`)) : step(e))
  const table = (m: PanelModel, title: string, detail = false): Table => ({
    title, corner: t('Efeito', 'Effect'), detail, columns: [t('Padronizado', 'Standardized'), t('Coeficiente', 'Coefficient'), t('Erro-padrão', 'Standard error'), pvalue(t)],
    rows: [...list(m)].sort((a, b) => Number(a.from === a.to) - Number(b.from === b.to)).map((e) => ({ head: head(e, m.same), cells: [{ v: e.standard, strong: e.p < 0.05 }, { v: e.b }, { v: e.se }, { v: e.p, p: true }] })),
    note: m.same ? t('Os efeitos se repetem de um momento para o outro, por isso aparece um só de cada. O padronizado é o do primeiro intervalo.', 'The effects repeat from one moment to the next, so only one of each is shown. The standardized one is that of the first interval.') : t('Cada efeito vai de um momento para o seguinte.', 'Each effect goes from one moment to the next.'),
  })
  const crossed = list(main).filter((e) => e.from !== e.to)
  const sig = (from: 'x' | 'y') => crossed.some((e) => e.from === from && e.p < 0.05)
  const [xy, yx] = [sig('x'), sig('y')]
  const models = [...(r.within ? [{ name: t('Separando as pessoas', 'Separating people'), f: r.within.fit }] : []), { name: t('Painel clássico', 'Classic panel'), f: r.classic.fit }]
  return {
    id: 'panel', group: 'data', title: t(`O que vem antes: ${name.x} ou ${name.y}`, `What comes first: ${name.x} or ${name.y}`),
    lead: `${t(`Vê se ${name.x} em um momento prevê ${name.y} no momento seguinte, e o contrário, descontando o que cada um já era.`, `Sees whether ${name.x} at one moment predicts ${name.y} at the next, and the reverse, discounting what each already was.`)} ${cases(r.n, r.excluded, t)}`,
    criteria: [
      from('hamaker2015', t('Quando as pessoas têm níveis estáveis diferentes, o painel clássico mistura diferença entre pessoas com mudança dentro de cada uma. Separar os dois pede três momentos ou mais.', 'When people have different stable levels, the classic panel mixes differences between people with change within each one. Separating the two takes three moments or more.')),
      from('orth2024', t('Efeito cruzado padronizado: 0,03 é pequeno, 0,07 é médio e 0,12 é grande. São menores que os de costume, porque o nível anterior já foi descontado.', 'Standardized crossed effect: 0.03 is small, 0.07 is medium and 0.12 is large. They are smaller than usual, because the previous level has already been discounted.')),
      fitRule(t), ...smallRule(main.fit, t),
    ],
    tables: [
      table(main, random ? t('O que prevê o quê, dentro de cada pessoa', 'What predicts what, within each person') : t('O que prevê o quê', 'What predicts what')),
      fitTable(models, t),
      ...(r.within ? [table(random ? r.classic : r.within, random ? t('No painel clássico, para comparar', 'In the classic panel, for comparison') : t('Separando as pessoas (solução imprópria)', 'Separating people (improper solution)'), true)] : []),
      ...(main.equality ? [{ title: t('Os efeitos se repetem em todos os intervalos?', 'Do the effects repeat in every interval?'), corner: t('Teste', 'Test'), columns: [t('Qui-quadrado', 'Chi-square'), t('Graus de liberdade', 'Degrees of freedom'), pvalue(t)], detail: true, rows: [{ head: t('Efeitos iguais contra efeitos livres', 'Equal effects against free effects'), cells: [{ v: main.equality.chi2, digits: 2 }, { v: main.equality.df, digits: 0 }, { v: main.equality.p, p: true }] as Cell[] }] }] : []),
    ],
    scatters: (['x', 'y'] as const).map((k) => ({ title: t(`Média de ${name[k]} em cada momento`, `Mean of ${name[k]} at each moment`), whole: true, x: t('Momento', 'Moment'), y: name[k], points: r.means[k].map((y, i) => ({ x: i + 1, y, name: r[k][i] })), lines: [{ name: name[k], points: r.means[k].map((y, i): [number, number] => [i + 1, y]) }], xRange: [0.7, r.x.length + 0.3] as [number, number], yRange: tall(r.means[k], r.sd[k]) })),
    advice: [
      xy && yx ? t(`${name.x} e ${name.y} se influenciam nos dois sentidos.`, `${name.x} and ${name.y} influence each other in both directions.`)
        : xy ? t(`${name.x} vem antes: prevê a mudança em ${name.y}. No sentido contrário, não há evidência.`, `${name.x} comes first: it predicts the change in ${name.y}. In the opposite direction, there is no evidence.`)
          : yx ? t(`${name.y} vem antes: prevê a mudança em ${name.x}. No sentido contrário, não há evidência.`, `${name.y} comes first: it predicts the change in ${name.x}. In the opposite direction, there is no evidence.`)
            : t('Não há evidência de efeito em nenhum dos dois sentidos.', 'There is no evidence of an effect in either direction.'),
      t('Vir antes no tempo apoia uma causa, mas não a prova: outra coisa que muda junto pode explicar os dois.', 'Coming earlier in time supports a cause, but does not prove it: something else that changes along with them may explain both.'),
      r.x.length === 2 ? t('Com só dois momentos, não dá para separar o nível estável de cada pessoa. Diga isso como limitação.', 'With only two moments, the stable level of each person cannot be separated. State this as a limitation.') : '',
      r.within?.improper ? t('O modelo que separa as pessoas deu uma solução imprópria. Aparece o clássico, que é mais frágil: relate as duas coisas.', 'The model that separates people gave an improper solution. The classic one is shown, which is weaker: report both things.') : r.x.length > 2 && !r.within ? t('O modelo que separa as pessoas não chegou a uma solução. Aparece só o clássico, que é mais frágil.', 'The model that separates people did not reach a solution. Only the classic one is shown, which is weaker.') : '',
      main.fit.df && !fits(main.fit) ? t('O ajuste ficou abaixo do recomendado. Trate os efeitos com cautela.', 'The fit is below the recommended. Treat the effects with caution.') : '',
    ].filter(Boolean),
  }
}
export function panelScript(r: Panel, t: T, all: string): string {
  const T = r.x.length
  const random = !!r.within && !r.within.improper
  const m = random ? r.within! : r.classic
  const v = (k: string, i: number) => `${random ? 'w' : ''}${k}${i + 1}`
  const each = <X>(f: (i: number) => X) => Array.from({ length: T }, (_, i) => f(i))
  const lines = [
    ...(random ? [`RIx =~ ${each((i) => `1*x${i + 1}`).join(' + ')}`, `RIy =~ ${each((i) => `1*y${i + 1}`).join(' + ')}`, 'RIx ~~ RIx + RIy', 'RIy ~~ RIy', ...['x', 'y'].flatMap((k) => each((i) => `w${k}${i + 1} =~ 1*${k}${i + 1}; ${k}${i + 1} ~~ 0*${k}${i + 1}`))] : []),
    ...each((i) => `${v('x', i)} ~~ ${v('x', i)} + ${v('y', i)}; ${v('y', i)} ~~ ${v('y', i)}`),
    ...each((i) => i).slice(1).flatMap((i) => ['x', 'y'].map((to) => `${v(to, i)} ~ ${['x', 'y'].map((a) => `${m.same ? `${a}${to}*` : ''}${v(a, i - 1)}`).join(' + ')}`)),
  ]
  return `${lavaanHead(t('Painel cruzado', 'Cross-lagged panel'), t)}d <- setNames(na.omit(${all}[${list2r([...r.x, ...r.y])}]), ${list2r([...each((i) => `x${i + 1}`), ...each((i) => `y${i + 1}`)])})
${wrap(`  m <- lavaan::lavaan("${lines.join('\n    ')}", d, estimator = "MLR", fixed.x = FALSE, meanstructure = TRUE, int.ov.free = TRUE, int.lv.free = FALSE)
  print(lavaan::summary(m, fit.measures = TRUE, standardized = TRUE))
`)}`
}

// ------------------------------------------------------------ mesma medida no tempo
export function stabilitySection(r: Stability, t: T): Section {
  const names: Record<Level, [string, string]> = {
    configural: [t('1. Mesma forma (configural)', '1. Same form (configural)'), t('as perguntas medem o mesmo conceito em todos os momentos', 'the questions measure the same concept at all moments')],
    metric: [t('2. Mesmas cargas (métrica)', '2. Same loadings (metric)'), t('as perguntas pesam o mesmo: dá para comparar relações', 'the questions weigh the same: relationships can be compared')],
    scalar: [t('3. Mesmos interceptos (escalar)', '3. Same intercepts (scalar)'), t('o ponto de partida é o mesmo: dá para comparar médias', 'the starting point is the same: means can be compared')],
    strict: [t('4. Mesmos resíduos (estrita)', '4. Same residuals (strict)'), t('até o erro de medida é igual', 'even the measurement error is the same')],
  }
  const first = r.steps.findIndex((s) => !holds(s, r.n))
  const reached = first < 0 ? r.steps.length - 1 : first - 1
  const shape = r.steps[0].cfi >= 0.95 && r.steps[0].rmsea <= 0.06
  const few = r.n <= 300
  const moment = (i: number) => t(`Momento ${i + 1}`, `Moment ${i + 1}`)
  const worst = first > 0 ? r.worst.filter((w) => w.level === r.steps[first].level) : []
  return {
    id: 'stability', group: 'data', title: t(`Mesma medida no tempo: ${stem(r.waves[0])}`, `Same measure over time: ${stem(r.waves[0])}`),
    lead: `${t(`Verifica se as ${r.waves[0].length} perguntas querem dizer o mesmo nos ${r.waves.length} momentos. Cada passo exige mais igualdade que o anterior; pare no primeiro que falhar.`, `Checks whether the ${r.waves[0].length} questions mean the same at the ${r.waves.length} moments. Each step requires more equality than the previous one; stop at the first that fails.`)} ${cases(r.n, r.excluded, t)}`,
    criteria: [
      fitRule(t),
      few ? from('chen2007', t('Com até 300 casos, cada passo seguinte se sustenta se o CFI não cair mais que 0,005 e o RMSEA não subir mais que 0,010.', 'With up to 300 cases, each following step holds if the CFI does not drop more than 0.005 and the RMSEA does not rise more than 0.010.'))
        : from('cheung2002', t('Cada passo seguinte se sustenta se o CFI não cair mais que 0,01 em relação ao anterior, e o RMSEA não subir mais que 0,015.', 'Each following step holds if the CFI does not drop more than 0.01 from the previous one, and the RMSEA does not rise more than 0.015.')),
      from('putnick2016', t('Se só uma ou duas perguntas mudam, dá para soltá-las e seguir com invariância parcial, dizendo quais.', 'If only one or two questions change, they can be freed and one can proceed with partial invariance, saying which.')),
    ],
    tables: [
      {
        corner: t('Passo', 'Step'), columns: ['CFI', 'RMSEA', t('Mudança do CFI', 'Change in CFI'), t('Mudança do RMSEA', 'Change in RMSEA'), t('Valor-p da diferença', 'P-value of the difference'), t('Leitura', 'Reading')],
        rows: r.steps.map((s, i) => ({ head: names[s.level][0], cells: [{ v: s.cfi }, { v: s.rmsea }, { v: s.change?.cfi ?? null }, { v: s.change?.rmsea ?? null }, { v: s.change && Number.isFinite(s.change.p) ? s.change.p : null, p: true },
          i > reached ? { v: i === reached + 1 ? t('não se sustenta', 'does not hold') : t('não se aplica', 'not applicable'), ...(i === reached + 1 ? { status: 'warn' as const } : {}), tag: ' ' } : shape ? { v: names[s.level][1], status: 'ok' as const, tag: ' ' } : { v: i ? t('depende do passo 1', 'depends on step 1') : t('ajuste abaixo do recomendado', 'fit below the recommended'), ...(i ? {} : { status: 'warn' as const }), tag: ' ' }] })),
        note: t('A mesma pergunta em momentos diferentes tem os resíduos ligados. Só entram as pessoas com todos os momentos.', 'The same question at different moments has linked residuals. Only people with all moments are included.'),
      },
      ...(shape && reached >= 2 ? [{
        title: t('A média do conceito mudou?', 'Did the mean of the concept change?'), corner: t('Em relação ao momento 1', 'Compared with moment 1'), columns: [t('Mudança, em desvios-padrão', 'Change, in standard deviations'), pvalue(t), t('Correlação com o momento 1', 'Correlation with moment 1')],
        rows: r.means.map((m, i) => ({ head: moment(i + 1), cells: [{ v: m.b, strong: m.p < 0.05 }, { v: m.p, p: true }, { v: r.correlations[i] }] as Cell[] })),
        note: t('Mudança do conceito em si, já sem o erro das perguntas.', 'Change of the concept itself, already without the error of the questions.'),
      }] : []),
      ...(worst.length ? [{
        title: t('Perguntas que mais mudam de sentido', 'Questions that change meaning the most'), corner: t('Pergunta', 'Question'), columns: [t('Melhora do qui-quadrado', 'Chi-square improvement')],
        rows: worst.map((w) => ({ head: r.waves.map((v) => v[w.item]).join(' / '), cells: [{ v: w.index, digits: 2 }] })), note: t('Quanto o ajuste melhora ao deixar só essa pergunta livre.', 'How much the fit improves by leaving only this question free.'),
      }] : []),
      { title: t('Como as perguntas foram emparelhadas', 'How the questions were paired'), corner: t('Pergunta', 'Question'), columns: r.waves.map((_, i) => moment(i)), detail: true, rows: r.waves[0].map((_, i) => ({ head: `${i + 1}`, cells: r.waves.map((w) => ({ v: w[i] })) })) },
    ],
    advice: [
      !shape ? t('Mesmo sem exigir igualdade, o ajuste fica abaixo do recomendado. Reveja as perguntas antes de comparar momentos.', 'Even without requiring equality, the fit is below the recommended. Review the questions before comparing moments.')
        : reached >= 2 ? t('Pode comparar relações e médias entre os momentos.', 'You can compare relationships and means between the moments.')
          : reached === 1 ? t('Pode comparar relações, mas não médias: alguma pergunta mudou de ponto de partida.', 'You can compare relationships, but not means: some question changed its starting point.')
            : t('Não compare os momentos: as perguntas não pesam o mesmo em todos.', 'Do not compare the moments: the questions do not weigh the same in all of them.'),
      ...(shape && reached >= 2 ? r.means.flatMap((m, i) => (m.p < 0.05 ? [t(`No momento ${i + 2}, o conceito está ${num(Math.abs(m.b), t)} desvio-padrão ${m.b > 0 ? 'acima' : 'abaixo'} do primeiro.`, `At moment ${i + 2}, the concept is ${num(Math.abs(m.b), t)} standard deviations ${m.b > 0 ? 'above' : 'below'} the first.`)] : [])) : []),
    ],
  }
}
export function stabilityScript(r: Stability, t: T, all: string): string {
  const k = r.waves[0].length
  const col = (w: number, i: number) => `m${w + 1}q${i + 1}`
  return `${lavaanHead(t('Mesma medida no tempo', 'Same measure over time'), t)}d <- setNames(na.omit(${all}[${list2r(r.waves.flat())}]), ${list2r(r.waves.flatMap((w, j) => w.map((_, i) => col(j, i))))})
${wrap(`  passo <- function(n) {
    igual <- function(p, i, quando) if (n >= quando) paste0(p, i, "*") else ""
    l <- c()
    for (w in 1:${r.waves.length}) {
      q <- paste0("m", w, "q", 1:${k})
      l <- c(l, paste0("F", w, " =~ ", q[1], " + ", paste0(sapply(2:${k}, function(i) igual("c", i, 1)), q[-1], collapse = " + ")),
        paste0(q, " ~ ", sapply(1:${k}, function(i) igual("i", i, 2)), "1"), paste0(q, " ~~ ", sapply(1:${k}, function(i) igual("v", i, 3)), q))
      if (w > 1) for (u in 1:(w - 1)) l <- c(l, paste0(q, " ~~ m", u, "q", 1:${k}))
      if (n >= 2 && w > 1) l <- c(l, paste0("F", w, " ~ 1"))
    }
    lavaan::cfa(paste(l, collapse = "\\n"), d, estimator = "MLR", meanstructure = TRUE)
  }
  m <- lapply(0:3, passo)
  print(sapply(m, lavaan::fitMeasures, c("chisq", "df", "cfi.robust", "rmsea.robust")))
  print(lavaan::lavTestLRT(m[[1]], m[[2]], m[[3]], m[[4]]))
`)}`
}
