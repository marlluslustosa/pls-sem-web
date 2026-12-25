import type { T } from '../i18n.ts'
import type { Dataset } from '../model/types.ts'
import { dyadsScript, dyadsSection, surfaceScript, surfaceSection } from './pairs.report.ts'
import { difScript, difSection } from './dif.report.ts'
import { itemsScript, itemsSection, typesScript, typesSection } from './latent.report.ts'
import { causalScript, causalSection, didScript, didSection } from './causal.report.ts'
import { rocScript, rocSection, survivalScript, survivalSection } from './clinic.report.ts'
import { num } from './text.ts'
import { levelsOf, valuesOf } from './columns.ts'
import { compareScript, compareSections, repeatedScript, repeatedSection } from './compare.report.ts'
import type { DataAnalysisId, DataOptionsOf, DataResultOf } from './compute.ts'
import { canonicalScript, canonicalSection, discriminantScript, discriminantSection } from './discriminant.report.ts'
import { factorScript, factorSection, reliabilityScript, reliabilitySection } from './factor.report.ts'
import type { Choice, Definition } from './index.ts'
import { growthScript, growthSection, panelScript, panelSection, stabilityScript, stabilitySection, stem } from './longitudinal.report.ts'
import { timesOf } from './longitudinal.ts'
import { multilevelScript, multilevelSection } from './multilevel.report.ts'
import { enoughGroups } from './multilevel.ts'
import { networkScript, networkSection, networksScript, networksSection } from './network.report.ts'
import { metaScript, metaSection } from './meta.report.ts'
import { agreementScript, agreementSection, crosstabScript, crosstabSection, relateScript, relateSection } from './relate.report.ts'
import { seriesScript, seriesSection } from './series.report.ts'
import type { DataOptions } from './types.ts'

type Own = Exclude<DataAnalysisId, 'inspect' | 'regression' | 'process'>
/** Casos completos nas colunas, dentro de um grupo quando pedido. */
const whole = (d: Dataset, names: string[], only?: { name: string; value: string }) => {
  const cols = [...names, ...(only ? [only.name] : [])].map((n) => valuesOf(d, d.columns.find((c) => c.name === n)!))
  let n = 0
  for (let r = 0; r < d.rows; r++) if (cols.every((c) => c[r] !== null) && (!only || String(cols.at(-1)![r]) === only.value)) n++
  return n
}
const levels = (d: Dataset, name?: string) => { const c = d.columns.find((x) => x.name === name); return c ? levelsOf(d, c) : [] }
const isText = (d: Dataset, name: string) => d.columns.find((x) => x.name === name)?.kind === 'text'
/** Primeiro bloco de perguntas do modelo, pelo começo do nome. */
const block = (items: string[]) => { const stem = items[0]?.replace(/[_.\- ]?\d+$/, ''); return items.filter((i) => i.replace(/[_.\- ]?\d+$/, '') === stem) }

