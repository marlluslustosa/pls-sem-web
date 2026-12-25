import type { T } from '../i18n.ts'
import type { Cell, Section } from '../report/types.ts'
import { list2r, text2r, tick } from './columns.ts'
import { MAX_TYPES, type Items, type Types } from './latent.ts'
import { cases, from, mark, percent, pvalue } from './text.ts'

const letter = (i: number) => String.fromCharCode(65 + i)
const typeName = (i: number, t: T) => t(`Tipo ${letter(i)}`, `Type ${letter(i)}`)

/** As duas marcas mais fortes de cada tipo, em palavras. */
function portrait(r: Types, i: number, t: T): string {
  const own = r.types[i]
  if (own.gaps) {
    if (own.gaps.every((v) => v >= 0.3)) return t('acima da média em tudo', 'above the mean on everything')
    if (own.gaps.every((v) => v <= -0.3)) return t('abaixo da média em tudo', 'below the mean on everything')
    const top = own.gaps.map((v, j) => ({ v, j })).filter((g) => Math.abs(g.v) >= 0.3).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 2)
    if (!top.length) return t('perto da média em tudo', 'close to the mean on everything')
    return top.map(({ v, j }) => `${r.names[j]} ${v > 0 ? t('acima da média', 'above the mean') : t('abaixo da média', 'below the mean')}`).join('; ')
  }
  // Nas categorias: a resposta que mais foge da do conjunto.
  const overall = (j: number, c: number) => r.types.reduce((s, g) => s + g.share * g.answers![j][c], 0)
  const top = own.answers!.flatMap((a, j) => a.map((p, c) => ({ j, c, p, gap: p - overall(j, c) }))).filter((x) => x.gap >= 0.1).sort((a, b) => b.gap - a.gap)
  const seen = new Set<number>()
  const two = top.filter((x) => !seen.has(x.j) && seen.add(x.j)).slice(0, 2)
  if (!two.length) return t('perto do conjunto em tudo', 'close to the whole on everything')
  return two.map(({ j, c, p }) => `${r.names[j]}: “${r.levels![j][c]}” ${t('em', 'in')} ${percent(p, t)}`).join('; ')
}

