import type { T } from '../i18n.ts'
import { screenCite } from './references.ts'
import type { Missing, Row, Section } from './types.ts'

interface Item {
  name: string
  /** Partes do relatório que respondem ao item. */
  ids: string[]
  /** Quem pede: todo trabalho, ou só quando faz sentido. */
  extra?: string
}

/** O que revisores de PLS-SEM costumam cobrar, e onde está neste relatório. */
export function checklist(sections: Section[], missing: Missing[], has: { reflective: boolean; formative: boolean; mediation: boolean; moderation: boolean }, t: T): Section {
  const items: Item[] = [
    { name: t('Tamanho da amostra justificado', 'Sample size justified'), ids: ['sample'] },
    { name: t('Configuração e tratamento dos ausentes', 'Settings and treatment of missing values'), ids: ['config'] },
    ...(has.reflective ? [
      { name: t('Cargas dos indicadores', 'Indicator loadings'), ids: ['loadings'] },
      { name: t('Confiabilidade e AVE', 'Reliability and AVE'), ids: ['reliability'] },
      { name: t('Validade discriminante pelo HTMT', 'Discriminant validity by HTMT'), ids: ['discriminant'] },
    ] : []),
    ...(has.formative ? [
      { name: t('Constructos formativos: significância dos pesos', 'Formative constructs: significance of the weights'), ids: ['boot-measurement'] },
      { name: t('Constructos formativos: análise de redundância', 'Formative constructs: redundancy analysis'), ids: ['redundancy'] },
    ] : []),
    { name: t('Colinearidade', 'Collinearity'), ids: ['vif'] },
    { name: t('Significância dos caminhos', 'Path significance'), ids: ['boot-paths'] },
    { name: 'R²', ids: ['r2'] }, { name: 'f²', ids: ['f2'] },
    ...(has.mediation ? [{ name: t('Tipo de mediação', 'Type of mediation'), ids: ['mediation'] }] : []),
    ...(has.moderation ? [{ name: t('Moderação, com gráfico', 'Moderation, with a plot'), ids: ['moderation'] }] : []),
    { name: t('Poder preditivo', 'Predictive power'), ids: ['predict-items'] },
    { name: t('Relações em curva', 'Curved relationships'), ids: ['curves'], extra: t('robustez', 'robustness') },
    { name: t('Causas ausentes do modelo', 'Causes missing from the model'), ids: ['copula'], extra: t('robustez', 'robustness') },
    { name: t('Grupos escondidos na amostra', 'Groups hidden in the sample'), ids: ['fimix', 'pos', 'tree'], extra: t('robustez', 'robustness') },
  ]
  const rows = items.map((x): Row => {
    const found = sections.find((s) => x.ids.includes(s.id))
    const cells = found?.tables.flatMap((tb) => tb.rows.flatMap((r) => r.cells)) ?? []
    const doubt = cells.some((c) => c.status === 'bad' || c.status === 'warn')
    const lost = missing.find((m) => x.ids.includes(m.id))
    return {
      head: x.name + (x.extra ? ` (${x.extra})` : ''),
      cells: [
        found ? { v: t('feito', 'done'), status: 'ok', tag: ' ' } : x.extra ? { v: t('opcional', 'optional') } : { v: lost?.stale ? t('desatualizado', 'outdated') : t('falta', 'missing'), status: 'warn', tag: ' ' },
        { v: found ? (doubt ? t('há valores a justificar', 'some values need justification') : t('sem ressalvas', 'no remarks')) : null },
        { v: found?.title ?? lost?.title ?? null },
      ],
    }
  })
  const left = rows.filter((r) => r.cells[0].status === 'warn').map((r) => r.head)
  return {
    id: 'checklist', group: 'config', title: t('Lista para revisores', 'Checklist for reviewers'),
    lead: t('O que um revisor de PLS-SEM costuma procurar, o que já está neste relatório e o que falta.', 'What a PLS-SEM reviewer usually looks for, what is already in this report and what is missing.'),
    criteria: [{ text: t('A avaliação segue a ordem: mensuração, caminhos, predição e, por fim, as verificações de robustez.', 'The assessment follows the order: measurement, paths, prediction and, finally, the robustness checks.'), source: screenCite('hair2019'), ref: 'hair2019' }],
    tables: [{ corner: t('Item', 'Item'), columns: [t('Situação', 'Status'), t('Critérios', 'Criteria'), t('Parte do relatório', 'Part of the report')], rows }],
    advice: [
      left.length ? t(`Falta: ${left.join('; ')}.`, `Missing: ${left.join('; ')}.`) : t('Os itens principais estão feitos.', 'The main items are done.'),
      t('A lista vê os números, não o texto: a teoria por trás de cada caminho e a origem das escalas ficam por sua conta.', 'The list sees the numbers, not the text: the theory behind each path and the origin of the scales are up to you.'),
    ],
  }
}
