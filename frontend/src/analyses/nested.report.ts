import type { T } from '../i18n.ts'
import type { Section } from '../report/types.ts'
import { nestedRules } from '../stats/multilevel.report.ts'
import { num, percent, pvalue, range95 } from '../stats/text.ts'
import type { Nested } from './nested.ts'

export function nestedSection(r: Nested, t: T, L: (id: string) => string): Section {
  const name = (p: { from: string; to: string }) => `${L(p.from)} → ${L(p.to)}`
  const heavy = r.constructs.filter((c) => c.p < 0.05)
  const before = (p: Nested['paths'][number]) => Math.abs(p.plain) > 1.96 * p.plainSe
  const turned = r.paths.filter((p) => before(p) !== p.p < 0.05)
  const varies = r.paths.filter((p) => p.varies < 0.05)
  return {
    id: 'nested', group: 'more', title: t(`Pessoas dentro de grupos: ${r.column}`, `People within groups: ${r.column}`),
    lead: t(`Refaz os caminhos levando em conta que pessoas do mesmo grupo se parecem. ${r.n} casos em ${r.groups} grupos, de ${r.sizes[0]} a ${r.sizes[2]} pessoas cada.${r.excluded ? ` ${r.excluded} casos ficaram de fora.` : ''}`, `Redoes the paths taking into account that people in the same group are alike. ${r.n} cases in ${r.groups} groups, of ${r.sizes[0]} to ${r.sizes[2]} people each.${r.excluded ? ` ${r.excluded} cases were left out.` : ''}`),
    criteria: nestedRules(t),
    tables: [
      {
        title: t('Quanto do conceito depende do grupo?', 'How much of the concept depends on the group?'), corner: t('Constructo', 'Construct'), columns: [t('Variação entre os grupos (ICC)', 'Variation between the groups (ICC)'), t('Quanto a variância cresce por ignorar os grupos', 'How much the variance grows by ignoring the groups'), pvalue(t)],
        rows: r.constructs.map((c) => ({ head: L(c.id), cells: [{ v: percent(c.icc, t), strong: c.p < 0.05 }, { v: t(`${num(c.design, t)} vezes`, `${num(c.design, t)} times`) }, { v: c.p, p: true }] })),
      },
      {
        title: t('Os caminhos com os grupos na conta', 'The paths with the groups taken into account'), corner: t('Caminho', 'Path'), columns: [t('PLS-SEM comum', 'Ordinary PLS-SEM'), t('Com os grupos', 'With the groups'), t('Erro-padrão', 'Standard error'), pvalue(t), ...range95(t)],
        rows: r.paths.map((p) => ({ head: name(p), cells: [{ v: p.plain }, { v: p.b, strong: p.p < 0.05 }, { v: p.se }, { v: p.p, p: true }, { v: p.low }, { v: p.high }] })),
        note: t('Os escores vêm do PLS-SEM com todos os casos. Depois, cada equação é refeita com um ponto de partida próprio para cada grupo.', 'The scores come from the PLS-SEM with all cases. Then each equation is redone with its own starting point for each group.'),
      },
      {
        title: t('Algum caminho muda de um grupo para outro?', 'Does any path change from one group to another?'), corner: t('Caminho', 'Path'), columns: [t('Desvio-padrão entre os grupos', 'Standard deviation between groups'), pvalue(t)], detail: !varies.length,
        rows: r.paths.map((p) => ({ head: name(p), cells: [{ v: Number.isFinite(p.sd) ? p.sd : null }, { v: Number.isFinite(p.varies) ? p.varies : null, p: true, strong: p.varies < 0.05 }] })),
      },
    ],
    advice: [
      heavy.length ? t(`O grupo pesa em ${heavy.map((c) => L(c.id)).join(', ')}. Relate os caminhos com os grupos na conta.`, `The group weighs on ${heavy.map((c) => L(c.id)).join(', ')}. Report the paths with the groups taken into account.`) : t('Não há evidência de que o grupo pese em nenhum constructo. Você pode relatar o PLS-SEM comum e citar esta conferência.', 'There is no evidence that the group weighs on any construct. You can report the ordinary PLS-SEM and cite this check.'),
      turned.length ? t(`A conclusão muda em: ${turned.map((p) => `${name(p)} (${p.p < 0.05 ? 'passa a ser significativo' : 'deixa de ser significativo'})`).join('; ')}.`, `The conclusion changes for: ${turned.map((p) => `${name(p)} (${p.p < 0.05 ? 'becomes significant' : 'is no longer significant'})`).join('; ')}.`) : t('Nenhuma conclusão sobre os caminhos muda.', 'No conclusion about the paths changes.'),
      varies.length ? t(`A força muda de um grupo para outro em: ${varies.map(name).join('; ')}. Procure o que os grupos têm de diferente.`, `The strength changes from one group to another for: ${varies.map(name).join('; ')}. Look for what is different about the groups.`) : '',
      r.groups < 20 ? t(`São só ${r.groups} grupos: trate a variação entre eles como indicação.`, `There are only ${r.groups} groups: treat the variation between them as an indication.`) : '',
    ].filter(Boolean),
  }
}