export function typesSection(r: Types, t: T): Section {
  const one = r.chosen === 1
  const bic = r.fits.reduce((a, f) => (f.bic < a.bic ? f : a))
  const edge = r.automatic && r.chosen === MAX_TYPES
  const small = r.types.filter((g) => g.share < 0.05).length
  const unsure = r.certainty.map((v, i) => ({ v, i })).filter((c) => c.v < 0.8)
  const names = r.types.map((_, i) => typeName(i, t))
  return {
    id: 'types', group: 'data', title: t(`Tipos de pessoas: ${r.names.length} perguntas`, `Types of people: ${r.names.length} questions`),
    lead: `${one ? t('Os dados não pedem mais de um tipo de pessoa.', 'The data do not call for more than one type of person.') : t(`Separa as pessoas em ${r.chosen} tipos, pelo jeito de responder.`, `Splits the people into ${r.chosen} types, by the way they answer.`)} ${cases(r.n, r.excluded, t)}`,
    criteria: [
      from('nylund2007', t('Quantos tipos: o número com o menor BIC. O BIC premia o ajuste e cobra por cada tipo a mais.', 'How many types: the number with the lowest BIC. The BIC rewards fit and charges for each extra type.')),
      r.levels ? from('linzer2011', t('Categorias: classes latentes. Dentro de um tipo, uma resposta não depende da outra.', 'Categories: latent classes. Within a type, one answer does not depend on another.'))
        : from('scrucca2016', t('Números: perfis latentes. Dentro de um tipo, uma pergunta não depende da outra.', 'Numbers: latent profiles. Within a type, one question does not depend on another.')),
    ],
    tables: [
      ...(one ? [] : [{
        title: t('Quem são os tipos?', 'Who are the types?'), corner: t('Tipo', 'Type'), columns: [t('Parte das pessoas', 'Share of people'), t('Pessoas', 'People'), t('Certeza média', 'Mean certainty'), t('O que mais marca', 'What marks it most')],
        rows: r.types.map((g, i) => ({ head: names[i], cells: [{ v: percent(g.share, t) }, { v: g.n, digits: 0 }, { v: percent(r.certainty[i], t) }, { v: portrait(r, i, t) }] as Cell[] })),
        note: t('Certeza média: a chance, segundo o modelo, de cada pessoa ser mesmo do tipo em que ficou.', 'Mean certainty: the chance, according to the model, that each person really is of the type assigned.'),
      }, r.levels ? {
        title: t('Como cada tipo responde?', 'How does each type answer?'), corner: t('Resposta', 'Answer'), columns: names,
        rows: r.names.flatMap((name, j) => r.levels![j].map((level, c) => ({ head: `${name}: ${level}`, cells: r.types.map((g) => ({ v: percent(g.answers![j][c], t), strong: g.answers![j][c] >= 0.7 })) })).slice(r.levels![j].length === 2 ? 1 : 0)),
        note: t('Parte das pessoas do tipo que dá cada resposta. Em negrito, 70% ou mais. Nas perguntas de duas respostas aparece só uma: a outra é o que falta para 100%.', 'Share of the people of the type who give each answer. In bold, 70% or more. For questions with two answers only one appears: the other is what is missing to 100%.'),
      } : {
        title: t('Como cada tipo responde?', 'How does each type answer?'), corner: t('Pergunta', 'Question'), columns: names,
        rows: r.names.map((name, j) => ({ head: name, cells: r.types.map((g) => ({ v: g.means![j], strong: Math.abs(g.gaps![j]) >= 0.5 })) })),
        note: t('Média de cada tipo. Em negrito, a meio desvio-padrão ou mais da média de todos.', 'Mean of each type. In bold, half a standard deviation or more from the mean of everyone.'),
      }]),
      {
        title: t('Quantos tipos existem?', 'How many types are there?'), corner: t('Tipos', 'Types'), detail: !one, columns: ['BIC', 'AIC', t('Log-verossimilhança', 'Log-likelihood'), t('Entropia', 'Entropy'), t('Menor tipo', 'Smallest type')],
        rows: r.fits.map((f) => ({ head: String(f.k), cells: [{ v: f.bic, digits: 1, strong: f === bic }, { v: f.aic, digits: 1 }, { v: f.logLik, digits: 1 }, { v: f.entropy, digits: 2 }, { v: percent(f.smallest, t) }] })),
        note: t('Em negrito, o menor BIC. Entropia perto de 1: os tipos ficam bem separados.', 'In bold, the lowest BIC. Entropy close to 1: the types are well separated.'),
      },
    ],
    ...(one || r.levels ? {} : {
      scatters: [{
        title: t('O perfil de cada tipo', 'The profile of each type'), whole: true, distinct: true, zero: true, x: t(`Pergunta (1 = ${r.names[0]})`, `Question (1 = ${r.names[0]})`), y: t('Distância da média (desvios-padrão)', 'Distance from the mean (standard deviations)'), points: [],
        lines: r.types.map((g, i) => ({ name: names[i], points: g.gaps!.map((v, j): [number, number] => [j + 1, v]) })),
        xRange: [0.7, r.names.length + 0.3] as [number, number],
        yRange: [Math.min(-1, ...r.types.flatMap((g) => g.gaps!)) - 0.2, Math.max(1, ...r.types.flatMap((g) => g.gaps!)) + 0.2] as [number, number],
      }],
    }),
    ...(one ? {} : { segment: 'types' as const }),
    advice: [
      one ? t('As pessoas variam, mas sem formar tipos separados. Analise todas juntas.', 'People vary, but without forming separate types. Analyse everyone together.')
        : t('Dê um nome a cada tipo pelo que mais o marca. O nome é uma interpretação sua, e não um resultado.', 'Name each type by what marks it most. The name is your interpretation, not a result.'),
      !one && !r.automatic && bic.k !== r.chosen ? t(`Você pediu ${r.chosen} tipos, mas o menor BIC é o de ${bic.k}. Explique a escolha no trabalho.`, `You asked for ${r.chosen} types, but the lowest BIC is that of ${bic.k}. Explain the choice in the paper.`) : '',
      edge ? t(`O BIC ainda caía em ${MAX_TYPES}, o máximo testado. Pode ser variação contínua, e não tipos: prefira poucos tipos que façam sentido.`, `The BIC was still falling at ${MAX_TYPES}, the maximum tested. It may be continuous variation, not types: prefer a few types that make sense.`) : '',
      !one && r.repeated < 2 ? t('Só uma partida chegou a esta solução. Aumente as partidas em Mais opções e calcule de novo.', 'Only one start reached this solution. Increase the starts in More options and calculate again.') : '',
      small ? t('Há tipo com menos de 5% das pessoas. Pode não aparecer em outra amostra.', 'There is a type with fewer than 5% of the people. It may not appear in another sample.') : '',
      unsure.length && !one ? t(`Nem sempre dá para dizer quem é de ${unsure.map((u) => names[u.i]).join(', ')}: a certeza média fica abaixo de 80%. Cuidado ao usar o tipo como coluna.`, `One cannot always tell who is in ${unsure.map((u) => names[u.i]).join(', ')}: the mean certainty is below 80%. Be careful when using the type as a column.`) : '',
      one ? '' : t('Comparar os tipos nas mesmas perguntas que os formaram sempre dá diferença. Compare em outras.', 'Comparing the types on the same questions that formed them always shows a difference. Compare on others.'),
    ].filter(Boolean),
  }
}
export function typesScript(r: Types, t: T, all: string): string {
  const k = Math.max(2, r.chosen)
  return r.levels ? `# ${t('Tipos de pessoas (classes latentes); requer', 'Types of people (latent classes); requires')} install.packages("poLCA")
d <- na.omit(${all}[${list2r(r.names)}])
d[] <- lapply(d, function(x) as.integer(factor(x)))
if (requireNamespace("poLCA", quietly = TRUE)) {
  set.seed(${r.seed})
  for (k in 1:${k}) { m <- poLCA::poLCA(cbind(${r.names.map(tick).join(', ')}) ~ 1, d, nclass = k, nrep = ${Math.min(r.samples, 50)}, maxiter = 5000, tol = 1e-10, verbose = FALSE); cat(k, m$llik, m$bic, "\\n") }
  print(m$P)
}
` : `# ${t('Tipos de pessoas (perfis latentes); requer', 'Types of people (latent profiles); requires')} install.packages("mclust")
d <- na.omit(${all}[${list2r(r.names)}])
if (requireNamespace("mclust", quietly = TRUE)) {
  library(mclust)
  # ${t('No mclust, o BIC tem o sinal trocado: maior é melhor. Ele usa outra partida e pode parar em solução um pouco diferente.', 'In mclust, the BIC has the opposite sign: higher is better. It uses another start and may stop at a slightly different solution.')}
  for (k in 1:${k}) { m <- Mclust(d, G = k, modelNames = ${text2r(r.own ? 'VVI' : 'EEI')}, verbose = FALSE); if (!is.null(m)) cat(k, m$loglik, -m$bic, "\\n") }
  if (!is.null(m)) print(m$parameters$mean)
}
`
}