/** Análises estatísticas gerais, cada uma pela pergunta que responde. */
export function general(t: T): { [K in Own]: Definition<DataOptionsOf<K>, DataResultOf<K>> } {
  const seed = { key: 'seed', label: t('Semente aleatória', 'Random seed'), min: 1, max: 2e9, hint: t('A mesma semente repete exatamente o mesmo resultado.', 'The same seed reproduces exactly the same result.') }
  const target: Choice = {
    key: 'target', label: t('Qual das duas respostas é a procurada', 'Which of the two answers is the one you look for'),
    options: [{ value: 'last', label: t('A última, em ordem (1 em 0 e 1; “sim” em “não” e “sim”)', 'The last one, in order (1 in 0 and 1; “yes” in “no” and “yes”)') }, { value: 'first', label: t('A primeira, em ordem', 'The first one, in order') }],
  }
  const two = (o: DataOptions, d: Dataset, name?: string): { text: string; blocked?: boolean } | null => {
    if (!name) return null
    const l = levels(d, name)
    if (l.length !== 2) return { text: t(`${name} tem ${l.length} respostas diferentes, e aqui precisa ter duas. Junte as categorias em Preparar os dados.`, `${name} has ${l.length} different answers, and here it needs two. Merge the categories in Prepare the data.`), blocked: true }
    return { text: t(`Será procurado “${o.target === 'first' ? l[0] : l[1]}” em ${name}.`, `“${o.target === 'first' ? l[0] : l[1]}” in ${name} will be looked for.`) }
  }
  const joined: Choice = {
    key: 'target', label: t('Qual das duas respostas é a de quem participou', 'Which of the two answers is that of those who participated'),
    options: [{ value: 'last', label: t('A última, em ordem (1 em 0 e 1; “sim” em “não” e “sim”)', 'The last one, in order (1 in 0 and 1; “yes” in “no” and “yes”)') }, { value: 'first', label: t('A primeira, em ordem', 'The first one, in order') }],
  }
  /** Quantas pessoas completas há em cada lado; bloqueia quando faltam. */
  const sides = (o: DataOptions, d: Dataset, names: string[], least: number) => {
    const g = o.roles.treatment?.[0]
    if (!g) return null
    const l = levels(d, g)
    if (l.length !== 2) return { text: t(`${g} tem ${l.length} respostas diferentes, e aqui precisa ter duas. Junte as categorias em Preparar os dados.`, `${g} has ${l.length} different answers, and here it needs two. Merge the categories in Prepare the data.`), blocked: true }
    const [yes, no] = o.target === 'first' ? l : [l[1], l[0]]
    const n = [yes, no].map((value) => whole(d, names, { name: g, value }))
    return { text: t(`Participou: “${yes}” (${n[0]} pessoas). Comparação: “${no}” (${n[1]}).${Math.min(...n) < least ? ` São precisas pelo menos ${least} de cada lado.` : ''}`, `Participated: “${yes}” (${n[0]} people). Comparison: “${no}” (${n[1]}).${Math.min(...n) < least ? ` At least ${least} are needed on each side.` : ''}`), blocked: Math.min(...n) < least }
  }
  const netChoices: Choice[] = [
    { key: 'search', label: t('Quais ligações desenhar', 'Which links to draw'), options: [{ value: 'usual', label: t('As usuais (recomendado)', 'The usual ones (recommended)') }, { value: 'strict', label: t('Só as mais seguras', 'Only the safest ones') }, { value: 'explore', label: t('Também as fracas, para explorar', 'Also the weak ones, to explore') }] },
    { key: 'method', label: t('Tipo de correlação', 'Type of correlation'), options: [{ value: 'pearson', label: 'Pearson' }, { value: 'spearman', label: t('Spearman: respostas muito tortas', 'Spearman: very skewed answers') }, { value: 'polychoric', label: t('Policórica: poucas opções de resposta (mais lenta)', 'Polychoric: few answer options (slower)') }] },
  ]
  const count = (v: string[] | undefined, one: string, many: string) => ((v ?? []).length === 1 ? v![0] : `${(v ?? []).length} ${(v ?? []).length === 1 ? one : many}`)
  const columns = t('colunas', 'columns')
  return {
    reliability: {
      theme: 'prepare', name: t('Confiabilidade de uma escala', 'Reliability of a scale'),
      question: t('Posso somar estas perguntas?', 'Can I add these questions together?'),
      lead: t('Vê se as perguntas de um mesmo conceito andam juntas o bastante para virar um número só.', 'Sees whether the questions of the same concept move together enough to become a single number.'),
      roles: [{ key: 'items', label: t('Perguntas da escala', 'Questions of the scale'), hint: t('Só as de um mesmo conceito. Faça uma escala por vez.', 'Only those of the same concept. Do one scale at a time.'), kind: 'number', min: 2, max: 60 }],
      defaults: { roles: {} }, start: (items) => ({ items: block(items).length > 1 ? block(items) : [] }), fields: [],
      title: (o) => t(`Confiabilidade: ${count(o.roles.items, columns, columns)}`, `Reliability: ${count(o.roles.items, columns, columns)}`),
      sections: (r) => [reliabilitySection(r, t)], script: (r, _o, all) => reliabilityScript(r, t, all),
    },
    factor: {
      theme: 'prepare', name: t('Análise fatorial', 'Factor analysis'),
      question: t('Quais perguntas medem a mesma coisa?', 'Which questions measure the same thing?'),
      lead: t('Descobre os grupos de perguntas que são respondidas de forma parecida, sem você dizer antes quais são.', 'Finds the groups of questions that are answered in a similar way, without you saying beforehand what they are.'),
      roles: [{ key: 'items', label: t('Perguntas', 'Questions'), hint: t('Perguntas de escala. Deixe de fora idade, renda e códigos.', 'Scale questions. Leave out age, income and codes.'), kind: 'number', min: 3, max: 60 }],
      defaults: { roles: {}, factors: 0, rotation: 'oblimin', samples: 200, seed: 123 }, start: (items) => ({ items }),
      choices: [{ key: 'rotation', label: t('Os fatores podem se relacionar entre si?', 'Can the factors be related to each other?'), options: [{ value: 'oblimin', label: t('Sim (recomendado)', 'Yes (recommended)') }, { value: 'varimax', label: t('Não: varimax', 'No: varimax') }] }],
      fields: [{ key: 'factors', label: t('Número de fatores', 'Number of factors'), min: 0, max: 20, hint: t('0 deixa os dados decidirem, por análise paralela.', '0 lets the data decide, by parallel analysis.') }, { key: 'samples', label: t('Embaralhamentos da análise paralela', 'Shuffles of the parallel analysis'), min: 50, max: 2000, step: 50, hint: t('200 bastam na maioria dos casos.', '200 are enough in most cases.') }, seed],
      title: (o) => t(`Análise fatorial: ${count(o.roles.items, columns, columns)}`, `Factor analysis: ${count(o.roles.items, columns, columns)}`),
      sections: (r) => [factorSection(r, t)], script: (r, _o, all) => factorScript(r, t, all),
    },
    compare: {
      theme: 'groups', name: t('Comparar médias', 'Compare means'),
      question: t('Os grupos são diferentes?', 'Are the groups different?'),
      lead: t('Compara a média de um resultado entre grupos, como homens e mulheres ou três cidades. Não usa o modelo desenhado.', 'Compares the mean of an outcome between groups, such as men and women or three cities. It does not use the drawn model.'),
      roles: [
        { key: 'outcomes', label: t('O que comparar', 'What to compare'), hint: t('Uma ou mais colunas de números.', 'One or more columns of numbers.'), kind: 'number', min: 1, max: 10 },
        { key: 'group', label: t('Grupos', 'Groups'), hint: '', kind: 'category', min: 1, max: 1 },
        { key: 'second', label: t('Segundo agrupamento', 'Second grouping'), hint: t('Para ver se a diferença muda conforme outra característica.', 'To see whether the difference changes with another characteristic.'), kind: 'category', min: 0, max: 1, more: true },
        { key: 'covariates', label: t('Descontar o efeito de', 'Discount the effect of'), hint: t('Exemplo: idade e renda.', 'Example: age and income.'), kind: 'any', min: 0, max: 20, more: true },
      ],
      defaults: { roles: {}, order: 'none' }, fields: [], categories: ['covariates'],
      choices: [{
        key: 'order', label: t('Você já esperava uma ordem entre os grupos? (três grupos ou mais)', 'Did you already expect an order between the groups? (three groups or more)'), hint: t('Decida antes de ver as médias. Vale a ordem numérica ou alfabética dos grupos.', 'Decide before seeing the means. The numeric or alphabetical order of the groups is used.'),
        options: [{ value: 'none', label: t('Não', 'No') }, { value: 'up', label: t('Sim: a média sobe do primeiro ao último grupo', 'Yes: the mean rises from the first to the last group') }, { value: 'down', label: t('Sim: a média desce do primeiro ao último grupo', 'Yes: the mean falls from the first to the last group') }],
      }],
      plan(o, d) {
        const [g, h] = [o.roles.group?.[0], o.roles.second?.[0]]
        if (!g || !o.roles.outcomes?.length) return null
        const k = levels(d, g).length
        if (h || o.roles.covariates?.length) return { text: t(`Será usada a análise de variância${h ? ' com dois fatores' : ''}${o.roles.covariates?.length ? ' e controles (ANCOVA)' : ''}.`, `The analysis of variance${h ? ' with two factors' : ''}${o.roles.covariates?.length ? ' and controls (ANCOVA)' : ''} will be used.`) }
        if (k > 2 && (o.order === 'up' || o.order === 'down')) { const chain = (o.order === 'up' ? levels(d, g) : levels(d, g).reverse()).join(' ≤ '); return { text: t(`São ${k} grupos: será usada a análise de variância (ANOVA). Ordem esperada, da menor média para a maior: ${chain}.`, `There are ${k} groups: the analysis of variance (ANOVA) will be used. Expected order, from the lowest mean to the highest: ${chain}.`) } }
        return { text: k === 2 ? t('São dois grupos: será usado o teste t.', 'There are two groups: the t-test will be used.') : t(`São ${k} grupos: será usada a análise de variância (ANOVA).`, `There are ${k} groups: the analysis of variance (ANOVA) will be used.`) }
      },
      title: (o) => t(`Comparar médias: ${count(o.roles.outcomes, columns, columns)} por ${o.roles.group?.[0] ?? ''}`, `Compare means: ${count(o.roles.outcomes, columns, columns)} by ${o.roles.group?.[0] ?? ''}`),
      sections: (r) => compareSections(r, t), script: (r, _o, all) => compareScript(r, t, all),
    },
    repeated: {
      theme: 'time', name: t('Antes e depois', 'Before and after'),
      question: t('As mesmas pessoas mudaram?', 'Did the same people change?'),
      lead: t('Compara duas ou mais medidas das mesmas pessoas, como antes e depois de um curso.', 'Compares two or more measures of the same people, such as before and after a course.'),
      roles: [
        { key: 'measures', label: t('Momentos, na ordem do tempo', 'Moments, in time order'), hint: t('Uma coluna por momento. A ordem em que você marca é a ordem do tempo.', 'One column per moment. The order in which you check them is the time order.'), kind: 'number', min: 2, max: 12 },
        { key: 'group', label: t('Grupos', 'Groups'), hint: t('Exemplo: quem fez e quem não fez o curso. Mostra se um grupo mudou mais.', 'Example: who took and who did not take the course. Shows whether one group changed more.'), kind: 'category', min: 0, max: 1 },
      ],
      defaults: { roles: {} }, fields: [],
      plan: (o) => ((o.roles.measures ?? []).length > 1 ? { text: `${o.roles.measures.join(' → ')}.` } : null),
      title: (o) => t(`Antes e depois: ${(o.roles.measures ?? []).join(', ')}`, `Before and after: ${(o.roles.measures ?? []).join(', ')}`),
      sections: (r) => [repeatedSection(r, t)], script: (r, _o, all) => repeatedScript(r, t, all),
    },
    types: {
      theme: 'groups', name: t('Tipos de pessoas (classes e perfis latentes)', 'Types of people (latent classes and profiles)'),
      question: t('Existem tipos diferentes de pessoas?', 'Are there different types of people?'),
      lead: t('Procura grupos que ninguém marcou no questionário: pessoas que respondem de um jeito parecido entre si e diferente das outras.', 'Looks for groups that nobody marked in the questionnaire: people who answer in a way similar to each other and different from the others.'),
      roles: [{ key: 'items', label: t('Perguntas que podem separar os tipos', 'Questions that may separate the types'), hint: t('Todas em números, ou todas em categorias.', 'All in numbers, or all in categories.'), kind: 'any', min: 2, max: 30 }],
      defaults: { roles: {}, classes: 'auto', spread: 'same', samples: 50, seed: 123 }, categories: ['items'],
      fields: [{ key: 'samples', label: t('Partidas para cada número de tipos', 'Starts for each number of types'), min: 10, max: 1000, step: 10, hint: t('Cada partida começa de pessoas diferentes; fica a melhor.', 'Each start begins from different people; the best one is kept.') }, seed],
      choices: [
        { key: 'classes', label: t('Quantos tipos', 'How many types'), options: [{ value: 'auto', label: t('Deixar os dados dizerem (menor BIC)', 'Let the data say (lowest BIC)') }, ...['2', '3', '4', '5', '6'].map((value) => ({ value, label: value }))] },
        { key: 'spread', label: t('Variação dentro de cada tipo (só em números)', 'Variation within each type (numbers only)'), options: [{ value: 'same', label: t('A mesma em todos: mais estável', 'The same in all: more stable') }, { value: 'own', label: t('Uma para cada tipo: precisa de mais gente', 'One per type: needs more people') }] },
      ],
      plan(o, d) {
        const names = o.roles.items ?? []
        if (names.length < 2) return null
        const word = names.filter((n) => isText(d, n) || o.categorical?.includes(n))
        if (word.length && word.length < names.length) return { text: t(`Há números e categorias misturados. Categorias: ${word.join(', ')}. Deixe só um tipo, ou marque os números como categorias.`, `Numbers and categories are mixed. Categories: ${word.join(', ')}. Keep only one kind, or mark the numbers as categories.`), blocked: true }
        const many = word.filter((n) => levels(d, n).length > 12)
        if (many.length) return { text: t(`${many.join(', ')} tem categorias demais. São aceitas até 12.`, `${many.join(', ')} has too many categories. Up to 12 are accepted.`), blocked: true }
        if (word.length && names.length < 3) return { text: t('Com categorias, escolha pelo menos três perguntas.', 'With categories, choose at least three questions.'), blocked: true }
        const n = whole(d, names)
        if (n < 30) return { text: t(`Só ${n} pessoas responderam a tudo. São precisas pelo menos 30.`, `Only ${n} people answered everything. At least 30 are needed.`), blocked: true }
        return { text: word.length ? t(`Categorias: serão usadas classes latentes, com ${n} pessoas.`, `Categories: latent classes will be used, with ${n} people.`) : t(`Números: serão usados perfis latentes, com ${n} pessoas.`, `Numbers: latent profiles will be used, with ${n} people.`) }
      },
      title: (o) => t(`Tipos de pessoas: ${count(o.roles.items, columns, columns)}`, `Types of people: ${count(o.roles.items, columns, columns)}`),
      sections: (r) => [typesSection(r, t)], script: (r, _o, all) => typesScript(r, t, all),
    },
    items: {
      theme: 'measure', name: t('Teoria de resposta ao item (TRI)', 'Item response theory (IRT)'),
      question: t('Cada pergunta separa bem as pessoas?', 'Does each question separate people well?'),
      lead: t('Mostra quais perguntas distinguem melhor quem tem muito de quem tem pouco, e para quem o conjunto mede melhor.', 'Shows which questions best tell apart those who have a lot from those who have little, and for whom the set measures best.'),
      roles: [{ key: 'items', label: t('Perguntas do mesmo assunto', 'Questions on the same subject'), hint: t('Só as que medem uma coisa só, com até 10 respostas possíveis cada.', 'Only those that measure a single thing, with up to 10 possible answers each.'), kind: 'number', min: 3, max: 40 }],
      defaults: { roles: {}, model: 'auto' }, fields: [],
      choices: [{ key: 'model', label: t('Discriminação', 'Discrimination'), options: [{ value: 'auto', label: t('Deixar os dados dizerem', 'Let the data say') }, { value: 'own', label: t('Uma para cada pergunta', 'One per question') }, { value: 'same', label: t('A mesma em todas (Rasch, com duas respostas)', 'The same in all (Rasch, with two answers)') }] }],
      plan(o, d) {
        const names = o.roles.items ?? []
        if (names.length < 3) return null
        const many = names.filter((n) => levels(d, n).length > 10)
        if (many.length) return { text: t(`${many.join(', ')}: há mais de 10 respostas diferentes. Junte respostas em Preparar os dados ou tire a coluna.`, `${many.join(', ')}: there are more than 10 different answers. Merge answers in Prepare the data or remove the column.`), blocked: true }
        const n = whole(d, names)
        const least = Math.max(50, 5 * names.length)
        if (n < least) return { text: t(`Só ${n} pessoas responderam a tudo. São precisas pelo menos ${least}.`, `Only ${n} people answered everything. At least ${least} are needed.`), blocked: true }
        return { text: names.every((x) => levels(d, x).length === 2) ? t(`Duas respostas por pergunta: modelo logístico, com ${n} pessoas.`, `Two answers per question: logistic model, with ${n} people.`) : t(`Várias respostas em ordem: modelo de resposta graduada, com ${n} pessoas.`, `Several ordered answers: graded response model, with ${n} people.`) }
      },
      title: (o) => t(`Resposta ao item: ${count(o.roles.items, columns, columns)}`, `Item response: ${count(o.roles.items, columns, columns)}`),
      sections: (r) => [itemsSection(r, t)], script: (r, _o, all) => itemsScript(r, t, all),
    },
    dif: {
      theme: 'measure', name: t('Perguntas que mudam conforme o grupo', 'Questions that change with the group'),
      question: t('As perguntas funcionam igual em todos os grupos?', 'Do the questions work the same in all groups?'),
      lead: t('Antes de comparar grupos, vê se alguma pergunta favorece um deles. Com três grupos ou mais, também alinha as médias.', 'Before comparing groups, sees whether any question favours one of them. With three groups or more, it also aligns the means.'),
      roles: [
        { key: 'items', label: t('Perguntas do mesmo assunto', 'Questions on the same subject'), hint: t('Todas escritas para o mesmo lado, com até 10 respostas possíveis cada.', 'All worded in the same direction, with up to 10 possible answers each.'), kind: 'number', min: 3, max: 40 },
        { key: 'group', label: t('Grupos', 'Groups'), hint: t('De 2 a 10 grupos, como sexo, país ou turma.', 'From 2 to 10 groups, such as sex, country or class.'), kind: 'category', min: 1, max: 1 },
      ],
      defaults: { roles: {} }, fields: [],
      plan(o, d) {
        const [names, g] = [o.roles.items ?? [], o.roles.group?.[0]]
        if (names.length < 3 || !g) return null
        const l = levels(d, g)
        if (l.length < 2 || l.length > 10) return { text: t(`${g} tem ${l.length} ${l.length === 1 ? 'grupo' : 'grupos'}. São aceitos de 2 a 10.`, `${g} has ${l.length} ${l.length === 1 ? 'group' : 'groups'}. From 2 to 10 are accepted.`), blocked: true }
        const many = names.filter((n) => levels(d, n).length > 10)
        if (many.length) return { text: t(`${many.join(', ')}: há mais de 10 respostas diferentes. Junte respostas em Preparar os dados ou tire a coluna.`, `${many.join(', ')}: there are more than 10 different answers. Merge answers in Prepare the data or remove the column.`), blocked: true }
        const n = l.map((value) => whole(d, names, { name: g, value }))
        const text = `${l.map((v, i) => `${v}: ${n[i]}`).join('; ')}.`
        return Math.min(...n) < 30 ? { text: `${text} ${t('São precisas pelo menos 30 pessoas em cada grupo.', 'At least 30 people are needed in each group.')}`, blocked: true } : { text }
      },
      title: (o) => t(`Perguntas iguais para todos: ${o.roles.group?.[0] ?? ''}`, `Questions equal for everyone: ${o.roles.group?.[0] ?? ''}`),
      sections: (r) => [difSection(r, t)], script: (r, _o, all) => difScript(r, t, all),
    },
    surface: {
      theme: 'relations', name: t('Acordo e diferença (superfície de resposta)', 'Agreement and difference (response surface)'),
      question: t('Importa se duas medidas combinam?', 'Does it matter whether two measures match?'),
      lead: t('Exemplo: a satisfação é maior quando o que a pessoa espera e o que recebe são iguais? Substitui a conta de subtrair uma da outra.', 'Example: is satisfaction higher when what the person expects and what they get are the same? Replaces subtracting one from the other.'),
      roles: [
        { key: 'outcome', label: t('Resultado', 'Outcome'), hint: '', kind: 'number', min: 1, max: 1 },
        { key: 'first', label: t('Primeira medida', 'First measure'), hint: t('Exemplo: o que esperava.', 'Example: what was expected.'), kind: 'number', min: 1, max: 1 },
        { key: 'second', label: t('Segunda medida, na mesma escala', 'Second measure, on the same scale'), hint: t('Exemplo: o que recebeu.', 'Example: what was received.'), kind: 'number', min: 1, max: 1 },
        { key: 'covariates', label: t('Descontar o efeito de', 'Discount the effect of'), hint: '', kind: 'any', min: 0, max: 10, more: true },
      ],
      defaults: { roles: {} }, fields: [], categories: ['covariates'],
      plan(o, d) {
        const [z, a, b] = [o.roles.outcome?.[0], o.roles.first?.[0], o.roles.second?.[0]]
        if (!z || !a || !b) return null
        const [ra, rb] = [a, b].map((c) => { const v = levels(d, c).map(Number); return [v[0], v.at(-1)!] })
        const n = whole(d, [z, a, b, ...(o.roles.covariates ?? [])])
        if (n < 50) return { text: t(`Só ${n} pessoas responderam a tudo. São precisas pelo menos 50.`, `Only ${n} people answered everything. At least 50 are needed.`), blocked: true }
        const brief = (v: number) => num(v, t, Number.isInteger(v) ? 0 : 1)
        const text = t(`${a} vai de ${brief(ra[0])} a ${brief(ra[1])}; ${b}, de ${brief(rb[0])} a ${brief(rb[1])}.`, `${a} goes from ${brief(ra[0])} to ${brief(ra[1])}; ${b}, from ${brief(rb[0])} to ${brief(rb[1])}.`)
        const [wa, wb] = [ra[1] - ra[0], rb[1] - rb[0]]
        if (Math.max(ra[0], rb[0]) > Math.min(ra[1], rb[1]) || Math.max(wa, wb) > 3 * Math.min(wa, wb)) return { text: `${text} ${t('As escalas não se parecem. Ponha as duas na mesma escala antes.', 'The scales are not alike. Put both on the same scale first.')}`, blocked: true }
        return { text: `${text} ${t('Confira se as duas usam a mesma escala.', 'Check that both use the same scale.')}` }
      },
      title: (o) => t(`Acordo e diferença: ${o.roles.outcome?.[0] ?? ''}`, `Agreement and difference: ${o.roles.outcome?.[0] ?? ''}`),
      sections: (r) => [surfaceSection(r, t)], script: (r, _o, all) => surfaceScript(r, t, all),
    },
    dyads: {
      theme: 'relations', name: t('Duplas (ator e parceiro)', 'Pairs (actor and partner)'),
      question: t('Em uma dupla, uma pessoa influencia a outra?', 'In a pair, does one person influence the other?'),
      lead: t('Para casais, chefe e funcionário, mãe e filho. Cada linha dos dados é uma dupla, com as respostas das duas pessoas.', 'For couples, manager and employee, mother and child. Each row of the data is a pair, with the answers of both people.'),
      roles: [
        { key: 'outcomeA', label: t('Resultado da primeira pessoa', "First person's outcome"), hint: t('Exemplo: satisfação do funcionário.', "Example: employee's satisfaction."), kind: 'number', min: 1, max: 1 },
        { key: 'outcomeB', label: t('Resultado da segunda pessoa', "Second person's outcome"), hint: t('A mesma medida, da outra pessoa.', 'The same measure, from the other person.'), kind: 'number', min: 1, max: 1 },
        { key: 'predictorA', label: t('Característica da primeira pessoa', "First person's characteristic"), hint: t('Exemplo: estresse do funcionário.', "Example: employee's stress."), kind: 'number', min: 1, max: 1 },
        { key: 'predictorB', label: t('Característica da segunda pessoa', "Second person's characteristic"), hint: t('A mesma medida, da outra pessoa.', 'The same measure, from the other person.'), kind: 'number', min: 1, max: 1 },
      ],
      defaults: { roles: {}, roles2: 'distinct' }, fields: [],
      choices: [{ key: 'roles2', label: t('As duas pessoas têm papéis diferentes?', 'Do the two people have different roles?'), when: (o) => !!o.roles.predictorB?.length, options: [{ value: 'distinct', label: t('Sim, como chefe e funcionário', 'Yes, such as manager and employee') }, { value: 'same', label: t('Não, são trocáveis, como dois amigos', 'No, they are interchangeable, such as two friends') }] }],
      plan(o, d) {
        const names = ['outcomeA', 'outcomeB', 'predictorA', 'predictorB'].flatMap((k) => o.roles[k] ?? [])
        if (names.length < 4) return null
        if (new Set(names).size < 4) return { text: t('Há coluna repetida. Cada pessoa precisa das próprias colunas.', 'A column is repeated. Each person needs their own columns.'), blocked: true }
        const n = whole(d, names)
        return n < 30 ? { text: t(`Só ${n} duplas completas. São precisas pelo menos 30.`, `Only ${n} complete pairs. At least 30 are needed.`), blocked: true } : { text: t(`${n} duplas completas.`, `${n} complete pairs.`) }
      },
      title: (o) => t(`Duplas: ${o.roles.outcomeA?.[0] ?? ''} e ${o.roles.outcomeB?.[0] ?? ''}`, `Pairs: ${o.roles.outcomeA?.[0] ?? ''} and ${o.roles.outcomeB?.[0] ?? ''}`),
      sections: (r) => [dyadsSection(r, t)], script: (r, _o, all) => dyadsScript(r, t, all),
    },
    causal: {
      theme: 'groups', name: t('Pessoas parecidas (escore de propensão)', 'Similar people (propensity score)'),
      question: t('Participar fez diferença, comparando pessoas parecidas?', 'Did participating make a difference, comparing similar people?'),
      lead: t('Para quando as pessoas não foram sorteadas. Forma pares parecidos, um que participou e outro que não, e compara o resultado.', 'For when people were not randomly assigned. Forms similar pairs, one who participated and one who did not, and compares the outcome.'),
      roles: [
        { key: 'outcome', label: t('Resultado', 'Outcome'), hint: '', kind: 'number', min: 1, max: 1 },
        { key: 'treatment', label: t('Quem participou', 'Who participated'), hint: t('Coluna com duas respostas, como fez e não fez o curso.', 'Column with two answers, such as took and did not take the course.'), kind: 'category', min: 1, max: 1 },
        { key: 'covariates', label: t('Características para achar pessoas parecidas', 'Characteristics to find similar people'), hint: t('O que influencia tanto participar quanto o resultado, medido antes. Exemplo: idade, renda e nota anterior.', 'What influences both participating and the outcome, measured before. Example: age, income and previous grade.'), kind: 'any', min: 1, max: 20 },
      ],
      defaults: { roles: {}, target: 'last' }, categories: ['covariates'], fields: [], choices: [joined],
      plan: (o, d) => sides(o, d, [...(o.roles.outcome ?? []), ...(o.roles.covariates ?? [])], 10),
      title: (o) => t(`Pessoas parecidas: ${o.roles.outcome?.[0] ?? ''}`, `Similar people: ${o.roles.outcome?.[0] ?? ''}`),
      sections: (r) => [causalSection(r, t)], script: (r, _o, all) => causalScript(r, t, all),
    },
    did: {
      theme: 'time', name: t('Diferenças em diferenças', 'Difference in differences'),
      question: t('Quem participou mudou mais que os outros?', 'Did those who participated change more than the others?'),
      lead: t('Compara a mudança de dois grupos no mesmo período, antes e depois de um curso, uma lei ou uma campanha.', 'Compares the change of two groups over the same period, before and after a course, a law or a campaign.'),
      roles: [
        { key: 'treatment', label: t('Quem participou', 'Who participated'), hint: t('Coluna com duas respostas.', 'Column with two answers.'), kind: 'category', min: 1, max: 1 },
        { key: 'before', label: t('A medida antes', 'The measure before'), hint: t('Uma coluna por momento, na ordem do tempo. Com duas ou mais, dá para conferir a comparação.', 'One column per moment, in time order. With two or more, the comparison can be checked.'), kind: 'number', min: 1, max: 8 },
        { key: 'after', label: t('A mesma medida depois', 'The same measure after'), hint: '', kind: 'number', min: 1, max: 8 },
        { key: 'covariates', label: t('Características a descontar', 'Characteristics to discount'), hint: '', kind: 'any', min: 0, max: 10, more: true },
      ],
      defaults: { roles: {}, target: 'last' }, categories: ['covariates'], fields: [], choices: [joined],
      plan(o, d) {
        const [b, a] = [o.roles.before ?? [], o.roles.after ?? []]
        const s = sides(o, d, [...b, ...a, ...(o.roles.covariates ?? [])], 5)
        return s && b.length && a.length ? { ...s, text: `${t('Antes', 'Before')}: ${b.join(' → ')}. ${t('Depois', 'After')}: ${a.join(' → ')}. ${s.text}` } : s
      },
      title: (o) => t(`Quem mudou mais: ${o.roles.after?.[0] ?? ''}`, `Who changed more: ${o.roles.after?.[0] ?? ''}`),
      sections: (r) => [didSection(r, t)], script: (r, _o, all) => didScript(r, t, all),
    },
    growth: {
      theme: 'time', name: t('Curva de crescimento', 'Growth curve'),
      question: t('Como cada pessoa muda, e por quê?', 'How does each person change, and why?'),
      lead: t('Para três medidas ou mais das mesmas pessoas. Mostra a trajetória média, quanto as pessoas diferem e o que explica a diferença.', 'For three or more measures of the same people. Shows the average trajectory, how much people differ and what explains the difference.'),
      roles: [
        { key: 'waves', label: t('A mesma medida em cada momento', 'The same measure at each moment'), hint: t('Uma coluna por momento, três ou mais.', 'One column per moment, three or more.') + ' ' + t('A ordem em que você marca é a ordem do tempo.', 'The order in which you check them is the time order.'), kind: 'number', min: 3, max: 10 },
        { key: 'covariates', label: t('Características que podem explicar a mudança', 'Characteristics that may explain the change'), hint: t('Opcional. Exemplo: idade, ou 0 e 1 para quem não fez e quem fez o curso.', 'Optional. Example: age, or 0 and 1 for those who did not and those who did take the course.'), kind: 'number', min: 0, max: 5 },
      ],
      defaults: { roles: {}, shape: 'auto', spacing: 'equal' }, fields: [],
      choices: [
        { key: 'spacing', label: t('Distância entre os momentos', 'Distance between the moments'), when: (o) => { const x = timesOf(o.roles.waves ?? []); return !!x && x.length > 2 && x.some((v, i) => v !== i) }, options: [{ value: 'equal', label: t('Todos à mesma distância', 'All at the same distance') }, { value: 'names', label: t('A dos números nos nomes das colunas', 'That of the numbers in the column names') }] },
        { key: 'shape', label: t('Forma da mudança', 'Shape of the change'), options: [{ value: 'auto', label: t('Testar reta e curva (recomendado)', 'Test line and curve (recommended)') }, { value: 'line', label: t('Reta', 'Straight line') }, { value: 'curve', label: t('Curva: acelera ou perde força', 'Curve: speeds up or loses strength') }] },
      ],
      plan: (o, d) => { const w = o.roles.waves ?? []; if (w.length < 2) return null; const need = 2 * (w.length + (o.roles.covariates ?? []).length) + 10; const n = whole(d, [...w, ...(o.roles.covariates ?? [])]); return { text: `${w.join(' → ')}. ${t(`${n} pessoas com todos os momentos.`, `${n} people with all moments.`)}${o.shape === 'curve' && w.length === 3 ? t(' A curva pede quatro momentos: será usada a reta.', ' The curve needs four moments: the line will be used.') : ''}${n < need ? t(` São precisas pelo menos ${need}.`, ` At least ${need} are needed.`) : ''}`, blocked: n < need } },
      title: (o) => t(`Mudança no tempo: ${stem(o.roles.waves ?? [''])}`, `Change over time: ${stem(o.roles.waves ?? [''])}`),
      sections: (r) => [growthSection(r, t)], script: (r, _o, all) => growthScript(r, t, all),
    },
    panel: {
      theme: 'time', name: t('Painel cruzado', 'Cross-lagged panel'),
      question: t('O que vem antes: um leva ao outro ou o contrário?', 'What comes first: does one lead to the other or the reverse?'),
      lead: t('Para duas medidas repetidas das mesmas pessoas. Exemplo: o estresse de hoje prevê o sono de amanhã, ou é o sono que prevê o estresse?', 'For two repeated measures of the same people. Example: does stress today predict sleep tomorrow, or does sleep predict stress?'),
      roles: [
        { key: 'x', label: t('Primeira medida, em cada momento', 'First measure, at each moment'), hint: t('Uma coluna por momento.', 'One column per moment.') + ' ' + t('A ordem em que você marca é a ordem do tempo.', 'The order in which you check them is the time order.'), kind: 'number', min: 2, max: 8 },
        { key: 'y', label: t('Segunda medida, nos mesmos momentos', 'Second measure, at the same moments'), hint: t('O mesmo número de colunas, na mesma ordem.', 'The same number of columns, in the same order.'), kind: 'number', min: 2, max: 8 },
      ],
      defaults: { roles: {} }, fields: [],
      plan(o, d) {
        const [x, y] = [o.roles.x ?? [], o.roles.y ?? []]
        if (!x.length || !y.length) return null
        if (x.length !== y.length) return { text: t(`A primeira medida tem ${x.length} momentos e a segunda, ${y.length}. Marque o mesmo número nas duas.`, `The first measure has ${x.length} moments and the second, ${y.length}. Check the same number in both.`), blocked: true }
        const [n, need] = [whole(d, [...x, ...y]), 4 * x.length + 10]
        return { text: `${x.map((v, i) => t(`Momento ${i + 1}: ${v} e ${y[i]}`, `Moment ${i + 1}: ${v} and ${y[i]}`)).join('. ')}. ${t(`${n} pessoas com todas as respostas.`, `${n} people with all answers.`)}${n < need ? t(` São precisas pelo menos ${need}.`, ` At least ${need} are needed.`) : ''}`, blocked: n < need }
      },
      title: (o) => t(`O que vem antes: ${stem(o.roles.x ?? [''])} ou ${stem(o.roles.y ?? [''])}`, `What comes first: ${stem(o.roles.x ?? [''])} or ${stem(o.roles.y ?? [''])}`),
      sections: (r) => [panelSection(r, t)], script: (r, _o, all) => panelScript(r, t, all),
    },
    stability: {
      theme: 'time', name: t('Mesma medida no tempo (invariância)', 'Same measure over time (invariance)'),
      question: t('As perguntas querem dizer o mesmo em todos os momentos?', 'Do the questions mean the same at all moments?'),
      lead: t('Antes de comparar um conceito entre momentos, veja se as pessoas entendem as perguntas do mesmo jeito.', 'Before comparing a concept between moments, see whether people understand the questions in the same way.'),
      roles: (['first', 'second', 'third', 'fourth'] as const).map((key, i) => ({ key, label: t(`Perguntas no momento ${i + 1}`, `Questions at moment ${i + 1}`), hint: i ? i === 1 ? t('As mesmas perguntas, marcadas na mesma ordem.', 'The same questions, checked in the same order.') : '' : t('Três perguntas ou mais do mesmo conceito.', 'Three or more questions of the same concept.'), kind: 'number' as const, min: i < 2 ? 3 : 0, max: 10, more: i > 1 })),
      defaults: { roles: {} }, fields: [],
      plan(o, d) {
        const w = [o.roles.first, o.roles.second, o.roles.third, o.roles.fourth].map((x) => x ?? [])
        const used = w.filter((x) => x.length)
        if (used.length < 2) return null
        if (!w[2].length && w[3].length) return { text: t('Preencha o momento 3 antes do 4.', 'Fill in moment 3 before 4.'), blocked: true }
        if (used.some((x) => x.length !== used[0].length)) return { text: t(`Cada momento precisa das mesmas perguntas. Marcadas: ${used.map((x) => x.length).join(', ')}.`, `Each moment needs the same questions. Checked: ${used.map((x) => x.length).join(', ')}.`), blocked: true }
        const [n, need] = [whole(d, used.flat()), used.flat().length + 10]
        return { text: `${t('Pares', 'Pairs')}: ${used[0].map((_, i) => used.map((x) => x[i]).join(' = ')).join('; ')}.${n < need ? t(` Só ${n} pessoas têm todas as respostas; são precisas ${need}.`, ` Only ${n} people have all answers; ${need} are needed.`) : ''}`, blocked: n < need }
      },
      title: (o) => t(`Mesma medida no tempo: ${stem(o.roles.first ?? [''])}`, `Same measure over time: ${stem(o.roles.first ?? [''])}`),
      sections: (r) => [stabilitySection(r, t)], script: (r, _o, all) => stabilityScript(r, t, all),
    },
    crosstab: {
      theme: 'groups', name: t('Tabela cruzada', 'Cross-tabulation'),
      question: t('As respostas mudam conforme o grupo?', 'Do the answers change with the group?'),
      lead: t('Cruza duas colunas de categorias, como região e produto preferido, e vê se estão ligadas.', 'Crosses two columns of categories, such as region and preferred product, and sees whether they are linked.'),
      roles: [
        { key: 'row', label: t('Grupos (linhas)', 'Groups (rows)'), hint: '', kind: 'category', min: 1, max: 1 },
        { key: 'column', label: t('Respostas (colunas)', 'Answers (columns)'), hint: '', kind: 'category', min: 1, max: 1 },
      ],
      defaults: { roles: {}, seed: 123 }, fields: [seed],
      title: (o) => t(`Tabela cruzada: ${o.roles.row?.[0] ?? ''} e ${o.roles.column?.[0] ?? ''}`, `Cross-tabulation: ${o.roles.row?.[0] ?? ''} and ${o.roles.column?.[0] ?? ''}`),
      sections: (r) => [crosstabSection(r, t)], script: (r, _o, all) => crosstabScript(r, t, all),
    },
    discriminant: {
      theme: 'groups', name: t('Análise discriminante', 'Discriminant analysis'),
      question: t('O que separa os grupos?', 'What separates the groups?'),
      lead: t('Vê quais variáveis mais distinguem os grupos e se dá para adivinhar o grupo de alguém por elas.', 'Sees which variables best distinguish the groups and whether they can be used to guess the group of someone.'),
      roles: [
        { key: 'group', label: t('Grupos', 'Groups'), hint: '', kind: 'category', min: 1, max: 1 },
        { key: 'predictors', label: t('O que pode separá-los', 'What may separate them'), hint: '', kind: 'number', min: 1, max: 40 },
      ],
      defaults: { roles: {} }, fields: [],
      title: (o) => t(`O que separa os grupos: ${o.roles.group?.[0] ?? ''}`, `What separates the groups: ${o.roles.group?.[0] ?? ''}`),
      sections: (r) => [discriminantSection(r, t)], script: (r, _o, all) => discriminantScript(r, t, all),
    },
    relate: {
      theme: 'relations', name: t('Correlação', 'Correlation'),
      question: t('Quais colunas andam juntas?', 'Which columns move together?'),
      lead: t('Mede a relação entre cada par de colunas, de −1 a 1.', 'Measures the relationship between each pair of columns, from −1 to 1.'),
      roles: [
        { key: 'columns', label: t('Colunas', 'Columns'), hint: '', kind: 'number', min: 2, max: 30 },
        { key: 'controls', label: t('Descontar o efeito de', 'Discount the effect of'), hint: t('Mostra a relação que sobra depois de tirar essas variáveis (correlação parcial).', 'Shows the relationship left after removing these variables (partial correlation).'), kind: 'number', min: 0, max: 10, more: true },
      ],
      defaults: { roles: {}, method: 'pearson' }, fields: [],
      choices: [{ key: 'method', label: t('Tipo de correlação', 'Type of correlation'), options: [{ value: 'pearson', label: t('Pearson: relação em linha reta', 'Pearson: straight-line relationship') }, { value: 'spearman', label: t('Spearman: só a ordem importa', 'Spearman: only the order matters') }, { value: 'kendall', label: t('Kendall: ordem, com amostra pequena ou muitos empates', 'Kendall: order, with a small sample or many ties') }] }],
      plan: (o) => (o.method === 'kendall' && o.roles.controls?.length ? { text: t('O tau de Kendall não tem versão parcial aqui. Use Spearman ou tire as variáveis a descontar.', "Kendall's tau has no partial version here. Use Spearman or remove the variables to discount."), blocked: true } : null),
      title: (o) => t(`Correlação: ${count(o.roles.columns, columns, columns)}`, `Correlation: ${count(o.roles.columns, columns, columns)}`),
      sections: (r) => [relateSection(r, t)], script: (r, _o, all) => relateScript(r, t, all),
    },
    network: {
      theme: 'network', name: t('Rede psicológica', 'Psychological network'), blocks: true,
      question: t('Quais perguntas puxam as outras?', 'Which questions pull the others?'),
      lead: t('Desenha a rede: cada círculo é uma pergunta, cada linha é uma ligação direta. Mostra as mais centrais, as comunidades e se dá para confiar no resultado.', 'Draws the network: each circle is a question, each line is a direct link. Shows the most central ones, the communities and whether the result can be trusted.'),
      roles: [{ key: 'items', label: t('Perguntas ou sintomas', 'Questions or symptoms'), hint: t('De 5 a 30 funciona bem. Evite duas perguntas quase iguais.', 'From 5 to 30 works well. Avoid two nearly identical questions.'), kind: 'number', min: 3, max: 40 }],
      defaults: { roles: {}, method: 'pearson', search: 'usual', samples: 1000, seed: 123 }, start: (items) => ({ items: items.slice(0, 40) }),
      choices: [...netChoices], fields: [{ key: 'samples', label: t('Reamostragens', 'Resamples'), min: 100, max: 5000, step: 100, hint: t('Com muitas perguntas, 1.000 levam cerca de um minuto.', 'With many questions, 1,000 take about a minute.') }, seed],
      plan(o, d) {
        const items = o.roles.items ?? []
        if (items.length < 3) return null
        const n = whole(d, items)
        if (n < items.length + 10) return { text: t(`Só ${n} casos responderam a tudo. É preciso mais gente, ou menos perguntas.`, `Only ${n} cases answered everything. More people are needed, or fewer questions.`), blocked: true }
        const yes = items.every((i) => levels(d, i).length === 2)
        const pairs = (items.length * (items.length - 1)) / 2
        return { text: `${yes ? t('Respostas de dois valores: será usado o modelo de Ising.', 'Answers with two values: the Ising model will be used.') : t(`${items.length} perguntas, ${n} casos.`, `${items.length} questions, ${n} cases.`)}${n < pairs ? t(` São ${pairs} ligações possíveis para ${n} casos: a rede pode ficar instável.`, ` There are ${pairs} possible links for ${n} cases: the network may be unstable.`) : ''}` }
      },
      title: (o) => t(`Rede: ${count(o.roles.items, columns, columns)}`, `Network: ${count(o.roles.items, columns, columns)}`),
      sections: (r) => [networkSection(r, t)], script: (r, _o, all) => networkScript(r, t, all),
    },
    networks: {
      theme: 'network', name: t('Comparar redes', 'Compare networks'),
      question: t('A rede é diferente entre dois grupos?', 'Is the network different between two groups?'),
      lead: t('Desenha as duas redes, com as perguntas no mesmo lugar, e testa se a diferença é maior que a do acaso.', 'Draws the two networks, with the questions in the same place, and tests whether the difference is greater than chance.'),
      roles: [
        { key: 'items', label: t('Perguntas ou sintomas', 'Questions or symptoms'), hint: '', kind: 'number', min: 3, max: 40 },
        { key: 'group', label: t('Grupos (dois)', 'Groups (two)'), hint: '', kind: 'category', min: 1, max: 1 },
      ],
      defaults: { roles: {}, method: 'pearson', search: 'usual', samples: 1000, seed: 123 }, start: (items) => ({ items: items.slice(0, 40) }),
      choices: [...netChoices], fields: [{ key: 'samples', label: t('Embaralhamentos', 'Shuffles'), min: 100, max: 5000, step: 100, hint: t('Com muitas perguntas, 1.000 levam cerca de um minuto.', 'With many questions, 1,000 take about a minute.') }, seed],
      plan(o, d) {
        const [items, g] = [o.roles.items ?? [], o.roles.group?.[0]]
        if (items.length < 3 || !g) return null
        const l = levels(d, g)
        if (l.length !== 2) return { text: t(`${g} tem ${l.length} grupos, e aqui são comparados dois. Junte ou retire grupos em Preparar os dados.`, `${g} has ${l.length} groups, and two are compared here. Merge or remove groups in Prepare the data.`), blocked: true }
        const n = l.map((v) => whole(d, items, { name: g, value: v }))
        if (Math.min(...n) < items.length + 10) return { text: t(`Um dos grupos tem só ${Math.min(...n)} casos completos: é pouco para ${items.length} perguntas.`, `One of the groups has only ${Math.min(...n)} complete cases: that is too few for ${items.length} questions.`), blocked: true }
        return { text: `${l[0]}: ${n[0]}; ${l[1]}: ${n[1]}.` }
      },
      title: (o) => t(`Duas redes: ${o.roles.group?.[0] ?? ''}`, `Two networks: ${o.roles.group?.[0] ?? ''}`),
      sections: (r) => [networksSection(r, t)], script: (r, _o, all) => networksScript(r, t, all),
    },
    multilevel: {
      theme: 'relations', name: t('Pessoas dentro de grupos (multinível)', 'People within groups (multilevel)'),
      question: t('A turma, a equipe ou a loja pesa no resultado?', 'Does the class, team or store weigh on the outcome?'),
      lead: t('Para quando as pessoas vêm de vários grupos. Mostra quanto o grupo pesa e o efeito de cada variável, sem tratar colegas como desconhecidos.', 'For when people come from several groups. Shows how much the group weighs and the effect of each variable, without treating groupmates as strangers.'),
      roles: [
        { key: 'outcome', label: t('O que você quer explicar', 'What you want to explain'), hint: '', kind: 'number', min: 1, max: 1 },
        { key: 'group', label: t('Grupo de cada pessoa', 'Group of each person'), hint: t('Turma, equipe, loja… Precisa ter 5 grupos ou mais.', 'Class, team, store… It needs 5 groups or more.'), kind: 'cluster', min: 1, max: 1 },
        { key: 'predictors', label: t('O que pode explicar', 'What may explain it'), hint: '', kind: 'any', min: 0, max: 15 },
        { key: 'slopes', label: t('Efeito que pode mudar de um grupo para outro', 'Effect that may change from one group to another'), hint: t('Até duas variáveis. Exemplo: em algumas turmas, estudar rende mais.', 'Up to two variables. Example: in some classes, studying pays off more.'), kind: 'number', min: 0, max: 2, more: true },
      ],
      defaults: { roles: {}, split: 'no' }, categories: ['predictors'], fields: [],
      choices: [{ key: 'split', label: t('Comparar', 'Compare'), options: [{ value: 'no', label: t('Todas as pessoas juntas (recomendado)', 'All people together (recommended)') }, { value: 'yes', label: t('Separar: dentro do grupo e entre grupos', 'Separately: within the group and between groups') }] }],
      plan(o, d) {
        const g = o.roles.group?.[0]
        const used = [...(o.roles.outcome ?? []), ...(o.roles.predictors ?? []), ...(o.roles.slopes ?? [])]
        if (!g || !o.roles.outcome?.length) return null
        const cols = [...used, g].map((name) => valuesOf(d, d.columns.find((c) => c.name === name)!))
        const seen = cols.at(-1)!.filter((_, r) => cols.every((c) => c[r] !== null))
        const [n, k] = [seen.length, new Set(seen).size]
        return enoughGroups(n, k) ? { text: t(`${n} pessoas em ${k} grupos, cerca de ${Math.round(n / k)} por grupo.`, `${n} people in ${k} groups, about ${Math.round(n / k)} per group.`) }
          : { text: t(`Sobram ${n} pessoas com todas as respostas, em ${k} grupos. São precisos 5 grupos ou mais, com 2 pessoas ou mais em média.`, `${n} people with all answers remain, in ${k} groups. It takes 5 groups or more, with 2 people or more on average.`), blocked: true }
      },
      title: (o) => t(`Pessoas em grupos: ${o.roles.outcome?.[0] ?? ''}`, `People in groups: ${o.roles.outcome?.[0] ?? ''}`),
      sections: (r) => [multilevelSection(r, t)], script: (r, _o, all) => multilevelScript(r, t, all),
    },
    canonical: {
      theme: 'relations', name: t('Correlação canônica', 'Canonical correlation'),
      question: t('Dois conjuntos de variáveis estão ligados?', 'Are two sets of variables linked?'),
      lead: t('Exemplo: hábitos de estudo, de um lado, e notas em várias matérias, do outro.', 'Example: study habits on one side, and grades in several subjects on the other.'),
      roles: [
        { key: 'first', label: t('Primeiro conjunto', 'First set'), hint: '', kind: 'number', min: 2, max: 20 },
        { key: 'second', label: t('Segundo conjunto', 'Second set'), hint: '', kind: 'number', min: 2, max: 20 },
      ],
      defaults: { roles: {} }, fields: [],
      title: (o) => t(`Correlação canônica: ${(o.roles.first ?? []).length} e ${(o.roles.second ?? []).length} variáveis`, `Canonical correlation: ${(o.roles.first ?? []).length} and ${(o.roles.second ?? []).length} variables`),
      sections: (r) => [canonicalSection(r, t)], script: (r, _o, all) => canonicalScript(r, t, all),
    },
    agreement: {
      theme: 'measure', name: t('Concordância', 'Agreement'),
      question: t('Os avaliadores concordam?', 'Do the raters agree?'),
      lead: t('Duas ou mais pessoas, ou aparelhos, avaliaram os mesmos casos. Vê se dão o mesmo resultado.', 'Two or more people, or devices, rated the same cases. Sees whether they give the same result.'),
      roles: [{ key: 'raters', label: t('Avaliadores', 'Raters'), hint: t('Uma coluna por avaliador; cada linha é um caso avaliado por todos.', 'One column per rater; each row is a case rated by all.'), kind: 'any', min: 2, max: 20 }],
      defaults: { roles: {}, scale: 'number' }, fields: [],
      choices: [{ key: 'scale', label: t('O que cada um anotou', 'What each one wrote down'), when: (o) => (o.roles.raters ?? []).length > 1, options: [{ value: 'number', label: t('Uma nota ou medida', 'A score or measure') }, { value: 'order', label: t('Categorias em ordem, como leve, médio e grave', 'Ordered categories, such as mild, medium and severe') }, { value: 'category', label: t('Categorias sem ordem', 'Categories without order') }] }],
      plan(o, d) {
        const names = o.roles.raters ?? []
        if (names.length < 2) return null
        if (names.some((n) => isText(d, n))) {
          if (names.some((n) => levels(d, n).length > 12)) return { text: t('Há categorias demais em uma das colunas. São aceitas até 12.', 'There are too many categories in one of the columns. Up to 12 are accepted.'), blocked: true }
          if (o.scale !== 'category') return { text: t('As colunas têm texto: será usado o kappa, sem contar a ordem. Para contar a ordem, troque os textos por números em Preparar os dados.', 'The columns have text: kappa will be used, without counting the order. To count the order, replace the texts with numbers in Prepare the data.') }
        }
        if (o.scale !== 'number' && names.some((n) => levels(d, n).length > 12)) return { text: t('Há valores diferentes demais para tratar como categorias. Escolha “Uma nota ou medida”.', 'There are too many different values to treat as categories. Choose “A score or measure”.'), blocked: true }
        return { text: o.scale === 'number' ? t('Será usado o ICC.', 'The ICC will be used.') : names.length > 2 ? t('Será usado o kappa de Fleiss, que não conta a ordem.', "Fleiss' kappa will be used, which does not count the order.") : t('Será usado o kappa de Cohen.', "Cohen's kappa will be used.") }
      },
      title: (o) => t(`Concordância: ${(o.roles.raters ?? []).join(', ')}`, `Agreement: ${(o.roles.raters ?? []).join(', ')}`),
      sections: (r) => [agreementSection(r, t)], script: (r, _o, all) => agreementScript(r, t, all),
    },
    roc: {
      theme: 'measure', name: t('Curva ROC', 'ROC curve'),
      question: t('A partir de que valor devo decidir?', 'From which value should I decide?'),
      lead: t('Vê se um número, como uma pontuação, separa dois grupos, e sugere o corte.', 'Sees whether a number, such as a score, separates two groups, and suggests the cut-off.'),
      roles: [
        { key: 'outcome', label: t('O que se quer descobrir (duas respostas)', 'What you want to find out (two answers)'), hint: t('Exemplo: comprou ou não.', 'Example: bought or not.'), kind: 'category', min: 1, max: 1 },
        { key: 'tests', label: t('Números que podem apontar', 'Numbers that may point to it'), hint: '', kind: 'number', min: 1, max: 5 },
      ],
      defaults: { roles: {}, target: 'last' }, fields: [], choices: [target],
      plan: (o, d) => two(o, d, o.roles.outcome?.[0]),
      title: (o) => t(`Curva ROC: ${o.roles.outcome?.[0] ?? ''}`, `ROC curve: ${o.roles.outcome?.[0] ?? ''}`),
      sections: (r) => [rocSection(r, t)], script: (r, _o, all) => rocScript(r, t, all),
    },
    survival: {
      theme: 'time', name: t('Tempo até acontecer', 'Time until it happens'),
      question: t('Quanto tempo leva até acontecer?', 'How long does it take to happen?'),
      lead: t('Exemplo: meses até o cliente cancelar. Conta também quem ainda não cancelou. É a análise de sobrevivência.', 'Example: months until the customer cancels. Also counts those who have not cancelled yet. It is survival analysis.'),
      roles: [
        { key: 'time', label: t('Tempo observado', 'Observed time'), hint: t('Quanto tempo cada pessoa foi acompanhada.', 'How long each person was followed.'), kind: 'number', min: 1, max: 1 },
        { key: 'event', label: t('Aconteceu? (duas respostas)', 'Did it happen? (two answers)'), hint: '', kind: 'category', min: 1, max: 1 },
        { key: 'group', label: t('Comparar grupos', 'Compare groups'), hint: t('Deixe em branco se não houver.', 'Leave blank if there is none.'), kind: 'category', min: 0, max: 1 },
        { key: 'covariates', label: t('O que mais pode apressar ou atrasar', 'What else may speed it up or delay it'), hint: t('Entram na regressão de Cox.', 'They enter the Cox regression.'), kind: 'any', min: 0, max: 20, more: true },
      ],
      defaults: { roles: {}, target: 'last' }, fields: [], choices: [target], categories: ['covariates'],
      plan(o, d) {
        const time = d.columns.find((c) => c.name === o.roles.time?.[0])
        if (time && valuesOf(d, time).some((v) => typeof v === 'number' && v < 0)) return { text: t('Há tempos negativos nesta coluna. Corrija-os antes.', 'There are negative times in this column. Correct them first.'), blocked: true }
        return two(o, d, o.roles.event?.[0])
      },
      title: (o) => t(`Tempo até acontecer: ${o.roles.event?.[0] ?? ''}`, `Time until it happens: ${o.roles.event?.[0] ?? ''}`),
      sections: (r) => [survivalSection(r, t)], script: (r, _o, all) => survivalScript(r, t, all),
    },
    series: {
      theme: 'time', name: t('Série no tempo', 'Time series'),
      question: t('O que esperar dos próximos meses?', 'What to expect in the coming months?'),
      lead: t('Lê uma coluna em ordem de tempo, vê se sobe ou desce e faz uma previsão.', 'Reads a column in time order, sees whether it goes up or down and makes a forecast.'),
      roles: [{ key: 'value', label: t('Coluna, com uma linha por momento', 'Column, with one row per moment'), hint: t('As linhas precisam estar da mais antiga à mais nova.', 'The rows must go from oldest to newest.'), kind: 'number', min: 1, max: 1 }],
      defaults: { roles: {}, period: 0, ahead: 6 },
      fields: [{ key: 'period', label: t('Quantos momentos tem um ciclo', 'How many moments a cycle has'), min: 0, max: 60, hint: t('12 para meses em um ano, 4 para trimestres, 7 para dias da semana. 0 se não há estações.', '12 for months in a year, 4 for quarters, 7 for days of the week. 0 if there are no seasons.') }, { key: 'ahead', label: t('Quantos momentos prever', 'How many moments to forecast'), min: 1, max: 36, hint: t('Quanto mais longe, menos certeza.', 'The farther, the less certainty.') }],
      plan(o, d) {
        const c = d.columns.find((x) => x.name === o.roles.value?.[0])
        if (!c) return null
        const n = valuesOf(d, c).filter((v) => v !== null).length
        return n > 2000 ? { text: t('Esta coluna tem mais de 2.000 momentos. Use um trecho mais recente.', 'This column has more than 2,000 moments. Use a more recent stretch.'), blocked: true } : { text: t('As linhas serão lidas como momentos seguidos. Se cada linha é uma pessoa, esta análise não serve.', 'The rows will be read as consecutive moments. If each row is a person, this analysis does not fit.') }
      },
      title: (o) => t(`Série no tempo: ${o.roles.value?.[0] ?? ''}`, `Time series: ${o.roles.value?.[0] ?? ''}`),
      sections: (r) => [seriesSection(r, t)], script: (r, _o, all) => seriesScript(r, t, all),
    },
    meta: {
      theme: 'measure', name: t('Meta-análise', 'Meta-analysis'),
      question: t('O que dizem vários estudos juntos?', 'What do several studies say together?'),
      lead: t('Cada linha dos dados é um estudo. Junta os resultados em um só e vê se eles combinam.', 'Each row of the data is a study. Combines the results into one and sees whether they agree.'),
      roles: [
        { key: 'effect', label: t('Resultado de cada estudo', 'Result of each study'), hint: '', kind: 'number', min: 1, max: 1 },
        { key: 'precision', label: t('Erro-padrão, ou número de pessoas se o resultado for uma correlação', 'Standard error, or number of people if the result is a correlation'), hint: '', kind: 'number', min: 1, max: 1 },
        { key: 'study', label: t('Nome do estudo', 'Name of the study'), hint: t('Opcional, para o gráfico.', 'Optional, for the chart.'), kind: 'any', min: 0, max: 1 },
      ],
      defaults: { roles: {}, kind: 'effect' }, fields: [],
      choices: [{ key: 'kind', label: t('O resultado de cada estudo é', 'The result of each study is'), when: () => true, options: [{ value: 'effect', label: t('Um efeito com erro-padrão', 'An effect with standard error') }, { value: 'r', label: t('Uma correlação com o número de pessoas', 'A correlation with the number of people') }] }],
      plan(o, d) {
        const get = (k: string) => { const c = d.columns.find((x) => x.name === o.roles[k]?.[0]); return c ? (valuesOf(d, c).filter((v) => typeof v === 'number') as number[]) : null }
        const [e, s] = [get('effect'), get('precision')]
        if (!e || !s) return null
        if (o.kind === 'r' && e.some((v) => Math.abs(v) >= 1)) return { text: t('Uma correlação fica entre −1 e 1. Esta coluna tem valores fora disso.', 'A correlation is between −1 and 1. This column has values outside that.'), blocked: true }
        if (o.kind === 'r' && s.some((v) => v <= 3)) return { text: t('Aqui a segunda coluna é o número de pessoas de cada estudo, e precisa passar de 3.', 'Here the second column is the number of people in each study, and must be above 3.'), blocked: true }
        if (o.kind === 'effect' && s.some((v) => v <= 0)) return { text: t('O erro-padrão precisa ser maior que zero.', 'The standard error must be greater than zero.'), blocked: true }
        return e.length < 3 ? { text: t('São precisos ao menos três estudos.', 'At least three studies are needed.'), blocked: true } : { text: t(`${Math.min(e.length, s.length)} estudos, um por linha.`, `${Math.min(e.length, s.length)} studies, one per row.`) }
      },
      title: (o) => t(`Meta-análise: ${o.roles.effect?.[0] ?? ''}`, `Meta-analysis: ${o.roles.effect?.[0] ?? ''}`),
      sections: (r) => [metaSection(r, t)], script: (r, o, all) => metaScript(r, o as never, t, all),
    },
  }
}
