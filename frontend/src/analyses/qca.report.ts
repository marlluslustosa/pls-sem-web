import type { T } from '../i18n.ts'
import { screenCite } from '../report/references.ts'
import type { Cell, Criterion, Section, Table } from '../report/types.ts'
import type { Qca, Recipe } from './qca.ts'

export function qcaSection(r: Qca, t: T, L: (id: string) => string): Section {
  const out = L(r.outcome)
  const names = r.conditions.map(L)
  const pct = (v: number) => t(String(v).replace('.', ','), String(v))
  const text = (v: Recipe['terms']) => v.map((x, j) => (x === null ? '' : x ? t(`${names[j]} alto`, `high ${names[j]}`) : t(`${names[j]} baixo`, `low ${names[j]}`))).filter(Boolean).join(' + ') || t('qualquer caso', 'any case')
  const recipes = (s: Qca['high'], title: string, detail: boolean): Table => ({
    title, corner: t('Receita', 'Recipe'), ...(detail ? { detail } : {}),
    columns: [...names, t('Consistência', 'Consistency'), t('Cobertura', 'Coverage'), t('Cobertura única', 'Unique coverage')],
    rows: [
      ...s.recipes.map((x, i) => ({
        head: String(i + 1),
        cells: [
          ...x.terms.map((v, j): Cell => (v === null ? { v: null } : { v: `${v ? t('alto', 'high') : t('baixo', 'low')}${x.core[j] ? ' ●' : ''}`, strong: x.core[j] })),
          { v: x.consistency }, { v: x.coverage }, { v: x.unique },
        ],
      })),
      { head: t('Todas juntas', 'All together'), cells: [...names.map((): Cell => ({ v: null })), { v: s.consistency }, { v: s.coverage }, { v: null }] },
    ],
    note: t('Cada linha é uma receita: basta seguir uma delas. ● marca as condições centrais, que ficam até na versão mais enxuta. Travessão: tanto faz. A cobertura diz quanto do resultado a receita explica. Esta é a solução complexa: usa só combinações com casos nos seus dados.', 'Each row is a recipe: following one of them is enough. ● marks the core conditions, which stay even in the leanest version. A dash means it does not matter. Coverage tells how much of the outcome the recipe explains. This is the complex solution: it uses only combinations that have cases in your data.'),
  })
  const cite = (text: string): Criterion => ({ source: screenCite('cangialosi2023'), ref: 'cangialosi2023', text })
  const needed = r.necessity.flatMap((x) => [
    ...(x.present[0] > 0.9 && x.present[1] > 0.6 ? [t(`${L(x.id)} alto`, `high ${L(x.id)}`)] : []),
    ...(x.absent[0] > 0.9 && x.absent[1] > 0.6 ? [t(`${L(x.id)} baixo`, `low ${L(x.id)}`)] : []),
  ])
  const need = (v: [number, number]): Cell[] => [{ v: v[0], strong: v[0] > 0.9 && v[1] > 0.6 }, { v: v[1] }]
  const some = r.high.recipes.length
  const kept = r.rows.reduce((s, x) => s + x.n, 0) / r.n
  return {
    id: 'qca', group: 'more', title: t('Combinações que bastam (fsQCA)', 'Combinations that are enough (fsQCA)'),
    lead: t(`Mostra que combinações de condições levam a ${out} alto. O modelo mede o efeito de cada seta sozinha; aqui, o que conta é o conjunto, e pode haver mais de um caminho.`, `Shows which combinations of conditions lead to high ${out}. The model measures the effect of each arrow on its own; here, what counts is the set, and there may be more than one way.`),
    criteria: [
      cite(t('Uma linha da tabela conta como receita com consistência de pelo menos 0,75 e PRI de pelo menos 0,50. A PRI evita receitas que servem ao mesmo tempo para o resultado alto e o baixo.', 'A row of the table counts as a recipe with consistency of at least 0.75 and PRI of at least 0.50. The PRI avoids recipes that serve both the high and the low outcome.')),
      cite(t('Cada linha precisa de pelo menos 2 casos em amostras com menos de 150 e de 3 nas maiores, mantendo ao menos 80% dos casos.', 'Each row needs at least 2 cases in samples smaller than 150 and 3 in larger ones, keeping at least 80% of the cases.')),
      cite(t('Condição necessária: consistência acima de 0,90 e cobertura acima de 0,60.', 'Necessary condition: consistency above 0.90 and coverage above 0.60.')),
      cite(t('Condições centrais são as que aparecem também na solução parcimoniosa, a mais enxuta; as outras são periféricas.', 'Core conditions are those that also appear in the parsimonious solution, the leanest one; the others are peripheral.')),
    ],
    tables: [
      ...(some ? [recipes(r.high, t(`Receitas para ${out} alto`, `Recipes for high ${out}`), false)] : []),
      ...(r.low.recipes.length ? [recipes(r.low, t(`Receitas para ${out} baixo`, `Recipes for low ${out}`), some > 0)] : []),
      {
        title: t('Alguma condição é indispensável?', 'Is any condition indispensable?'), corner: t('Condição', 'Condition'),
        columns: [t('Alta: consistência', 'High: consistency'), t('Alta: cobertura', 'High: coverage'), t('Baixa: consistência', 'Low: consistency'), t('Baixa: cobertura', 'Low: coverage')],
        rows: r.necessity.map((x) => ({ head: L(x.id), cells: [...need(x.present), ...need(x.absent)] })),
      },
      {
        title: t('Tabela-verdade', 'Truth table'), corner: t('Linha', 'Row'), detail: true,
        columns: [...names, t('Casos', 'Cases'), t('Consistência', 'Consistency'), 'PRI', t('Conta?', 'Counts?')],
        rows: r.rows.map((x, i) => ({ head: String(i + 1), cells: [...names.map((_, j): Cell => ({ v: x.bits & (1 << j) ? t('alto', 'high') : t('baixo', 'low') })), { v: x.n, digits: 0 }, { v: x.consistency }, { v: x.pri }, { v: x.out ? t('sim', 'yes') : t('não', 'no') }] })),
        note: t(`Só linhas com pelo menos ${r.cut.cases} casos. Exigido: consistência ${pct(r.cut.consistency)} e PRI ${pct(r.cut.pri)}.`, `Only rows with at least ${r.cut.cases} cases. Required: consistency ${pct(r.cut.consistency)} and PRI ${pct(r.cut.pri)}.`),
      },
      {
        title: t('Como os escores viraram alto e baixo', 'How the scores became high and low'), corner: t('Constructo', 'Construct'), detail: true,
        columns: [t('Alto (0,95)', 'High (0.95)'), t('Meio (0,50)', 'Middle (0.50)'), t('Baixo (0,05)', 'Low (0.05)')],
        rows: Object.entries(r.anchors).map(([id, a]) => ({ head: L(id), cells: a.map((v) => ({ v })) })),
        note: t('Percentis 95, 50 e 5 dos escores padronizados. “Alto” quer dizer alto dentro desta amostra.', 'Percentiles 95, 50 and 5 of the standardized scores. “High” means high within this sample.'),
      },
    ],
    advice: [
      some
        ? t(`${some === 1 ? 'Uma receita basta' : `${some} receitas bastam`} para ${out} alto: ${r.high.recipes.map((x) => text(x.terms)).join('; ou ')}.`, `${some === 1 ? 'One recipe is' : `${some} recipes are`} enough for high ${out}: ${r.high.recipes.map((x) => text(x.terms)).join('; or ')}.`)
        : t(`Nenhuma combinação foi consistente o bastante para ${out} alto. Isso também é um resultado: relate-o.`, `No combination was consistent enough for high ${out}. This is a result too: report it.`),
      needed.length
        ? t(`Indispensável para ${out} alto: ${needed.join(', ')}.`, `Indispensable for high ${out}: ${needed.join(', ')}.`)
        : t('Nenhuma condição sozinha é indispensável.', 'No single condition is indispensable.'),
      ...(kept < 0.8 ? [t(`As linhas usadas guardam só ${Math.round(kept * 100)}% dos casos. Diminua os casos por linha ou use menos condições.`, `The rows used keep only ${Math.round(kept * 100)}% of the cases. Lower the cases per row or use fewer conditions.`)] : []),
      ...(r.tied ? [t('Há outra solução com o mesmo tamanho. As receitas acima são uma das respostas possíveis.', 'There is another solution of the same size. The recipes above are one of the possible answers.')] : []),
      ...(r.exact ? [] : [t('A busca pela menor solução foi interrompida por causa do número de condições. Pode haver receitas mais curtas.', 'The search for the smallest solution was interrupted because of the number of conditions. There may be shorter recipes.')]),
      ...(r.plain ? [t('Usa os escores do PLS-SEM padrão, sem a correção do PLSc.', 'Uses the scores of standard PLS-SEM, without the PLSc correction.')] : []),
    ],
  }
}