// ------------------------------------------------------------ teoria de resposta ao item
/** Rótulos da Tabela 2-4 de Baker (2001). */
const strength = (a: number, t: T) => (a <= 0 ? t('ao contrário', 'reversed') : a < 0.35 ? t('muito baixa', 'very low') : a < 0.65 ? t('baixa', 'low') : a < 1.35 ? t('moderada', 'moderate') : a < 1.7 ? t('alta', 'high') : t('muito alta', 'very high'))
export function itemsSection(r: Items, t: T): Section {
  const most = Math.max(...r.items.map((i) => i.b.length))
  const reversed = r.items.filter((i) => i.a <= 0)
  const weak = r.items.filter((i) => i.a > 0 && i.a < 0.65)
  const linked = r.linked.filter((l) => l.value > l.limit)
  const rare = r.items.filter((i) => i.count.some((c) => c < 5))
  const best = r.information.reduce((a, p) => (p[1] > a[1] ? p : a))
  // Faixa em que o teste mede com pelo menos metade da informação máxima.
  const good = r.information.filter((p) => p[1] >= best[1] / 2).map((p) => p[0])
  const [low, high] = [Math.min(...good), Math.max(...good)]
  const where = high < 0.5 ? t('quem tem pouco do que se mede', 'those who have little of what is measured') : low > -0.5 ? t('quem tem muito do que se mede', 'those who have a lot of what is measured') : ''
  return {
    id: 'items', group: 'data', title: t(`Resposta ao item: ${r.items.length} perguntas`, `Item response: ${r.items.length} questions`),
    lead: `${t('Vê quanto cada pergunta separa as pessoas e em que ponto ela mede melhor.', 'Sees how much each question separates people and at which point it measures best.')} ${cases(r.n, r.excluded, t)}`,
    criteria: [
      from('baker2001', t('Discriminação: quanto a pergunta separa as pessoas. Até 0,34, muito baixa; até 0,64, baixa; até 1,34, moderada; até 1,69, alta; acima disso, muito alta.', 'Discrimination: how much the question separates people. Up to 0.34, very low; up to 0.64, low; up to 1.34, moderate; up to 1.69, high; above that, very high.')),
      r.binary ? from('rizopoulos2006', t('Dificuldade: o ponto em que a pessoa tem 50% de chance de dar a resposta maior. Zero é a pessoa média.', 'Difficulty: the point at which the person has a 50% chance of giving the higher answer. Zero is the average person.'))
        : from('samejima1969', t('Limites: o ponto em que a pessoa passa de uma resposta para a seguinte. Zero é a pessoa média.', 'Thresholds: the point at which the person moves from one answer to the next. Zero is the average person.')),
      from('rizopoulos2006', t('Perguntas ligadas demais: resíduo médio acima de 3,5 por combinação de respostas.', 'Questions too closely linked: mean residual above 3.5 per combination of answers.')),
    ],
    tables: [
      {
        title: t('Quanto cada pergunta separa as pessoas?', 'How much does each question separate people?'), corner: t('Pergunta', 'Question'),
        columns: [t('Discriminação', 'Discrimination'), t('Erro-padrão', 'Standard error'), t('Força', 'Strength'), ...(r.binary ? [t('Dificuldade', 'Difficulty')] : Array.from({ length: most }, (_, i) => t(`Limite ${i + 1}`, `Threshold ${i + 1}`)))],
        rows: r.items.map((i) => ({ head: i.name, cells: [{ v: i.a, status: mark(i.a >= 0.65) }, { v: i.se }, { v: strength(i.a, t) }, ...Array.from({ length: most }, (_, c): Cell => ({ v: i.b[c] ?? null, digits: 2 }))] })),
        ...(r.same ? { note: t('A discriminação é uma só: os dados não pedem uma para cada pergunta.', 'There is a single discrimination: the data do not call for one per question.') } : {}),
      },
      {
        title: t('O conjunto mede bem?', 'Does the set measure well?'), corner: t('Medida', 'Measure'), columns: [t('Valor', 'Value')],
        rows: [{ head: t('Confiabilidade dos escores', 'Reliability of the scores'), cells: [{ v: r.reliability }] }, { head: t('Mede melhor em torno de', 'Measures best around'), cells: [{ v: best[0], digits: 1 }] }],
        note: t('Zero é a pessoa média; 1 é um desvio-padrão acima dela.', 'Zero is the average person; 1 is one standard deviation above.'),
      },
      ...(r.comparison ? [{
        title: t('Cada pergunta precisa da própria discriminação?', 'Does each question need its own discrimination?'), corner: t('Teste', 'Test'), detail: true, columns: [t('Qui-quadrado', 'Chi-square'), t('Graus de liberdade', 'Degrees of freedom'), pvalue(t)],
        rows: [{ head: t('Uma só contra uma por pergunta', 'A single one versus one per question'), cells: [{ v: r.comparison.stat }, { v: r.comparison.df, digits: 0 }, { v: r.comparison.p, p: true }] }],
        note: r.same ? t('Sem diferença: ficou o modelo mais simples.', 'No difference: the simpler model was kept.') : t('Há diferença: cada pergunta ficou com a sua.', 'There is a difference: each question kept its own.'),
      }] : []),
      ...(r.linked.length ? [{
        title: t('Há perguntas parecidas demais?', 'Are there questions too alike?'), corner: t('Par', 'Pair'), detail: !linked.length, columns: [t('Resíduo', 'Residual'), t('Limite', 'Limit')],
        rows: r.linked.map((l) => ({ head: `${l.a} – ${l.b}`, cells: [{ v: l.value, digits: 1, status: mark(l.value <= l.limit) }, { v: l.limit, digits: 1 }] as Cell[] })),
        note: t('Os pares com maior resíduo: a ligação que sobra depois de descontar o que as perguntas medem em comum.', 'The pairs with the largest residual: the link left after discounting what the questions measure in common.'),
      }] : []),
    ],
    scatters: [{
      title: t('Onde o conjunto mede melhor', 'Where the set measures best'), x: t('Quanto a pessoa tem do que se mede', 'How much the person has of what is measured'), y: t('Informação', 'Information'), points: [],
      lines: [{ name: t('Informação', 'Information'), points: r.information }], xRange: [-4, 4], yRange: [0, best[1] * 1.1 || 1],
    }],
    advice: [
      reversed.length ? t(`${reversed.map((i) => i.name).join(', ')} ${reversed.length === 1 ? 'anda' : 'andam'} ao contrário das outras. Se a pergunta foi escrita ao contrário, inverta-a em Preparar os dados e calcule de novo.`, `${reversed.map((i) => i.name).join(', ')} ${reversed.length === 1 ? 'goes' : 'go'} against the others. If the question was worded in reverse, reverse it in Prepare the data and calculate again.`) : '',
      weak.length ? t(`${weak.map((i) => i.name).join(', ')} ${weak.length === 1 ? 'separa' : 'separam'} pouco as pessoas. Releia o texto antes de pensar em retirar.`, `${weak.map((i) => i.name).join(', ')} ${weak.length === 1 ? 'separates' : 'separate'} people little. Reread the wording before considering removal.`) : '',
      linked.length ? t(`${linked.map((l) => `${l.a} e ${l.b}`).join('; ')}: a ligação vai além do que se mede. Veja se dizem quase a mesma coisa, ou se há mais de um assunto no conjunto.`, `${linked.map((l) => `${l.a} and ${l.b}`).join('; ')}: the link goes beyond what is measured. See whether they say almost the same thing, or whether the set has more than one subject.`) : '',
      where ? t(`O conjunto mede melhor ${where}. Para os outros, a pontuação é menos precisa.`, `The set measures best ${where}. For the others, the score is less precise.`) : '',
      rare.length ? t(`Há respostas dadas por menos de 5 pessoas em ${rare.map((i) => i.name).join(', ')}. Os limites delas são incertos.`, `There are answers given by fewer than 5 people in ${rare.map((i) => i.name).join(', ')}. Their thresholds are uncertain.`) : '',
      !reversed.length && !weak.length && !linked.length ? t('Todas as perguntas separam as pessoas de forma ao menos moderada.', 'All questions separate people at least moderately.') : '',
      t('A análise supõe que as perguntas medem uma coisa só. Confira isso em Análise fatorial.', 'The analysis assumes that the questions measure a single thing. Check this in Factor analysis.'),
    ].filter(Boolean),
  }
}
export function itemsScript(r: Items, t: T, all: string): string {
  const names = r.items.map((i) => i.name)
  const fit = r.binary ? (r.same ? 'ltm::rasch(d)' : 'ltm::ltm(d ~ z1)') : `ltm::grm(d, constrained = ${r.same ? 'TRUE' : 'FALSE'})`
  return `# ${t('Teoria de resposta ao item; requer', 'Item response theory; requires')} install.packages("ltm")
d <- na.omit(${all}[${list2r(names)}])
d[] <- lapply(d, function(x) as.integer(factor(x))${r.binary ? ' - 1L' : ''})
if (requireNamespace("ltm", quietly = TRUE)) {
  suppressPackageStartupMessages(library(ltm))
  m <- ${fit}
  print(logLik(m)); print(coef(m)); print(margins(m))
}
`
}
