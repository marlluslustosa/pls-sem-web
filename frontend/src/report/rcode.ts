import type { T } from '../i18n.ts'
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
  const cs = spec.constructs.map((c) => c.id)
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

/** Script seminr equivalente ao desenho. Roda sozinho, com o CSV de `rData` na mesma pasta. */
export function rScript(input: EngineInput, o: { modelName: string; bootstrap: BootstrapSummary | null }, t: T): string {
  const { spec, label } = input
  const { item, construct } = rNames(input)
  const q = (s: string) => `"${s}"`
  const vec = (v: string[]) => (v.length === 1 ? q(v[0]) : `c(${v.map(q).join(', ')})`)
  const comment = (s: string) => s.replace(/[\r\n]+/g, ' ')
  const term = new Map(spec.interactions.map((i) => [i.id, `${construct.get(i.iv)}*${construct.get(i.moderator)}`]))
  const name = (id: string) => construct.get(id) ?? term.get(id)!
  const measures = [
    ...spec.constructs.map((c) => {
      const items = c.items.map((i) => item.get(i)!)
      const what = items.length === 1 ? `single_item(${q(items[0])})` : `c(${items.map(q).join(', ')})`
      return `  composite(${q(construct.get(c.id)!)}, ${what}, weights = ${c.mode === 'B' && items.length > 1 ? 'mode_B' : 'mode_A'})`
    }),
    ...spec.interactions.map((i) => `  interaction_term(iv = ${q(construct.get(i.iv)!)}, moderator = ${q(construct.get(i.moderator)!)}, method = two_stage)`),
  ]
  // Um `paths()` por origem, na ordem do desenho.
  const targets = new Map<string, string[]>()
  for (const [a, b] of spec.paths) targets.set(a, [...(targets.get(a) ?? []), b])
  const paths = [...targets].map(([a, bs]) => `  paths(from = ${q(name(a))}, to = ${vec(bs.map(name))})`)
  const renamed = [
    ...spec.constructs.filter((c) => construct.get(c.id) !== label[c.id]).map((c) => `#   ${construct.get(c.id)} = ${comment(label[c.id])}`),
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
# ${t('Modelo de mensuração: mode_A é reflexivo; mode_B, formativo', 'Measurement model: mode_A is reflective; mode_B, formative')}
${r.measurement} <- constructs(
${measures.join(',\n')}
)

# ${t('Modelo estrutural', 'Structural model')}
${r.structure} <- relationships(
${paths.join(',\n')}
)

${r.model} <- estimate_pls(
  data = ${r.data},
  measurement_model = ${r.measurement},
  structural_model = ${r.structure},
  inner_weights = ${spec.scheme === 'path' ? 'path_weighting' : 'path_factorial'},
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
`
}
