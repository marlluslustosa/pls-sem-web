import type { T } from '../i18n.ts'
import { dimensionOwners, isMissing, type Dataset, type Model, type Settings } from './types.ts'

export interface Issue {
  level: 'error' | 'warning'
  message: string
  /** Elemento a destacar na tela. */
  target?: string
}

export function createsCycle(model: Model, source: string, target: string): boolean {
  if (source === target) return true
  const next = (id: string) => model.paths.filter((p) => p.source === id).map((p) => p.target)
  const seen = new Set<string>()
  const stack = [target]
  while (stack.length) {
    const id = stack.pop()!
    if (id === source) return true
    if (!seen.has(id)) {
      seen.add(id)
      stack.push(...next(id))
    }
  }
  return false
}

/** Problemas do modelo em linguagem comum. Só `error` impede o cálculo. */
export function validate(model: Model, dataset: Dataset | null, t: T, settings?: Pick<Settings, 'estimation'>): Issue[] {
  const out: Issue[] = []
  const add = (level: Issue['level'], message: string, target?: string) => out.push({ level, message, target })
  if (!dataset) {
    add('error', t('Importe os dados ou abra um exemplo.', 'Import your data or open an example.'))
    return out
  }
  if (!model.constructs.length) {
    add('error', t('Arraste indicadores para a tela para criar o primeiro constructo.', 'Drag indicators to the canvas to create the first construct.'))
    return out
  }
  const columns = new Map(dataset.columns.map((c) => [c.name, c]))
  const names = new Map<string, number>()
  for (const c of model.constructs) names.set(c.name.trim().toLowerCase(), (names.get(c.name.trim().toLowerCase()) ?? 0) + 1)
  const owner = dimensionOwners(model)
  for (const c of model.constructs) {
    const n = c.name.trim() || '?'
    if (!c.name.trim()) add('error', t('Há um constructo sem nome.', 'One construct has no name.'), c.id)
    else if (names.get(c.name.trim().toLowerCase())! > 1)
      add('error', t(`O nome ${n} está repetido.`, `The name ${n} is used twice.`), c.id)
    const above = owner.get(c.id)
    if (c.dimensions) {
      if (c.dimensions.length < 2)
        add('error', t(`${n} é medido por outros constructos: escolha pelo menos dois, em Propriedades.`, `${n} is measured by other constructs: choose at least two, under Properties.`), c.id)
      if (above) add('error', t(`${n} já tem dimensões e não pode ser dimensão de ${above.name}.`, `${n} already has dimensions and cannot be a dimension of ${above.name}.`), c.id)
    } else if (!c.items.length) add('error', t(`${n} não tem indicadores.`, `${n} has no indicators.`), c.id)
    const connected = model.paths.some((p) => p.source === c.id || p.target === c.id)
    if (above && connected) add('error', t(`${n} é dimensão de ${above.name}: os caminhos devem sair de ${above.name} ou chegar a ele.`, `${n} is a dimension of ${above.name}: paths must start from or reach ${above.name}.`), c.id)
    if (!above && !connected)
      add('error', t(`${n} está solto: ligue-o a outro constructo.`, `${n} is not connected to any construct.`), c.id)
    for (const i of c.items) {
      const col = columns.get(i)
      if (!col) {
        add('error', t(`O indicador ${i}, de ${n}, não existe nos dados atuais.`, `Indicator ${i}, in ${n}, is not in the current data.`), c.id)
        continue
      }
      if (col.kind === 'text') {
        add('error', t(`O indicador ${i} contém texto e não pode ser usado.`, `Indicator ${i} contains text and cannot be used.`), c.id)
        continue
      }
      const valid = col.values.filter((v): v is number => !isMissing(v, dataset.missingCodes))
      if (!valid.length || valid.every((v) => v === valid[0]))
        add('error', t(`O indicador ${i} tem sempre o mesmo valor.`, `Indicator ${i} is constant.`), c.id)
      else if (valid.length < col.values.length * 0.95)
        add(
          'warning',
          t(
            `${i} tem ${Math.round((1 - valid.length / col.values.length) * 100)}% de valores ausentes.`,
            `${i} has ${Math.round((1 - valid.length / col.values.length) * 100)}% missing values.`,
          ),
          c.id,
        )
    }
  }
  if (!model.paths.length && model.constructs.length > 1)
    add('error', t('Ligue os constructos com a ferramenta Conectar (tecla C).', 'Link the constructs with the Connect tool (key C).'))
  // O editor impede ciclos, mas um arquivo aberto pode trazê-los.
  for (const p of model.paths) {
    const rest = { ...model, paths: model.paths.filter((q) => q.id !== p.id) }
    if (createsCycle(rest, p.source, p.target)) {
      add('error', t('Há um ciclo entre os constructos. Remova um dos caminhos.', 'The paths form a cycle. Remove one of them.'), p.id)
      break
    }
  }
  const pairs = new Set<string>()
  for (const m of model.moderations) {
    const p = model.paths.find((q) => q.id === m.path)
    const mod = model.constructs.find((c) => c.id === m.moderator)
    if (!p || !mod) continue
    if (!model.paths.some((q) => q.source === m.moderator && q.target === p.target))
      add(
        'error',
        t(`O moderador ${mod.name} precisa também de um caminho direto até o mesmo destino.`, `Moderator ${mod.name} also needs a direct path to the same target.`),
        m.id,
      )
    const key = [p.source, m.moderator].sort().join('|') + `>${p.target}`
    if (pairs.has(key))
      add('error', t('A mesma interação foi desenhada duas vezes para o mesmo destino.', 'The same interaction is drawn twice for one target.'), m.id)
    pairs.add(key)
  }
  if (owner.size && settings?.estimation === 'robust')
    add('error', t('O PLS robusto não calcula constructos de ordem superior. Nas opções do algoritmo, escolha o PLS padrão.', 'Robust PLS does not estimate higher-order constructs. In the algorithm options, choose standard PLS.'))
  if (settings?.estimation === 'gsca' && (owner.size || model.moderations.length))
    add('error', t('O GSCA daqui não calcula moderação nem constructos de ordem superior. Nas opções do algoritmo, escolha o PLS padrão.', 'The GSCA here does not calculate moderation or higher-order constructs. In the algorithm options, choose standard PLS.'))
  if (settings?.estimation === 'ordinal') {
    if (model.moderations.length)
      add('error', t('A estimação para itens ordinais não calcula moderação. Nas opções do algoritmo, escolha o PLS padrão.', 'The estimation for ordinal items does not calculate moderation. In the algorithm options, choose standard PLS.'))
    const many = model.constructs.flatMap((c) => c.items).filter((n) => new Set<unknown>(dataset.columns.find((c) => c.name === n)?.values).size > 12)
    if (many.length)
      add('error', t(`A estimação para itens ordinais espera poucas categorias, como numa escala de 1 a 7. Têm valores demais: ${many.join(', ')}.`, `The estimation for ordinal items expects few categories, as in a 1-to-7 scale. Too many values: ${many.join(', ')}.`))
  }
  if (owner.size && (settings?.estimation === 'plsc' || settings?.estimation === 'ordinal'))
    add('error', t('O PLS consistente não calcula constructos de ordem superior. Em Calcular, escolha o PLS padrão.', 'Consistent PLS does not estimate higher-order constructs. Under Calculate, choose standard PLS.'))
  // Regra das dez vezes não entra: o livro recomenda análise de poder. Avisa só o que inviabiliza.
  const used = model.constructs.flatMap((c) => c.items).length
  if (dataset.rows <= used)
    add(
      'warning',
      t(`Há ${dataset.rows} casos para ${used} indicadores. A amostra é pequena para este modelo.`, `There are ${dataset.rows} cases for ${used} indicators. The sample is small for this model.`),
    )
  return out
}
