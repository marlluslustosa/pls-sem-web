import type { T } from '../i18n.ts'
import type { Curves } from '../analyses/curves.ts'
import type { Groups } from '../analyses/groups.ts'
import type { Nca } from '../analyses/nca.ts'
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
  const lines = [indicators.map((i) => item.get(i)).join(',')]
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
function followUps({ spec }: EngineInput, o: Options, name: (id: string) => string, r: ReturnType<typeof rObjects>, t: T): string {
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
  if (nca)
    out.push(`# ${t('Condições necessárias', 'Necessary conditions')} (${t('requer', 'requires')} install.packages("NCA")). ${t('O teste demora alguns minutos.', 'The test takes a few minutes.')}
library(NCA)
${scores} <- as.data.frame(${r.model}$construct_scores)
for (p in list(${nca.pairs.filter((p) => p.direct).map((p) => `c(${q(p.from)}, ${q(p.to)})`).join(', ')}))
  nca_output(nca_analysis(${scores}, p[1], p[2], ceilings = c("ce_fdh", "cr_fdh"), test.rep = 1000), plots = FALSE)`)
  return `${out.map((x) => `\n${x}\n`).join('')}${groups ? compared(groups, spec.missing === 'casewise', r, t) : ''}`
}

/** Script seminr equivalente ao desenho. Roda sozinho, com o CSV de `rData` na mesma pasta. */
export function rScript(input: EngineInput, o: { modelName: string; bootstrap: BootstrapSummary | null; prediction?: Prediction | null; analyses?: Partial<Record<string, unknown>> }, t: T): string {
  const { spec, label } = input
  const { item, construct } = rNames(input)
  const q = (s: string) => `"${s}"`
  const vec = (v: string[]) => (v.length === 1 ? q(v[0]) : `c(${v.map(q).join(', ')})`)
  const comment = (s: string) => s.replace(/[\r\n]+/g, ' ')
  const term = new Map(spec.interactions.map((i) => [i.id, `${construct.get(i.iv)}*${construct.get(i.moderator)}`]))
  const name = (id: string) => construct.get(id) ?? term.get(id)!
  const measures = [
    ...[...(spec.dimensions ?? []), ...spec.constructs].map((c) => {
      if (construct.has(c.items[0])) return `  higher_composite(${q(construct.get(c.id)!)}, c(${c.items.map((i) => q(construct.get(i)!)).join(', ')}), method = two_stage, weights = ${c.mode === 'B' ? 'mode_B' : 'mode_A'})`
      const items = c.items.map((i) => item.get(i)!)
      const what = items.length === 1 ? `single_item(${q(items[0])})` : `c(${items.map(q).join(', ')})`
      // reflective() faz o seminr aplicar o PLS consistente.
      if (spec.consistent && c.mode === 'A' && items.length > 1) return `  reflective(${q(construct.get(c.id)!)}, ${what})`
      return `  composite(${q(construct.get(c.id)!)}, ${what}, weights = ${c.mode === 'B' && items.length > 1 ? 'mode_B' : 'mode_A'})`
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
library(seminr)

${r.data} <- read.csv("${r.dataFile}", check.names = FALSE)
${spec.missing === 'casewise' ? `${r.data} <- na.omit(${r.data})\n` : ''}
# ${t('Modelo de mensuração: mode_A é reflexivo; mode_B, formativo', 'Measurement model: mode_A is reflective; mode_B, formative')}${spec.consistent ? t('; reflective() pede o PLS consistente', '; reflective() asks for consistent PLS') : ''}${spec.dimensions ? t('; higher_composite() mede um constructo por outros, em dois estágios', '; higher_composite() measures a construct through others, in two stages') : ''}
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

${r.summary} <- summary(${r.model})
print(${r.summary})
print(${r.summary}$fSquare)
print(${r.summary}$validity$htmt)
print(${r.summary}$validity$vif_items)

# Bootstrapping (${t('pode demorar', 'may take a while')})
bootstrap <- bootstrap_model(${r.model}, nboot = ${b?.samples ?? 10000}, seed = ${b?.seed ?? 123})
print(summary(bootstrap, alpha = ${b ? (b.tails === 2 ? b.alpha : 2 * b.alpha) : 0.05}))
${followUps(input, o, name, r, t)}`
}
