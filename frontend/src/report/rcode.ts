import type { T } from '../i18n.ts'
import type { Copula } from '../analyses/copula.ts'
import type { Cta } from '../analyses/cta.ts'
import type { Curves } from '../analyses/curves.ts'
import type { Fimix } from '../analyses/fimix.ts'
import type { Groups } from '../analyses/groups.ts'
import type { Nca } from '../analyses/nca.ts'
import type { Pos } from '../analyses/pos.ts'
import type { Pcm } from '../analyses/pcm.ts'
import { productItems, sharedErrors } from '../core/semChecks.ts'
import type { Cbsem } from '../analyses/cbsem.ts'
import type { Qca } from '../analyses/qca.ts'
import type { Nested } from '../analyses/nested.ts'
import type { Simulation } from '../analyses/simulation.ts'
import type { Tree } from '../analyses/tree.ts'
import type { Redundancy } from '../analyses/redundancy.ts'
import type { Prediction } from '../contract/engine.ts'
import type { EngineInput } from '../model/toEngine.ts'
import type { BootstrapSummary } from '../state/project.ts'

/** Nome seguro no R e no seminr: letras sem acento, números, ponto e sublinhado. */
export function safeNames(names: string[], taken: Set<string> = new Set()): string[] {
  return names.map((n) => {
    const plain = n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9_.]+/g, '_').replace(/^_+|_+$/g, '')
    const base = /^[A-Za-z]/.test(plain) ? plain : `v_${plain}`
    let out = base
    for (let i = 2; taken.has(out.toLowerCase()); i++) out = `${base}_${i}`
    taken.add(out.toLowerCase())
    return out
  })
}

interface Names {
  item: Map<string, string>
  construct: Map<string, string>
}
function rNames(input: EngineInput): Names {
  const { spec, label } = input
  const cs = [...spec.constructs, ...(spec.dimensions ?? [])].map((c) => c.id)
  const constructs = safeNames(cs.map((id) => label[id]))
  // Item e constructo com o mesmo nome confundem o seminr; por isso `taken` é exato aqui.
  const used = new Set<string>()
  const items = safeNames(spec.indicators.map((id) => label[id]), used).map((n) => (constructs.includes(n) ? `${n}_item` : n))
  return { construct: new Map(cs.map((id, i) => [id, constructs[i]])), item: new Map(spec.indicators.map((id, i) => [id, items[i]])) }
}

/** Colunas usadas pelo modelo, com os nomes do script e ausentes como célula vazia. */
export function rData(input: EngineInput): string {
  const { item } = rNames(input)
  const { indicators } = input.spec
  const n = input.data[0]?.length ?? 0
  // Os pesos amostrais, se houver, são a última coluna.
  const lines = [[...indicators.map((i) => item.get(i)!), ...(input.spec.weighted ? ['sampling_weight'] : [])].join(',')]
  for (let r = 0; r < n; r++) lines.push(input.data.map((c) => c[r] ?? '').join(','))
  return lines.join('\n') + '\n'
}

/** Nomes dos objetos e arquivos do código R, no idioma da interface. */
export const rObjects = (t: T) => ({
  data: t('dados', 'mydata'),
  model: t('modelo', 'model'),
  measurement: t('mensuracao', 'measurement'),
  structure: t('estrutura', 'structure'),
  summary: t('resumo', 'results'),
  dataFile: t('dados.csv', 'mydata.csv'),
  scriptFile: t('modelo.R', 'model.R'),
})

/** O grupo de cada linha vai no próprio script: a coluna que os separa não está no CSV. */
function compared(g: Groups, casewise: boolean, r: ReturnType<typeof rObjects>, t: T): string {
  const name = t('grupo', 'group')
  const wrap = (v: number[]) => v.join(', ').replace(/(.{1,90}), /g, '$1,\n    ')
  return `
# ${t('Comparação de grupos', 'Group comparison')}: ${g.column.replace(/[\r\n]+/g, ' ')}, ${t('grupo', 'group')} 1 = ${g.a.name.replace(/[\r\n]+/g, ' ')}, ${t('grupo', 'group')} 2 = ${g.b.name.replace(/[\r\n]+/g, ' ')}
${name} <- rep(
  c(${wrap(g.runs.map((x) => x[0]))}),
  times = c(${wrap(g.runs.map((x) => x[1]))})
)
${casewise ? `${name} <- ${name}[as.integer(rownames(${r.data}))]\n` : ''}${t('juntos', 'both')} <- rerun(${r.model}, data = ${r.data}[${name} > 0, ])
${t('comparacao', 'comparison')} <- estimate_pls_mga(${t('juntos', 'both')}, ${name}[${name} > 0] == 1, nboot = ${g.samples + g.failed}, seed = ${g.seed})
print(${t('comparacao', 'comparison')})
`
}

