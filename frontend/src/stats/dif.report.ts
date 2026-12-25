import type { T } from '../i18n.ts'
import type { Cell, Section } from '../report/types.ts'
import { list2r, text2r } from './columns.ts'
import type { Dif } from './dif.ts'
import { cases, from } from './text.ts'

export function difSection(r: Dif, t: T): Section {
  const names = r.groups.map((g) => g.name)
  const bad = r.items.filter((i) => i.flagged)
  const slight = r.items.filter((i) => !i.flagged && i.holm < 0.05)
  const a = r.aligned
  const side = (i: Dif['items'][number]) => { const [low, high] = [Math.min(...i.adjusted), Math.max(...i.adjusted)]; return { high: names[i.adjusted.indexOf(high)], low: names[i.adjusted.indexOf(low)] } }
  return {
    id: 'dif', group: 'data', title: t(`Perguntas iguais para todos: ${r.group}`, `Questions equal for everyone: ${r.group}`),
    lead: `${t('Compara pessoas com a mesma pontuação no conjunto. Se, mesmo assim, um grupo responde diferente a uma pergunta, ela não funciona igual para todos.', 'Compares people with the same score on the set. If, even so, one group answers a question differently, it does not work the same for everyone.')} ${cases(r.n, r.excluded, t)}`,
    criteria: [
      from('swaminathan1990', t('Valor-p abaixo de 0,05: a resposta depende do grupo, mesmo com a mesma pontuação. Corrigido por Holm, porque são várias perguntas.', 'P-value below 0.05: the answer depends on the group, even with the same score. Corrected by Holm, because there are several questions.')),
      from('jodoin2001', t('Tamanho: ganho de R² abaixo de 0,035 é desprezível; de 0,035 a 0,070, moderado; daí para cima, grande.', 'Size: R² gain below 0.035 is negligible; from 0.035 to 0.070, moderate; from there up, large.')),
      ...(a ? [from('asparouhov2014', t('Alinhamento: acha a média de cada grupo que deixa as perguntas o mais parecidas possível, sem exigir que sejam iguais.', 'Alignment: finds the mean of each group that makes the questions as alike as possible, without requiring them to be equal.'))] : []),
    ],
    tables: [
      {
        title: t('Que perguntas mudam conforme o grupo?', 'Which questions change with the group?'), corner: t('Pergunta', 'Question'),
        columns: [t('Ganho de R²', 'R² gain'), t('Valor-p corrigido', 'Corrected p-value'), t('Leitura', 'Reading'), ...names.map((n) => t(`Média ajustada: ${n}`, `Adjusted mean: ${n}`))],
        rows: r.items.map((i) => ({ head: i.name, cells: [{ v: i.effect }, { v: i.holm, p: true }, i.flagged ? { v: i.effect >= 0.07 ? t('mudança grande', 'large change') : t('mudança moderada', 'moderate change'), status: 'warn', tag: ' ' } : i.holm < 0.05 ? { v: t('mudança desprezível', 'negligible change') } : { v: t('funciona igual', 'works the same'), status: 'ok', tag: ' ' }, ...i.adjusted.map((v): Cell => ({ v, digits: 2 }))] as Cell[] })),
        note: t(`Média ajustada: a resposta de cada grupo para pessoas com a mesma pontuação.${r.removed.length ? ` A pontuação que serve de base ficou sem ${r.removed.join(', ')}.` : ''}`, `Adjusted mean: the answer of each group for people with the same score.${r.removed.length ? ` The score used as the base left out ${r.removed.join(', ')}.` : ''}`),
      },
      {
        title: t('A mudança é a mesma em todos os níveis?', 'Is the change the same at all levels?'), corner: t('Pergunta', 'Question'), detail: true, columns: [t('Sempre para o mesmo lado (valor-p)', 'Always to the same side (p-value)'), t('Varia com a pontuação (valor-p)', 'Varies with the score (p-value)')],
        rows: r.items.map((i) => ({ head: i.name, cells: [{ v: i.uniform, p: true }, { v: i.nonuniform, p: true }] })),
        note: t('Valores sem correção. Chamam-se funcionamento diferencial uniforme e não uniforme.', 'Uncorrected values. They are called uniform and nonuniform differential functioning.'),
      },
      ...(a ? [{
        title: t('As médias dos grupos, já com as perguntas alinhadas', 'The group means, with the questions aligned'), corner: r.group, columns: [t('Pessoas', 'People'), t('Média alinhada', 'Aligned mean'), t('Desvio-padrão', 'Standard deviation'), t('Média simples', 'Simple mean')],
        rows: r.groups.map((g, i) => ({ head: g.name, cells: [{ v: g.n, digits: 0 }, { v: a.mean[i] }, { v: a.sd[i] }, { v: a.raw[i] }] })),
        note: t(`A média alinhada está em desvios-padrão de ${names[0]}, que vale 0. É uma descrição: não há teste entre as médias.`, `The aligned mean is in standard deviations of ${names[0]}, which is 0. It is a description: there is no test between the means.`),
      }] : []),
    ],
    advice: [
      ...bad.map((i) => { const s = side(i); return t(`${i.name}: com a mesma pontuação, “${s.high}” responde mais alto que “${s.low}”. Releia a pergunta pensando nesses dois grupos.`, `${i.name}: with the same score, “${s.high}” answers higher than “${s.low}”. Reread the question thinking of these two groups.`) }),
      bad.length ? t('Antes de comparar as médias dos grupos, refaça a conta sem essas perguntas e veja se a conclusão muda.', 'Before comparing the group means, redo the calculation without these questions and see whether the conclusion changes.') : t('Nenhuma pergunta muda de forma importante entre os grupos. A comparação das médias fica mais segura.', 'No question changes in an important way between the groups. Comparing the means becomes safer.'),
      slight.length ? t(`${slight.map((i) => i.name).join(', ')}: há diferença, mas pequena demais para pesar.`, `${slight.map((i) => i.name).join(', ')}: there is a difference, but too small to matter.`) : '',
      r.failed.length ? t(`Sem solução em ${r.failed.join(', ')}: a pontuação já diz a resposta. Junte respostas raras ou use mais perguntas.`, `No solution for ${r.failed.join(', ')}: the score already tells the answer. Merge rare answers or use more questions.`) : '',
      2 * bad.length > r.items.length ? t('A maioria das perguntas muda, e a pontuação que serve de base também fica duvidosa. Trate este resultado com cautela.', 'Most questions change, and the score used as the base also becomes doubtful. Treat this result with caution.') : '',
    ].filter(Boolean),
  }
}
export function difScript(r: Dif, t: T, all: string): string {
  const names = r.items.map((i) => i.name)
  return `# ${t('Perguntas que mudam conforme o grupo (regressão logística)', 'Questions that change with the group (logistic regression)')}
d <- na.omit(${all}[${list2r([...names, r.group])}])
g <- factor(d[[${text2r(r.group)}]]); fora <- ${r.removed.length ? list2r(r.removed) : 'character()'}
nagelkerke <- function(a, b, z, n) (exp(2 * (z - a) / n) - exp(2 * (z - b) / n)) / (1 - exp(2 * z / n))
for (k in ${list2r(names)}) {
  p <- as.numeric(scale(rowSums(d[setdiff(${list2r(names)}, setdiff(fora, k))]))); y <- factor(d[[k]])
  f <- function(m) if (nlevels(y) == 2) glm(m, family = binomial) else MASS::polr(m, start = c(rep(0, ncol(model.matrix(m)) - 1), qlogis(head(cumsum(table(y)) / length(y), -1))), control = list(reltol = 1e-12, maxit = 1000))
  l <- sapply(lapply(c(y ~ 1, y ~ p, y ~ p * g), f), function(m) as.numeric(logLik(m)))
  cat(k, 2 * (l[3] - l[2]), pchisq(2 * (l[3] - l[2]), 2 * (nlevels(g) - 1), lower.tail = FALSE), nagelkerke(l[2], l[3], l[1], length(y)), "\\n")
}
${r.aligned ? `# ${t('Médias alinhadas; requer', 'Aligned means; requires')} install.packages(c("lavaan", "sirt"))
if (requireNamespace("lavaan", quietly = TRUE) && requireNamespace("sirt", quietly = TRUE)) {
  x <- setNames(d[${list2r(names)}], paste0("i", ${names.length === 1 ? '1' : `1:${names.length}`})); j <- ncol(x)
  e <- t(sapply(levels(g), function(k) { m <- lavaan::parameterEstimates(lavaan::cfa(paste("f =~", paste(names(x), collapse = " + ")), x[g == k, ], std.lv = TRUE, meanstructure = TRUE)); c(m$est[m$op == "=~"], m$est[m$op == "~1"][1:j]) }))
  a <- sirt::invariance.alignment(e[, 1:j], e[, j + 1:j], wgt = matrix(sqrt(table(g)), nlevels(g), j), align.pow = c(.5, .5), eps = .001, fixed = TRUE)
  print(a$pars)
}
` : ''}`
}
