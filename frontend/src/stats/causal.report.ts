import type { T } from '../i18n.ts'
import type { Cell, Section } from '../report/types.ts'
import type { Balance, Causal, Did, Effect } from './causal.ts'
import { list2r, text2r, tick } from './columns.ts'
import { cases, from, num, percent, pvalue, range95 } from './text.ts'

const line = (e: Effect, strong = false): Cell[] => [{ v: e.b, strong: strong && e.p < 0.05 }, { v: e.se }, { v: e.p, p: true }, { v: e.low }, { v: e.high }]
const lineColumns = (t: T) => [t('Diferença', 'Difference'), t('Erro-padrão', 'Standard error'), pvalue(t), ...range95(t)]
const label = (b: { name: string; level?: string }) => (b.level ? `${b.name}: ${b.level}` : b.name)

export function causalSection(r: Causal, t: T): Section {
  const off = r.balance.filter((b) => Math.abs(b.gapAfter) >= 0.1)
  const m = r.matched
  const sig = m.p < 0.05
  const flips = r.raw.p < 0.05 !== sig || Math.sign(r.raw.b) !== Math.sign(m.b)
  const h = r.hidden
  const weak = r.adjusted.p < 0.05 && h.benchmarks.some((k) => Math.sign(k.left) !== Math.sign(r.adjusted.b))
  const share = r.pairs / r.n[0]
  const gap = (v: number): Cell => ({ v, digits: 2, status: Math.abs(v) < 0.1 ? 'ok' : 'warn' })
  return {
    id: 'causal', group: 'data', title: t(`Pessoas parecidas: ${r.outcome}`, `Similar people: ${r.outcome}`),
    lead: `${t(`Compara ${r.outcome} entre “${r.treated}” e “${r.control}” só com pessoas parecidas nas características escolhidas: ${r.pairs} pares.`, `Compares ${r.outcome} between “${r.treated}” and “${r.control}” only with people who are similar on the chosen characteristics: ${r.pairs} pairs.`)} ${cases(r.n[0] + r.n[1], r.excluded, t)}`,
    criteria: [
      from('austin2009', t('Diferença padronizada abaixo de 0,10: os dois lados estão parecidos naquela característica.', 'Standardized difference below 0.10: the two sides are alike on that characteristic.')),
      from('austin2011', t('Só viram par pessoas com chance de participar bem próxima: até 0,2 desvio-padrão.', 'Only people with a very close chance of participating become a pair: up to 0.2 standard deviations.')),
      from('cinelli2020', t('Valor de robustez: quanto algo que você não mediu precisaria explicar, tanto da participação quanto do resultado, para zerar o efeito. Perto de zero, o resultado é frágil.', 'Robustness value: how much something you did not measure would need to explain, of both the participation and the outcome, to bring the effect to zero. Close to zero, the result is fragile.')),
    ],
    tables: [
      {
        title: t('A diferença se mantém entre pessoas parecidas?', 'Does the difference hold between similar people?'), corner: t('Comparação', 'Comparison'), columns: lineColumns(t),
        rows: [{ head: t('Entre pessoas parecidas (pares)', 'Between similar people (pairs)'), cells: line(m, true) }, { head: t('Todos, descontando as características', 'Everyone, discounting the characteristics'), cells: line(r.adjusted) }, { head: t('Todos, sem descontar nada', 'Everyone, discounting nothing'), cells: line(r.raw) }],
        note: t(`Diferença: ${r.outcome} em “${r.treated}” menos “${r.control}”. A primeira linha é a que se relata. Erros-padrão robustos. Quando várias pessoas têm a mesma chance de participar, outro programa pode formar outros pares.`, `Difference: ${r.outcome} in “${r.treated}” minus “${r.control}”. The first row is the one to report. Robust standard errors. When several people have the same chance of participating, another program may form other pairs.`),
      },
      {
        title: t('Os dois lados ficaram parecidos?', 'Did the two sides become alike?'), corner: t('Característica', 'Characteristic'), columns: [t('Diferença antes', 'Difference before'), t('Diferença depois', 'Difference after'), t(`Média em “${r.treated}”`, `Mean in “${r.treated}”`), t(`Média em “${r.control}”, antes`, `Mean in “${r.control}”, before`), t(`Média em “${r.control}”, depois`, `Mean in “${r.control}”, after`)],
        rows: r.balance.map((b: Balance) => ({ head: label(b), cells: [{ v: b.gapBefore, digits: 2 }, gap(b.gapAfter), { v: b.treated }, { v: b.before }, { v: b.after }] })),
        note: t('Diferenças em desvios-padrão. Em categorias, a média é a parte das pessoas naquela resposta.', 'Differences in standard deviations. In categories, the mean is the share of people with that answer.'),
      },
      {
        title: t('E se faltou medir alguma coisa?', 'What if something was not measured?'), corner: t('Medida', 'Measure'), columns: [t('Valor', 'Value')],
        rows: [{ head: t('Valor de robustez: para zerar o efeito', 'Robustness value: to bring the effect to zero'), cells: [{ v: percent(h.value, t, 1) }] }, { head: t('Para o efeito deixar de ser significativo', 'For the effect to stop being significant'), cells: [{ v: h.significant ? percent(h.significant, t, 1) : t('já não é', 'already not') }] }],
        note: t('Calculado na comparação com todos, descontando as características.', 'Computed in the comparison with everyone, discounting the characteristics.'),
      },
      ...(h.benchmarks.length ? [{
        title: t('E se fosse algo tão forte quanto uma característica medida?', 'What if it were as strong as a measured characteristic?'), corner: t('Tão forte quanto', 'As strong as'), columns: [t('O efeito cairia para', 'The effect would drop to'), t('Explica da participação', 'Explains of the participation'), t('Explica do resultado', 'Explains of the outcome')], detail: true,
        rows: h.benchmarks.map((k) => ({ head: label(k), cells: [{ v: Number.isFinite(k.left) ? k.left : null, strong: Math.sign(k.left) !== Math.sign(r.adjusted.b) }, { v: percent(k.treatment, t, 1) }, { v: percent(k.outcome, t, 1) }] as Cell[] })),
        note: t(`O efeito atual nessa conta é ${num(r.adjusted.b, t, 3)}. Aparecem as características que mais o mudariam.`, `The current effect in this computation is ${num(r.adjusted.b, t, 3)}. The characteristics that would change it most are shown.`),
      }] : []),
    ],
    advice: [
      off.length ? t(`Ainda há diferença entre os lados em ${off.map(label).join(', ')}. O cálculo desconta o que sobrou, mas diga isso no trabalho.`, `There is still a difference between the sides on ${off.map(label).join(', ')}. The computation discounts what is left, but say so in the paper.`) : t('Os dois lados ficaram parecidos em todas as características.', 'The two sides became alike on all characteristics.'),
      sig ? t(`Entre pessoas parecidas, “${r.treated}” tem ${r.outcome} ${num(Math.abs(m.b), t)} ${m.b > 0 ? 'maior' : 'menor'}.`, `Between similar people, “${r.treated}” has ${r.outcome} ${num(Math.abs(m.b), t)} ${m.b > 0 ? 'higher' : 'lower'}.`) : t('Entre pessoas parecidas, não há evidência de diferença.', 'Between similar people, there is no evidence of a difference.'),
      flips ? t('Sem parear, a conclusão seria outra: parte da diferença vinha de quem participou, e não da participação.', 'Without matching, the conclusion would be another: part of the difference came from who participated, not from the participation.') : '',
      share < 0.8 ? t(`Só ${percent(share, t)} de “${r.treated}” encontrou par. O resultado vale para essas pessoas, e não para todas.`, `Only ${percent(share, t)} of “${r.treated}” found a pair. The result holds for these people, not for all of them.`) : '',
      weak ? t('O efeito mudaria de sinal se faltasse medir algo tão forte quanto uma das características. Trate-o como frágil.', 'The effect would change sign if something as strong as one of the characteristics had not been measured. Treat it as fragile.') : '',
      t('Isto só vale como causa se as características escolhidas são as que importam e vieram antes da participação.', 'This only stands as a cause if the chosen characteristics are the ones that matter and came before the participation.'),
    ].filter(Boolean),
  }
}
const cut = (r: { treatment: string; treated: string }) => `as.integer(as.character(d[[${text2r(r.treatment)}]]) == ${text2r(r.treated)})`
export function causalScript(r: Causal, t: T, all: string): string {
  const names = r.covariates
  const texts = [...new Set(r.balance.filter((b) => b.level).map((b) => b.name))]
  const right = names.map(tick).join(' + ')
  return `# ${t('Pessoas parecidas; requer', 'Similar people; requires')} install.packages(c("MatchIt", "sandwich", "sensemakr"))
d <- na.omit(${all}[${list2r([r.outcome, r.treatment, ...names])}])
${texts.map((v) => `d[[${text2r(v)}]] <- factor(d[[${text2r(v)}]])\n`).join('')}d$.p <- ${cut(r)}
if (requireNamespace("MatchIt", quietly = TRUE)) {
  m <- MatchIt::matchit(.p ~ ${right}, d, distance = "glm", link = "linear.logit", caliper = 0.2)
  print(summary(m))
  # ${t('Quando há pessoas com a mesma chance de participar, o MatchIt pode formar outros pares, igualmente bons.', 'When there are people with the same chance of participating, MatchIt may form other pairs, equally good.')}
  e <- MatchIt::match.data(m)
  f <- lm(${tick(r.outcome)} ~ .p + ${right}, e)
  print(coef(f)[[".p"]])
  if (requireNamespace("sandwich", quietly = TRUE)) print(sqrt(sandwich::vcovCL(f, e$subclass)[".p", ".p"]))
}
g <- lm(${tick(r.outcome)} ~ .p + ${right}, d)
if (requireNamespace("sensemakr", quietly = TRUE)) print(sensemakr::sensemakr(g, ".p"))
`
}