type Options = Parameters<typeof rScript>[1]
/** O que o relatório traz além da estimação: sempre o que sai do próprio modelo e, das análises, só as já feitas. */
function followUps(input: EngineInput, o: Options, itemsOf: (construct: string) => string, name: (id: string) => string, r: ReturnType<typeof rObjects>, t: T): string {
  const { spec } = input
  const item = (id: string) => rNames(input).item.get(id)!
  const q = (id: string) => `"${name(id)}"`
  const out: string[] = []
  const scores = t('escores', 'scores')
  const nca = o.analyses?.nca as Nca | undefined
  const curves = o.analyses?.curves as Curves | undefined
  const groups = o.analyses?.groups as Groups | undefined
  if (!spec.interactions.length && !spec.consistent && !spec.dimensions)
    out.push(`# ${t('Importância e desempenho: pesos sem padronização e indicadores de 0 a 100', 'Importance and performance: unstandardized weights and indicators from 0 to 100')}
x <- as.data.frame(lapply(${r.data}, function(v) replace(v, is.na(v), mean(v, na.rm = TRUE))), check.names = FALSE)
${t('nota', 'mark')} <- sapply(x, function(v) 100 * (mean(v) - min(v)) / (max(v) - min(v)))
${t('desvio', 'spread')} <- sapply(x, function(v) 100 * sd(v) / (max(v) - min(v)))
w <- ${r.model}$outer_weights
w <- w / ${t('desvio', 'spread')}[rownames(w)]
${t('desempenho', 'performance')} <- colSums(w * ${t('nota', 'mark')}[rownames(w)]) / colSums(w)
sd_${scores} <- 1 / abs(colSums(w))
${t('importancia', 'importance')} <- ${r.summary}$total_effects
class(${t('importancia', 'importance')}) <- "matrix"
${t('importancia', 'importance')} <- sweep(sweep(${t('importancia', 'importance')}, 2, sd_${scores}[colnames(${t('importancia', 'importance')})], "*"), 1, sd_${scores}[rownames(${t('importancia', 'importance')})], "/")
print(${t('desempenho', 'performance')})
print(${t('importancia', 'importance')})`)
  for (const i of spec.interactions)
    for (const [, to] of spec.paths.filter(([a]) => a === i.id))
      out.push(`# ${t('Efeito e intervalo de confiança conforme o moderador (Johnson-Neyman)', 'Effect and confidence interval by the moderator (Johnson-Neyman)')}
${t('nivel', 'level')} <- seq(-3, 3, by = 0.5)
print(t(sapply(${t('nivel', 'level')}, function(v) {
  e <- bootstrap$boot_paths[${q(i.iv)}, ${q(to)}, ] + v * bootstrap$boot_paths[${q(i.id)}, ${q(to)}, ]
  c(${t('nivel', 'level')} = v, quantile(e, c(0.025, 0.5, 0.975)))
})))`)
  if (o.prediction?.cvpat && !spec.consistent && !spec.dimensions)
    out.push(`# CVPAT (${t('requer', 'requires')} install.packages("seminrExtras"))
print(seminrExtras::assess_cvpat(${r.model}, seed = ${o.prediction.seed}, technique = ${o.prediction.technique === 'direct' ? 'predict_DA' : 'predict_EA'}, noFolds = ${o.prediction.folds}, reps = ${o.prediction.reps}, cores = 1))`)
  if (o.analyses?.models && !spec.consistent)
    out.push(`# ${t('Comparar modelos: rode o script de cada um e use', 'To compare models: run the script of each one and use')}
#   seminrExtras::assess_cvpat_compare(${t('modelo_1, modelo_2', 'model_1, model_2')}, noFolds = 10, reps = 10)`)
  if (curves?.paths.length)
    out.push(`# ${t('Relações em curva: um termo ao quadrado por vez', 'Curved relationships: one squared term at a time')}
for (p in list(${curves.paths.map((p) => `c(${q(p.from)}, ${q(p.to)})`).join(', ')})) {
  ${t('quadrado', 'squared')} <- paste0(p[1], "*", p[1])
  m <- estimate_pls(
    ${r.data}, do.call(constructs, c(unclass(${r.measurement}), list(quadratic_term(p[1], method = two_stage)))),
    rbind(${r.structure}, relationships(paths(${t('quadrado', 'squared')}, p[2]))),
    inner_weights = ${r.model}$settings$inner_weights, maxIt = ${spec.maxIterations}, stopCriterion = ${spec.stopCriterion}
  )
  b <- bootstrap_model(m, nboot = ${curves.samples + curves.failed}, seed = ${curves.seed})$boot_paths[${t('quadrado', 'squared')}, p[2], ]
  cat(p, m$path_coef[${t('quadrado', 'squared')}, p[2]], "sd", sd(b), "\\n")
}`)
  const formative = o.analyses?.redundancy as Redundancy | undefined
  if (formative) {
    out.push(`# ${t('Análise de redundância: ponha em dados$global a coluna', 'Redundancy analysis: put in mydata$global the column')} ${JSON.stringify(formative.column)} ${t('e rode', 'and run')}
#   m <- estimate_pls(${r.data}, constructs(composite("F", c(${itemsOf(formative.construct)}), weights = mode_B), composite("G", single_item("global"))), relationships(paths("F", "G")))
#   print(m$path_coef)`)
  }
  const inside = o.analyses?.nested as Nested | undefined
  if (inside) out.push(`# ${t('Pessoas dentro de grupos: ponha em dados$grupo a coluna', 'People within groups: put in mydata$group the column')} ${JSON.stringify(inside.column)} ${t('e rode (requer', 'and run (requires')} install.packages("lmerTest"))
#   e <- data.frame(${r.model}$construct_scores, ${t('grupo', 'group')} = ${r.data}$${t('grupo', 'group')}, check.names = FALSE)
${[...new Set(spec.paths.map(([, b]) => b))].map((b) => `#   print(summary(lmerTest::lmer(\`${name(b)}\` ~ ${spec.paths.filter(([, x]) => x === b).map(([a]) => `\`${name(a)}\``).join(' + ')} + (1 | ${t('grupo', 'group')}), e)))`).join('\n')}`)
  const sim = o.analyses?.simulation as Simulation | undefined
  if (sim) out.push(`# ${t('Simulação de poder: pesquisas sorteadas dos dados, cada uma com bootstrapping', 'Power simulation: studies drawn from the data, each one with bootstrapping')}
${t('simula', 'simulate')} <- function(n, ${t('pesquisas', 'studies')} = ${sim.samples}, nboot = 100) {
  x <- ${t('sapply(seq_len(pesquisas)', 'sapply(seq_len(studies)')}, function(i) {
    set.seed(${sim.seed} + i)
    d <- ${r.data}[sample(nrow(${r.data}), n, replace = TRUE), ]
    b <- suppressMessages(rerun(${r.model}, data = d))$path_coef
    s <- replicate(nboot, suppressMessages(rerun(${r.model}, data = d[sample(n, n, replace = TRUE), ]))$path_coef)
    abs(b) > qt(0.975, n - 1) * apply(s, 1:2, sd)
  }, simplify = "array")
  apply(x, 1:2, mean)
}
# ${t('Leva muitos minutos por tamanho; tire o # para rodar', 'Takes many minutes per size; remove the # to run')}${sim.strength < 100 ? t(' (usa os caminhos como foram encontrados)', ' (uses the paths as they were found)') : ''}
# print(${t('simula', 'simulate')}(${sim.n}))`)
  const cop = o.analyses?.copula as Copula | undefined
  if (cop) out.push(`# ${t('Endogeneidade: cópula gaussiana com a função acumulada ajustada, uma origem por vez', 'Endogeneity: Gaussian copula with the adjusted cumulative function, one source at a time')}
${scores} <- as.data.frame(${r.model}$construct_scores)
${t('copula', 'copula_term')} <- function(v) { n <- length(v); qnorm(1 / (2 * n) + (n - 1) / n * ecdf(round(v, 10))(round(v, 10))) }
${t('estima', 'fit')} <- function(d, y, x, k) coef(lm(.y ~ ., data.frame(.y = d[[y]], d[x], .g = ${t('copula', 'copula_term')}(d[[k]]), check.names = FALSE)))[c(k, ".g")]
for (k in list(${cop.single.map((p) => `list(${q(p.to)}, c(${spec.paths.filter(([, b]) => b === p.to).map(([a]) => q(a)).join(', ')}), ${q(p.from)})`).join(', ')})) {
  b <- sapply(seq_len(${cop.samples + cop.failed}), function(i) { set.seed(${cop.seed} + i); ${t('estima', 'fit')}(${scores}[sample(nrow(${scores}), replace = TRUE), ], k[[1]], k[[2]], k[[3]]) })
  e <- ${t('estima', 'fit')}(${scores}, k[[1]], k[[2]], k[[3]])
  cat("${t('copula', 'copula')}:", k[[3]], "->", k[[1]], e, "t =", e[2] / sd(b[2, ]), "\\n")
}`)
  if (cop?.hausman)
    for (const to of new Set(cop.hausman.map((h) => h.to))) {
      const tests = cop.hausman.filter((h) => h.to === to)
      const from = spec.paths.filter(([, b]) => b === to).map(([a]) => a)
      const outside = [...from.filter((a) => !tests.some((h) => h.from === a)), ...tests[0].instruments]
      out.push(`# ${t('Teste de Hausman: os antecedentes indiretos servem de instrumentos', 'Hausman test: the indirect antecedents serve as instruments')}
hausman <- function(d) {
  ${t('origens', 'sources')} <- d[c(${from.map(q).join(', ')})]
  for (k in c(${tests.map((h) => q(h.from)).join(', ')})) ${t('origens', 'sources')}[[paste0("${t('residuo', 'residual')}_", k)]] <- resid(lm(.y ~ ., data.frame(.y = d[[k]], d[c(${outside.map(q).join(', ')})])))
  coef(lm(.y ~ ., data.frame(.y = d[[${q(to)}]], ${t('origens', 'sources')})))
}
b <- sapply(seq_len(${cop.samples + cop.failed}), function(i) { set.seed(${cop.seed} + i); hausman(${scores}[sample(nrow(${scores}), replace = TRUE), ]) })
print(cbind(${t('coeficiente', 'coefficient')} = hausman(${scores}), t = hausman(${scores}) / apply(b, 1, sd)))`)
    }
  const fim = o.analyses?.fimix as Fimix | undefined
  if (fim && !spec.consistent && !spec.dimensions)
    out.push(`# FIMIX-PLS (${t('requer', 'requires')} install.packages("seminrExtras")). ${t('O MDL5 do pacote usa outra penalidade.', 'The MDL5 of the package uses another penalty.')}
print(seminrExtras::assess_fimix_compare(${r.model}, K_range = 2:5, nstart = ${fim.samples}, seed = ${fim.seed})$fit_table)`)
  const seg = o.analyses?.pos as Pos | undefined
  if (seg && !spec.consistent && !spec.dimensions && !spec.interactions.length)
    out.push(`# PLS-POS: ${t('no R, pode levar horas; por isso, só uma partida e com limite de trocas', 'in R, it may take hours; so, a single start and a limit of moves')}
# print(seminrExtras::assess_pos(${r.model}, K = ${seg.segments.length}, nstart = 1, max_iter = 100, seed = ${seg.seed + 1}))`)
  if (o.analyses?.cta && !spec.dimensions)
    out.push(`# ${t('Reflexivo ou formativo', 'Reflective or formative')}: CTA-PLS (${t('requer', 'requires')} install.packages("seminrExtras"))
print(seminrExtras::assess_cta(${r.model}, nboot = ${(o.analyses.cta as Cta).samples}, seed = ${(o.analyses.cta as Cta).seed}))`)
  const mediator = o.analyses?.pcm as Pcm | undefined
  if (mediator && !spec.consistent && !spec.dimensions && !spec.interactions.length)
    out.push(`# ${t('Contribuição do mediador', 'Contribution of the mediator')}: PCM (${t('requer', 'requires')} install.packages("seminrExtras"))
set.seed(${mediator.seed})
print(seminrExtras::assess_pcm(${r.model}, noFolds = ${mediator.folds}, reps = ${mediator.samples}))`)
  const sets = o.analyses?.qca as Qca | undefined
  if (sets) {
    const f = t('conjuntos', 'sets')
    const cut = `incl.cut = ${sets.cut.consistency}, n.cut = ${sets.cut.cases}, pri.cut = ${sets.cut.pri}`
    out.push(`# ${t('Combinações que bastam', 'Combinations that are enough')}: fsQCA (${t('requer', 'requires')} install.packages("QCA"))
library(QCA)
${f} <- as.data.frame(lapply(as.data.frame(${r.model}$construct_scores)[c(${[...sets.conditions, sets.outcome].map(q).join(', ')})], function(v) {
  a <- quantile(v, c(0.05, 0.5, 0.95))
  m <- calibrate(v, thresholds = paste0("e=", a[1], ", c=", a[2], ", i=", a[3]))
  ifelse(abs(m - 0.5) < 1e-9, 0.501, m)
}))
names(${f}) <- c(${sets.conditions.map((_, i) => `"C${i + 1}"`).join(', ')}, "Y")  # ${t('na mesma ordem da linha acima', 'in the same order as above')}
for (y in c("Y", "~Y")) {
  tv <- truthTable(${f}, outcome = y, conditions = "${sets.conditions.map((_, i) => `C${i + 1}`).join(', ')}", ${cut})
  print(tv)
  if (any(tv$tt$OUT == "1")) {
    print(minimize(tv, details = TRUE))
    print(minimize(tv, include = "?", details = TRUE))  # ${t('solução enxuta', 'lean solution')}
  }
}`)
  }
  const factor = o.analyses?.cbsem as Cbsem | undefined
  if (factor || o.analyses?.invariance) {
    const drawing = t('fatores', 'factors')
    const measured = [...spec.constructs, ...(spec.dimensions ?? [])].map((c) => `${name(c.id)} =~ ${itemsOf(c.id).replace(/"/g, '').replace(/, /g, ' + ')}`)
    const F = (id: string) => (spec.interactions.some((x) => x.id === id) ? `mod${spec.interactions.findIndex((x) => x.id === id) + 1}` : name(id))
    const products = factor ? spec.interactions.map((x) => ({ id: F(x.id), items: factor.full.coefficients.filter((c) => c.kind === 'load' && c.from === x.id).map((c) => c.to) })) : []
    const column = new Map(products.flatMap((x, i) => x.items.map((k, j) => [k, `prod${i + 1}_${j + 1}`] as const)))
    const single = new Set(spec.constructs.filter((c) => c.items.length === 1).map((c) => c.items[0]))
    const extra = [...products.map((x) => `${x.id} =~ ${x.items.map((k) => column.get(k)).join(' + ')}`), ...sharedErrors(products.map((x) => x.items), single).map(([a, b]) => `${column.get(a)} ~~ ${column.get(b)}`)]
    const center = t('centrar', 'center')
    if (products.length) out.push(`# ${t('Moderação no CB-SEM: produtos de itens, em pares, com centragem dupla', 'Moderation in CB-SEM: products of items, in pairs, with double mean centering')}
${center} <- function(v) v - mean(v)
${[...column].map(([k, v]) => { const [a, b] = productItems(k)!.map((i) => `${r.data}[["${item(i)}"]]`); return `${r.data}$${v} <- ${center}(${center}(${a}) * ${center}(${b}))` }).join('\n')}`)
    out.push(`# CB-SEM (${t('requer', 'requires')} install.packages("lavaan")): ${t('fatores comuns, com erros-padrão e qui-quadrado robustos', 'common factors, with robust standard errors and chi-square')}
library(lavaan)
${drawing} <- "
${measured.join('\n')}
"
${factor ? `cb <- sem(paste(${drawing}, "
${extra.map((x) => `${x}\n`).join('')}${[...new Set(spec.paths.map(([, y]) => y))].map((y) => `${F(y)} ~ ${spec.paths.filter(([, k]) => k === y).map(([a]) => F(a)).join(' + ')}`).join('\n')}
"), data = ${r.data}, estimator = "MLR")
print(fitMeasures(cb, c("chisq.scaled", "df", "pvalue.scaled", "cfi.robust", "tli.robust", "rmsea.robust", "srmr_bentler_nomean")))
print(standardizedSolution(cb))
print(head(modindices(cb, sort. = TRUE), 10))
# ${t('Para ir além, no R instalado. Estes dois trechos não foram conferidos pela ferramenta', 'To go further, in installed R. These two excerpts were not checked by the tool')}:
# ${t('SEM bayesiano; requer', 'Bayesian SEM; requires')} install.packages("blavaan") ${t('e um compilador', 'and a compiler')}
# ${t('modelo', 'model')} <- parTable(cb); ${t('modelo', 'model')}[c("est", "se", "start")] <- NULL
# summary(blavaan::bsem(${t('modelo', 'model')}, data = ${r.data}))
# ${t('Árvore de SEM: acha os grupos em que os parâmetros mudam; requer', 'SEM tree: finds the groups in which the parameters change; requires')} install.packages("semtree")
# plot(semtree::semtree(cb, data = ${t('dados_com_as_colunas_dos_grupos', 'data_with_the_group_columns')}))
` : ''}${o.analyses?.invariance ? `# ${t('Invariância: junte a dados a coluna que separa os grupos e troque o nome abaixo', 'Invariance: add to mydata the column that splits the groups and change the name below')}
# ${t('niveis', 'levels')} <- list(NULL, "loadings", c("loadings", "intercepts"), c("loadings", "intercepts", "residuals"))
# print(lapply(${t('niveis', 'levels')}, function(e) fitMeasures(cfa(${drawing}, ${r.data}, estimator = "MLR", group = "${t('grupo', 'group')}", group.equal = e), c("cfi.robust", "rmsea.robust"))))` : ''}`)
  }
  const tree = o.analyses?.tree as Tree | undefined
  if (tree && !spec.consistent && !spec.dimensions && !spec.interactions.length)
    out.push(`# ${t('Árvore de grupos', 'Group tree')}: PATHMOX (${t('requer', 'requires')} install.packages("genpathmox")). ${t('As colunas que descrevem as pessoas não estão em dados.csv: monte com elas o objeto grupos, com uma coluna factor() para cada uma, e rode as linhas abaixo. A ferramenta corrige o valor-p pelo número de divisões testadas; o pacote, não.', 'The columns that describe the people are not in mydata.csv: build with them the object groups, with one factor() column each, and run the lines below. The tool corrects the p-value by the number of splits tested; the package does not.')}
# ${t('desenho', 'drawing')} <- "${[...new Set(spec.paths.map(([, y]) => y))].map((y) => `${name(y)} ~ ${spec.paths.filter(([, k]) => k === y).map(([a]) => name(a)).join(' + ')}`).join('; ')}; ${spec.constructs.map((c) => `${name(c.id)} ${c.mode === 'B' && c.items.length > 1 ? '<~' : '=~'} ${itemsOf(c.id).replace(/"/g, '').replace(/, /g, ' + ')}`).join('; ')}"
# genpathmox::pls.pathmox(gsub("; ", "\\n", ${t('desenho', 'drawing')}), ${r.data}, ${t('grupos', 'groups')}, .consistent = FALSE, .alpha = 0.05, .deep = ${tree.depth}, .size_candidate = ${tree.least})`)
  if (nca)
    out.push(`# ${t('Condições necessárias', 'Necessary conditions')} (${t('requer', 'requires')} install.packages("NCA")). ${t('O teste demora alguns minutos.', 'The test takes a few minutes.')}
library(NCA)
${scores} <- as.data.frame(${r.model}$construct_scores)
for (p in list(${nca.pairs.filter((p) => p.direct).map((p) => `c(${q(p.from)}, ${q(p.to)})`).join(', ')}))
  nca_output(nca_analysis(${scores}, p[1], p[2], ceilings = c("ce_fdh", "cr_fdh"), test.rep = 1000), plots = FALSE)`)
  return `${out.map((x) => `\n${x}\n`).join('')}${groups ? compared(groups, spec.missing === 'casewise', r, t) : ''}`
}

/** Os tipos de estimação que o seminr não tem saem como código do pacote cSEM. */
function csemScript(input: EngineInput, modelName: string, b: BootstrapSummary | null, t: T): string {
  const { spec } = input
  const names = rNames(input)
  const r = rObjects(t)
  const bare = (s: string) => s.replace(/\./g, '_')
  const C = (id: string): string => {
    const i = spec.interactions.find((x) => x.id === id)
    return i ? `${C(i.iv)}.${C(i.moderator)}` : bare(names.construct.get(id)!)
  }
  const targets = [...new Set(spec.paths.map(([, y]) => y))]
  const lines = [
    ...targets.map((y) => `${C(y)} ~ ${spec.paths.filter(([, k]) => k === y).map(([a]) => C(a)).join(' + ')}`),
    ...[...spec.constructs, ...(spec.dimensions ?? [])].map((c) => `${C(c.id)} ${c.mode === 'B' && c.items.length > 1 ? '<~' : '=~'} ${c.items.map((i) => bare(names.item.get(i) ?? names.construct.get(i)!)).join(' + ')}`),
  ]
  const option = spec.method ? `.approach_weights = "${spec.method === 'gsca' ? 'GSCA' : 'PCA'}", .disattenuate = FALSE` : spec.correlations === 'spearman' ? '.approach_cor_robust = "spearman", .disattenuate = FALSE' : '.disattenuate = TRUE'
  const notes = [
    ...(spec.method === 'gsca' && spec.constructs.some((c) => c.mode === 'B' && c.items.length > 1) ? [t('No cSEM 0.6, a GSCA com constructo formativo pode trocar as cargas de outro constructo; os números podem diferir dos da ferramenta.', 'In cSEM 0.6, GSCA with a formative construct may swap the loadings of another construct; the numbers may differ from those of the tool.')] : []),
    ...(spec.correlations === 'polychoric' ? [t('As correlações policóricas do cSEM 0.6 são menos precisas que as da ferramenta, conferidas com o lavaan; espere pequenas diferenças.', 'The polychoric correlations of cSEM 0.6 are less precise than those of the tool, checked against lavaan; expect small differences.')] : []),
    ...(spec.method === 'pca' && spec.constructs.some((c) => c.items.length === 1) ? [t('No cSEM 0.6, este tipo não aceita constructo de um só item.', 'In cSEM 0.6, this type does not accept single-item constructs.')] : []),
    ...(spec.interactions.length ? [t('O cSEM calcula a moderação por outra abordagem; os coeficientes dela podem diferir.', 'cSEM calculates moderation with another approach; its coefficients may differ.')] : []),
    ...(spec.weighted ? [t('O cSEM não usa pesos amostrais.', 'cSEM does not use sampling weights.')] : []),
  ]
  const used = spec.indicators.map((i) => names.item.get(i)!)
  return `# ${t('Modelo', 'Model')}: ${modelName.replace(/[\r\n]+/g, ' ')}
# ${t('O seminr não tem este tipo de estimação. Requer o pacote cSEM', 'seminr does not have this estimation type. Requires the cSEM package')}: install.packages("cSEM")
# ${t('Deixe dados.csv na mesma pasta deste script.', 'Keep mydata.csv in the same folder as this script.')}
${notes.map((x) => `# ${x}\n`).join('')}
library(cSEM)

${r.data} <- read.csv("${r.dataFile}", check.names = FALSE)[, c(${used.map((x) => `"${x}"`).join(', ')})]
names(${r.data}) <- gsub(".", "_", names(${r.data}), fixed = TRUE)
${spec.missing === 'casewise' ? `${r.data} <- na.omit(${r.data})` : `${r.data}[] <- lapply(${r.data}, function(v) replace(v, is.na(v), mean(v, na.rm = TRUE)))`}
${spec.correlations === 'polychoric' ? `${r.data}[] <- lapply(${r.data}, factor, ordered = TRUE)\n` : ''}
${t('desenho', 'drawing')} <- "
${lines.join('\n')}
"
${r.model} <- csem(${r.data}, ${t('desenho', 'drawing')}, ${option},
  .PLS_weight_scheme_inner = "${spec.scheme}", .tolerance = 1e-${spec.stopCriterion}, .iter_max = ${spec.maxIterations})
print(${r.model}$Estimates$Path_estimates)
print(${r.model}$Estimates$Loading_estimates)
print(${r.model}$Estimates$R2)

# Bootstrapping (${t('pode demorar', 'may take a while')})
# print(infer(resamplecSEMResults(${r.model}, .R = ${b?.samples ?? 10000}, .seed = ${b?.seed ?? 123})))
`
}

/** Script seminr equivalente ao desenho. Roda sozinho, com o CSV de `rData` na mesma pasta. */
export function rScript(input: EngineInput, o: { modelName: string; bootstrap: BootstrapSummary | null; prediction?: Prediction | null; analyses?: Partial<Record<string, unknown>> }, t: T): string {
  if ((input.spec.method && input.spec.method !== 'sum') || input.spec.correlations) return csemScript(input, o.modelName, o.bootstrap, t)
  const { spec, label } = input
  const { item, construct } = rNames(input)
  const q = (s: string) => `"${s}"`
  const vec = (v: string[]) => (v.length === 1 ? q(v[0]) : `c(${v.map(q).join(', ')})`)
  const comment = (s: string) => s.replace(/[\r\n]+/g, ' ')
  const term = new Map(spec.interactions.map((i) => [i.id, `${construct.get(i.iv)}*${construct.get(i.moderator)}`]))
  const name = (id: string) => construct.get(id) ?? term.get(id)!
  const sum = spec.method === 'sum'
  const bare = sum && !!spec.dimensions
  const measures = [
    ...[...(spec.dimensions ?? []), ...spec.constructs].map((c) => {
      if (construct.has(c.items[0])) return `  higher_composite(${q(construct.get(c.id)!)}, c(${c.items.map((i) => q(construct.get(i)!)).join(', ')}), method = two_stage, weights = ${sum ? 'unit_weights' : c.mode === 'B' ? 'mode_B' : 'mode_A'})`
      const items = c.items.map((i) => item.get(i)!)
      const what = items.length === 1 ? `single_item(${q(items[0])})` : `c(${items.map(q).join(', ')})`
      // reflective() faz o seminr aplicar o PLS consistente.
      if (spec.consistent && c.mode === 'A' && items.length > 1) return `  reflective(${q(construct.get(c.id)!)}, ${what})`
      return `  composite(${q(construct.get(c.id)!)}, ${what}, weights = ${sum && items.length > 1 ? 'unit_weights' : c.mode === 'B' && items.length > 1 ? 'mode_B' : 'mode_A'})`
    }),
    ...spec.interactions.map((i) => `  interaction_term(iv = ${q(construct.get(i.iv)!)}, moderator = ${q(construct.get(i.moderator)!)}, method = two_stage)`),
  ]
  // Um `paths()` por origem, na ordem do desenho.
  const targets = new Map<string, string[]>()
  for (const [a, b] of spec.paths) targets.set(a, [...(targets.get(a) ?? []), b])
  const paths = [...targets].map(([a, bs]) => `  paths(from = ${q(name(a))}, to = ${vec(bs.map(name))})`)
  const renamed = [
    ...[...spec.constructs, ...(spec.dimensions ?? [])].filter((c) => construct.get(c.id) !== label[c.id]).map((c) => `#   ${construct.get(c.id)} = ${comment(label[c.id])}`),
    ...spec.indicators.filter((i) => item.get(i) !== label[i]).map((i) => `#   ${item.get(i)} = ${comment(label[i])}`),
  ]
  const b = o.bootstrap
  const r = rObjects(t)
  return `# ${t('Modelo', 'Model')}: ${comment(o.modelName)}
# ${t('Requer o pacote seminr', 'Requires the seminr package')}: install.packages("seminr")
# ${t('Deixe dados.csv na mesma pasta deste script.', 'Keep mydata.csv in the same folder as this script.')}
${renamed.length ? `# ${t('Nomes adaptados ao R', 'Names adapted to R')}:\n${renamed.join('\n')}\n` : ''}
${spec.weighted ? `# ${t('Atenção: o seminr não usa pesos amostrais, e os números serão diferentes dos da ferramenta. Os pesos estão na coluna sampling_weight.', 'Note: seminr does not use sampling weights, so the numbers will differ from those of the tool. The weights are in the column sampling_weight.')}\n` : ''}library(seminr)

${r.data} <- read.csv("${r.dataFile}", check.names = FALSE)
${spec.missing === 'casewise' ? `${r.data} <- na.omit(${r.data})\n` : ''}
# ${t('Modelo de mensuração: mode_A é reflexivo; mode_B, formativo', 'Measurement model: mode_A is reflective; mode_B, formative')}${sum ? t('; unit_weights soma os itens com o mesmo peso', '; unit_weights adds the items with the same weight') : ''}${spec.consistent ? t('; reflective() pede o PLS consistente', '; reflective() asks for consistent PLS') : ''}${spec.dimensions ? t('; higher_composite() mede um constructo por outros, em dois estágios', '; higher_composite() measures a construct through others, in two stages') : ''}
${r.measurement} <- constructs(
${measures.join(',\n')}
)

# ${t('Modelo estrutural', 'Structural model')}
${r.structure} <- relationships(
${paths.join(',\n')}
)

${spec.scheme === 'centroid' ? `# ${t('Esquema centroide: só o sinal das correlações entre constructos', 'Centroid scheme: only the sign of the correlations between constructs')}
path_centroid <- function(smMatrix, construct_scores, dependant, paths_matrix)
  sign(path_factorial(smMatrix, construct_scores, dependant, paths_matrix))

` : ''}${r.model} <- estimate_pls(
  data = ${r.data},
  measurement_model = ${r.measurement},
  structural_model = ${r.structure},
  inner_weights = ${spec.scheme === 'centroid' ? 'path_centroid' : spec.scheme === 'path' ? 'path_weighting' : 'path_factorial'},
  missing = mean_replacement,
  missing_value = NA,
  maxIt = ${spec.maxIterations},
  stopCriterion = ${spec.stopCriterion}
)

${bare ? `# ${t('No seminr 2.5, summary() falha quando a ordem superior é a soma dos itens; por isso, os resultados saem direto do modelo', 'In seminr 2.5, summary() fails when the higher-order construct is a sum of items; so the results come straight from the model')}
print(${r.model}$path_coef)
print(${r.model}$rSquared)
print(${r.model}$outer_loadings)
` : `${r.summary} <- summary(${r.model})
print(${r.summary})
print(${r.summary}$fSquare)
print(${r.summary}$validity$htmt)
print(${r.summary}$validity$vif_items)
`}
# Bootstrapping (${t('pode demorar', 'may take a while')})
bootstrap <- bootstrap_model(${r.model}, nboot = ${b?.samples ?? 10000}, seed = ${b?.seed ?? 123})
print(summary(bootstrap, alpha = ${b ? (b.tails === 2 ? b.alpha : 2 * b.alpha) : 0.05}))
${bare ? '' : followUps(input, o, (id) => [...spec.constructs, ...(spec.dimensions ?? [])].find((c) => c.id === id)!.items.map((i) => q(item.get(i) ?? construct.get(i)!)).join(', '), name, r, t)}`
}
