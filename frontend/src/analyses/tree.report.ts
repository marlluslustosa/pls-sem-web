import type { T } from '../i18n.ts'
import { screenCite } from '../report/references.ts'
import type { Cell, Section } from '../report/types.ts'
import type { Tree } from './tree.ts'

export function treeSection(r: Tree, t: T, L: (id: string) => string): Section {
  const all = t('Todos', 'All')
  const arrow = (i: number) => `${L(r.paths[i][0])} → ${L(r.paths[i][1])}`
  const list = (v: string[]) => v.join(', ')
  const none = !r.splits.length
  const small = r.segments.filter((s) => s.n < r.minimum)
  const top = r.splits[0]
  return {
    id: 'tree', group: 'more', title: t('Árvore de grupos (PATHMOX)', 'Group tree (PATHMOX)'),
    lead: none
      ? t('Nenhuma coluna dos dados divide as pessoas em grupos com caminhos diferentes.', 'No column of the data splits people into groups with different paths.')
      : t(`A coluna que mais muda o modelo é ${top.column}. As divisões formam ${r.segments.length} grupos com caminhos diferentes.`, `The column that changes the model the most is ${top.column}. The splits form ${r.segments.length} groups with different paths.`),
    criteria: [
      { source: screenCite('lamberti2016'), ref: 'lamberti2016', text: t('A cada passo, fica a divisão com o maior F: aquela em que os caminhos mais diferem entre os dois lados. O ramo para quando nenhuma divisão é significativa.', 'At each step, the split with the largest F is kept: the one in which the paths differ the most between both sides. The branch stops when no split is significant.') },
      { source: t('Observação', 'Remark'), text: t('O valor-p já está corrigido (Bonferroni) pelo número de divisões testadas. Sem isso, testar muitas colunas acharia diferenças por acaso.', 'The p-value is already corrected (Bonferroni) for the number of splits tested. Without that, testing many columns would find differences by chance.') },
    ],
    tables: [
      ...(none ? [] : [{
        title: t('As divisões', 'The splits'), corner: t('Quem', 'Who'),
        columns: [t('Coluna', 'Column'), t('Um lado', 'One side'), t('Outro lado', 'Other side'), 'F', t('Valor-p corrigido', 'Corrected p-value'), t('Seta que mais muda', 'Arrow that changes most')],
        rows: r.splits.map((s) => ({ head: s.path.join(' · ') || all, cells: [{ v: s.column }, { v: `${list(s.sides[0])} (n = ${s.n[0]})` }, { v: `${list(s.sides[1])} (n = ${s.n[1]})` }, { v: s.f, digits: 2 }, { v: s.adjusted, p: true }, { v: arrow(s.arrow.index) }] satisfies Cell[] })),
      }, {
        title: t('Os caminhos em cada grupo', 'The paths in each group'), corner: t('Caminho', 'Path'), columns: [all, ...r.segments.map((s) => s.name)],
        rows: [
          ...r.paths.map((_, i) => ({ head: arrow(i), cells: [r.whole, ...r.segments].map((s) => ({ v: s.paths[i] })) })),
          ...r.targets.map((id, i) => ({ head: t(`R² de ${L(id)}`, `R² of ${L(id)}`), cells: [r.whole, ...r.segments].map((s) => ({ v: s.r2[i] })) })),
          { head: t('Casos', 'Cases'), cells: [r.whole, ...r.segments].map((s) => ({ v: s.n, digits: 0 })) },
        ],
      }]),
      ...(r.candidates.length ? [{
        title: t('Todas as colunas, da que mais separa à que menos', 'All columns, from the most to the least separating'), corner: t('Coluna', 'Column'), detail: !none,
        columns: [t('Um lado', 'One side'), t('Outro lado', 'Other side'), 'F', t('Valor-p corrigido', 'Corrected p-value')],
        rows: r.candidates.slice(0, 15).map((c) => ({ head: c.column, cells: [{ v: `${list(c.sides[0])} (n = ${c.n[0]})` }, { v: `${list(c.sides[1])} (n = ${c.n[1]})` }, { v: c.f, digits: 2 }, { v: c.adjusted, p: true }] satisfies Cell[] })),
        note: t(`Melhor divisão de cada coluna. Grupos com pelo menos ${r.least} casos.`, `Best split of each column. Groups with at least ${r.least} cases.`),
      }] : []),
    ],
    advice: [
      ...(none ? [r.candidates.length ? t('Um só modelo serve a todos, no que estas colunas permitem ver.', 'A single model serves everyone, as far as these columns can show.') : t('Faltam colunas que descrevam as pessoas, como gênero, idade ou curso, com casos suficientes em cada grupo.', 'Columns that describe the people are missing, such as gender, age or course, with enough cases in each group.')]
        : [t(`Use Comparar grupos com ${top.column} para testar cada caminho, com a invariância da mensuração. A árvore escolheu a divisão olhando os dados: trate-a como pista.`, `Use Compare groups with ${top.column} to test each path, with measurement invariance. The tree chose the split by looking at the data: treat it as a lead.`)]),
      ...(small.length ? [t(`Há grupo com menos de ${r.minimum} casos, pouco para tantas setas. Não interprete os caminhos dele.`, `There is a group with fewer than ${r.minimum} cases, too few for so many arrows. Do not interpret its paths.`)] : []),
      ...(r.dropped ? [t('Os termos de moderação ficaram fora deste cálculo.', 'Moderation terms were left out of this calculation.')] : []),
      ...(r.plain ? [t('O cálculo usa os escores do PLS-SEM padrão, porque o PLS consistente não tem escores próprios.', 'The calculation uses the scores of standard PLS-SEM, because consistent PLS has no scores of its own.')] : []),
    ],
    ...(none ? {} : { segment: 'tree' as const, next: { analysis: 'groups' as const, question: t('Essa diferença entre os grupos se confirma?', 'Is this difference between groups confirmed?') } }),
  }
}