export function didSection(r: Did, t: T): Section {
  const e = r.effect
  const sig = e.p < 0.05
  const pre = r.parallel
  const apart = !!pre && pre.p < 0.05
  const last = r.before.at(-1)!
  const all = r.means.flatMap((m) => [m.treated, m.control])
  const [low, high] = [Math.min(...all), Math.max(...all)]
  // O gráfico cobre pelo menos um desvio-padrão, para não exagerar diferenças pequenas.
  const unit = r.size ? Math.abs(e.b / r.size) : 0
  const pad = Math.max((high - low || 1) * 0.15, (unit - (high - low)) / 2)
  const x = (i: number) => i + 1
  const start = r.before.length - 1
  // O caminho de quem participou se tivesse mudado como os outros.
  const would = r.means.slice(start).map((m, i): [number, number] => [x(start + i), r.means[start].treated + m.control - r.means[start].control])
  return {
    id: 'did', group: 'data', title: t(`Quem mudou mais: ${r.after[0]}`, `Who changed more: ${r.after[0]}`),
    lead: `${t(`Compara a mudança de “${r.treated}” com a de “${r.control}” no mesmo período. O que mudou para todos sai da conta.`, `Compares the change in “${r.treated}” with that in “${r.control}” over the same period. What changed for everyone is taken out.`)} ${cases(r.n[0] + r.n[1], r.excluded, t)}`,
    criteria: [
      from('angrist2009', t('A comparação supõe que, sem a mudança, os dois grupos andariam em paralelo. Com dois ou mais momentos antes, dá para ver se era assim.', 'The comparison assumes that, without the change, the two groups would move in parallel. With two or more moments before, one can see whether that was so.')),
      from('bertrand2004', t('Se a mudança foi feita por turma, escola ou cidade, e não pessoa por pessoa, o erro-padrão daqui sai menor do que deveria.', 'If the change was made by class, school or city, and not person by person, the standard error here comes out smaller than it should.')),
    ],
    tables: [
      {
        title: t('Quanto cada grupo mudou?', 'How much did each group change?'), corner: t('Grupo', 'Group'), columns: [t('Pessoas', 'People'), ...r.means.map((m) => m.name), t('Mudança', 'Change')],
        rows: ([['treated', r.treated, 0], ['control', r.control, 1]] as const).map(([k, name, i]) => ({ head: name, cells: [{ v: r.n[i], digits: 0 }, ...r.means.map((m) => ({ v: m[k] })), { v: r.change[k], strong: true }] })),
        ...(r.before.length > 1 || r.after.length > 1 ? { note: t('Mudança: média dos momentos depois menos a média dos momentos antes.', 'Change: mean of the moments after minus the mean of the moments before.') } : {}),
      },
      {
        title: t('Qual é o efeito?', 'What is the effect?'), corner: t('Medida', 'Measure'), columns: [...lineColumns(t), t('Em desvios-padrão', 'In standard deviations')],
        rows: [{ head: t('Diferença entre as mudanças', 'Difference between the changes'), cells: [...line(e, true), { v: r.size, digits: 2 }] }],
        ...(r.covariates.length ? { note: t(`Descontando ${r.covariates.join(', ')}. Erro-padrão robusto (HC3).`, `Discounting ${r.covariates.join(', ')}. Robust standard error (HC3).`) } : { note: t('Erro-padrão robusto (HC3).', 'Robust standard error (HC3).') }),
      },
      ...(r.path.length > 2 ? [{
        title: t('Como a diferença evoluiu?', 'How did the difference evolve?'), corner: t('Momento', 'Moment'), columns: lineColumns(t),
        rows: r.path.map((p) => ({ head: p.name === last ? t(`${p.name} (ponto de comparação)`, `${p.name} (reference point)`) : p.name, cells: p.name === last ? [{ v: 0 }, { v: null }, { v: null }, { v: null }, { v: null }] as Cell[] : line(p, true) })),
        note: t(`Diferença entre os grupos em cada momento, em relação à que havia em ${last}. Antes da mudança, o esperado é ficar perto de zero.${pre ? ` Teste conjunto dos momentos antes: valor-p ${num(pre.p, t, 3)}.` : ''}`, `Difference between the groups at each moment, relative to the one at ${last}. Before the change, it is expected to stay close to zero.${pre ? ` Joint test of the moments before: p-value ${num(pre.p, t, 3)}.` : ''}`),
      }] : []),
    ],
    scatters: [{
      title: t('A trajetória dos dois grupos', 'The trajectory of the two groups'), whole: true, distinct: true, x: t(`Momento (1 = ${r.before[0]})`, `Moment (1 = ${r.before[0]})`), y: t('Média', 'Mean'), points: [],
      lines: [{ name: r.treated, points: r.means.map((m, i): [number, number] => [x(i), m.treated]) }, { name: r.control, points: r.means.map((m, i): [number, number] => [x(i), m.control]) }, { name: t(`${r.treated}, se mudasse como os outros`, `${r.treated}, had it changed like the others`), points: would }],
      xRange: [0.7, r.means.length + 0.3], yRange: [Math.min(low, ...would.map((w) => w[1])) - pad, Math.max(high, ...would.map((w) => w[1])) + pad],
    }],
    advice: [
      sig ? t(`“${r.treated}” mudou ${num(Math.abs(e.b), t)} ${e.b > 0 ? 'a mais' : 'a menos'} que “${r.control}”.`, `“${r.treated}” changed ${num(Math.abs(e.b), t)} ${e.b > 0 ? 'more' : 'less'} than “${r.control}”.`) : t('Não há evidência de que os grupos mudaram de forma diferente.', 'There is no evidence that the groups changed differently.'),
      pre ? apart ? t('Os grupos já se afastavam antes da mudança. O efeito pode ser só a continuação disso: não o trate como causa.', 'The groups were already moving apart before the change. The effect may be just the continuation of that: do not treat it as a cause.') : t('Antes da mudança, não há sinal de que os grupos andassem separados. Isso apoia a comparação, sem provar.', 'Before the change, there is no sign that the groups were moving apart. This supports the comparison, without proving it.')
        : t('Com um só momento antes, não dá para ver se os grupos já andavam em paralelo. Diga isso como limitação.', 'With a single moment before, one cannot see whether the groups already moved in parallel. State this as a limitation.'),
    ],
  }
}
export function didScript(r: Did, t: T, all: string): string {
  const [b, a] = [list2r(r.before), list2r(r.after)]
  const right = ['.g', ...r.covariates.map(tick)].join(' + ')
  return `# ${t('Diferenças em diferenças; erro-padrão robusto requer', 'Difference in differences; robust standard error requires')} install.packages("sandwich")
d <- na.omit(${all}[${list2r([...r.before, ...r.after, r.treatment, ...r.covariates])}])
d$.g <- ${cut(r)}
d$.dif <- rowMeans(d[${a}]) - rowMeans(d[${b}])
m <- lm(.dif ~ ${right}, d)
print(tapply(d$.dif, d$.g, mean)); print(coef(m)[[".g"]])
if (requireNamespace("sandwich", quietly = TRUE)) print(sqrt(sandwich::vcovHC(m)[".g", ".g"]))
${r.path.length > 2 ? `for (k in ${list2r([...r.before.slice(0, -1), ...r.after])}) cat(k, coef(lm(d[[k]] - d[[${text2r(r.before.at(-1)!)}]] ~ ${right}, d))[[2]], "\\n")\n` : ''}`
}
