import type { T } from '../i18n.ts'
import type { Section } from '../report/types.ts'
import { nestedRules } from '../stats/multilevel.report.ts'
import { from, num, percent, pvalue, range95 } from '../stats/text.ts'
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
    criteria: [...nestedRules(t), ...(r.missing ? [from('shipley2009', t('Setas ausentes: o conjunto de testes (separação dirigida) diz se o desenho deixa de fora alguma ligação.', 'Missing arrows: the set of tests (directed separation) tells whether the drawing leaves out any link.'))] : [])],
    tables: [
      {
        title: t('Quanto do conceito depende do grupo?', 'How much of the concept depends on the group?'), corner: t('Constructo', 'Construct'), columns: [t('Variação entre os grupos (ICC)', 'Variation between the groups (ICC)'), t('Quantas vezes a variância real é maior que a calculada sem os grupos', 'How many times the real variance is larger than the one computed without the groups'), pvalue(t)],
        rows: r.constructs.map((c) => ({ head: L(c.id), cells: [{ v: percent(c.icc, t), strong: c.p < 0.05 }, { v: t(`${num(c.design, t)} vezes`, `${num(c.design, t)} times`) }, { v: c.p, p: true }] })),
      },
      {
        title: t('Os caminhos com os grupos na conta', 'The paths with the groups taken into account'), corner: t('Caminho', 'Path'), columns: [t('PLS-SEM comum', 'Ordinary PLS-SEM'), t('Com os grupos', 'With the groups'), t('Erro-padrão', 'Standard error'), pvalue(t), ...range95(t)],
        rows: r.paths.map((p) => ({ head: name(p), cells: [{ v: p.plain }, { v: p.b, strong: p.p < 0.05 }, { v: p.se }, { v: p.p, p: true }, { v: p.low }, { v: p.high }] })),
        note: t('Os escores vêm do PLS-SEM com todos os casos. Depois, cada equação é refeita com um ponto de partida próprio para cada grupo. Os valores-p tratam os escores como conhecidos, sem a incerteza dos pesos.', 'The scores come from the PLS-SEM with all cases. Then each equation is redone with its own starting point for each group. The p-values treat the scores as known, without the uncertainty of the weights.')
          + (r.consistent ? t(' O PLS consistente não tem escores próprios: aqui foi usado o PLS padrão, e a primeira coluna pode diferir dos coeficientes do relatório.', ' Consistent PLS has no scores of its own: standard PLS was used here, and the first column may differ from the coefficients of the report.') : ''),
      },
      {
        title: t('Algum caminho muda de um grupo para outro?', 'Does any path change from one group to another?'), corner: t('Caminho', 'Path'), columns: [t('Desvio-padrão entre os grupos', 'Standard deviation between groups'), pvalue(t)], detail: !varies.length,
        rows: r.paths.map((p) => ({ head: name(p), cells: [{ v: Number.isFinite(p.sd) ? p.sd : null }, { v: Number.isFinite(p.varies) ? p.varies : null, p: true, strong: p.varies < 0.05 }] })),
      },
      ...(r.missing ? [{
        title: t('Falta alguma seta no modelo?', 'Is any arrow missing from the model?'), corner: t('Seta que não foi desenhada', 'Arrow that was not drawn'), detail: r.missing.p !== null && r.missing.p >= 0.05, columns: [t('Ligação que sobra', 'Link left over'), pvalue(t)],
        rows: [...r.missing.claims.map((c) => ({ head: `${L(c.from)} → ${L(c.to)}`, cells: [{ v: c.b, strong: c.p < 0.05 }, { v: c.p, p: true }] })), ...(r.missing.stat === null ? [] : [{ head: t(`Todas juntas (C de Fisher = ${num(r.missing.stat, t)}; ${r.missing.df} graus de liberdade)`, `All together (Fisher's C = ${num(r.missing.stat, t)}; ${r.missing.df} degrees of freedom)`), cells: [{ v: null }, { v: r.missing.p, p: true }] }])],
        note: t('O que ainda liga dois constructos depois de descontar os antecedentes de cada um. O esperado, em um modelo completo, é não sobrar nada: valor-p de 0,05 ou mais.', 'What still links two constructs after discounting the antecedents of each. In a complete model, nothing is expected to be left: p-value of 0.05 or more.') + (r.missing.skipped ? t(` ${r.missing.skipped} sem solução; por isso, não há teste do conjunto.`, ` ${r.missing.skipped} with no solution; so there is no joint test.`) : ''),
      }] : []),
    ],
    advice: [
      heavy.length ? t(`O grupo pesa em ${heavy.map((c) => L(c.id)).join(', ')}. Relate os caminhos com os grupos na conta.`, `The group weighs on ${heavy.map((c) => L(c.id)).join(', ')}. Report the paths with the groups taken into account.`) : t('Não há evidência de que o grupo pese em nenhum constructo. Você pode relatar o PLS-SEM comum e citar esta conferência.', 'There is no evidence that the group weighs on any construct. You can report the ordinary PLS-SEM and cite this check.'),
      turned.length ? t(`A conclusão muda em: ${turned.map((p) => `${name(p)} (${p.p < 0.05 ? 'passa a ser significativo' : 'deixa de ser significativo'})`).join('; ')}.`, `The conclusion changes for: ${turned.map((p) => `${name(p)} (${p.p < 0.05 ? 'becomes significant' : 'is no longer significant'})`).join('; ')}.`) : t('Nenhuma conclusão sobre os caminhos muda.', 'No conclusion about the paths changes.'),
      varies.length ? t(`A força muda de um grupo para outro em: ${varies.map(name).join('; ')}. Procure o que os grupos têm de diferente.`, `The strength changes from one group to another for: ${varies.map(name).join('; ')}. Look for what is different about the groups.`) : '',
      varies.some((p) => p.fragile) ? t('O ajuste dessa variação chegou ao limite do que os dados sustentam. Trate-a como hipótese.', 'The fit of that variation reached the limit of what the data can support. Treat it as a hypothesis.') : '',
      r.missing && r.missing.p !== null && r.missing.p < 0.05 ? t('O modelo deixa ligações sem explicar. Veja que seta falta e só a acrescente se a teoria apoiar.', 'The model leaves links unexplained. See which arrow is missing and only add it if theory supports it.') : '',
      r.groups < 20 ? t(`São só ${r.groups} grupos: trate a variação entre eles como indicação.`, `There are only ${r.groups} groups: treat the variation between them as an indication.`) : '',
    ].filter(Boolean),
  }
}
