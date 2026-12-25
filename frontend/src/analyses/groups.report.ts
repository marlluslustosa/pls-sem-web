import type { T } from '../i18n.ts'
import { screenCite, type RefKey } from '../report/references.ts'
import type { Cell, Criterion, Section } from '../report/types.ts'
import type { Groups } from './groups.ts'

export function groupsSection(r: Groups, t: T, L: (id: string) => string): Section {
  const na: Cell = { v: null }
  const different = r.constructs.filter((c) => !c.single && c.p < 0.05)
  const unequal = new Set(different.map((c) => c.id))
  const same = (c: Groups['constructs'][number]) => c.mean.p >= 0.05 && c.variance.p >= 0.05
  const full = !different.length && r.constructs.every(same)
  // O nome do termo de moderação traz os dois constructos; basta um deles ser medido de outro jeito.
  const doubtful = (p: Groups['paths'][number]) => different.some((c) => [p.from, p.to].some((id) => id === c.id || L(id).split(' × ').includes(L(c.id))))
  const changed = r.paths.filter((p) => p.permutation < 0.05 && !doubtful(p))
  const [a, b] = [r.a, r.b].map((g) => `${r.column}: ${g.name} (n = ${g.n})`)
  const from = (ref: RefKey, text: string): Criterion => ({ text, source: screenCite(ref), ref })
  const arrow = (p: { from: string; to: string }) => `${L(p.from)} → ${L(p.to)}`
  return {
    id: 'groups', group: 'more', title: t('Comparação de grupos', 'Group comparison'),
    lead: t(
      `Mostra se os caminhos mudam entre ${a} e ${b}. Antes de comparar, verifica se os constructos são medidos do mesmo jeito nos dois grupos.`,
      `Shows whether the paths change between ${a} and ${b}. Before comparing, it checks whether the constructs are measured in the same way in both groups.`),
    criteria: [
      from('henseler2016', t('Só compare os caminhos se a correlação c não ficar abaixo do mínimo esperado (valor-p de 0,05 ou mais): o constructo tem a mesma composição nos dois grupos.', 'Compare the paths only if the correlation c is not below the expected minimum (p-value of 0.05 or more): the construct has the same composition in both groups.')),
      from('henseler2016', t('Se médias e variâncias também forem iguais, a invariância é completa e os grupos podem ser analisados juntos.', 'If means and variances are also equal, invariance is full and the groups can be analyzed together.')),
      from('chin2010', t('Valor-p abaixo de 0,05: a diferença entre os caminhos é maior que a obtida ao sortear os casos entre os grupos.', 'P-value below 0.05: the difference between the paths is larger than the one obtained by shuffling the cases between groups.')),
    ],
    tables: [
      {
        title: t('1. Os constructos são medidos do mesmo jeito?', '1. Are the constructs measured in the same way?'), corner: t('Constructo', 'Construct'),
        columns: [t('Correlação c', 'Correlation c'), t('Mínimo esperado (5%)', 'Expected minimum (5%)'), t('Valor-p', 'P-value'), t('Leitura', 'Reading')],
        rows: r.constructs.map((c) => ({
          head: L(c.id),
          cells: c.single ? [na, na, na, { v: t('item único: igual por definição', 'single item: equal by definition') }]
            : [{ v: c.c }, { v: c.bound }, { v: c.p, p: true }, unequal.has(c.id) ? { v: t('medido de outro jeito', 'measured differently'), status: 'bad' as const, tag: ' ' } : { v: t('medido do mesmo jeito', 'measured in the same way'), status: 'ok' as const, tag: ' ' }],
        })),
        note: t('O modelo, os indicadores e o tratamento dos dados são os mesmos nos dois grupos, o que atende ao primeiro passo do MICOM.', 'The model, the indicators and the data treatment are the same in both groups, which meets the first step of MICOM.'),
      },
      {
        title: t('2. Os caminhos mudam entre os grupos?', '2. Do the paths change between the groups?'), corner: t('Caminho', 'Path'),
        columns: [r.a.name, r.b.name, t('Diferença', 'Difference'), t('Valor-p', 'P-value'), t('Leitura', 'Reading')],
        rows: r.paths.map((p) => ({
          head: arrow(p),
          cells: [{ v: p.a }, { v: p.b }, { v: p.diff }, { v: p.permutation, p: true },
            doubtful(p) ? { v: t('não comparar: a medida mudou', 'do not compare: the measure changed'), status: 'warn', tag: ' ' }
              : p.permutation < 0.05 ? { v: t('muda entre os grupos', 'changes between groups'), strong: true } : { v: t('sem diferença clara', 'no clear difference') }],
        })),
        note: t(`Teste de permutação com ${r.samples} sorteios e semente ${r.seed}.`, `Permutation test with ${r.samples} draws and seed ${r.seed}.`),
      },
      {
        title: t('Médias e variâncias dos constructos', 'Construct means and variances'), corner: t('Constructo', 'Construct'), detail: true,
        columns: [t('Diferença de médias', 'Mean difference'), t('Faixa do acaso (95%)', 'Chance range (95%)'), t('Valor-p', 'P-value'), t('Diferença de variâncias (log)', 'Variance difference (log)'), t('Faixa do acaso (95%)', 'Chance range (95%)'), t('Valor-p', 'P-value')],
        rows: r.constructs.map((c) => ({ head: L(c.id), cells: [c.mean, c.variance].flatMap((x): Cell[] => [{ v: x.value }, { v: range(x.low, x.high, t) }, { v: x.p, p: true }]) })),
        note: t('Os escores vêm da estimação com os dois grupos juntos.', 'The scores come from the estimation with both groups together.'),
      },
      {
        title: t('Outros testes da diferença', 'Other tests of the difference'), corner: t('Caminho', 'Path'), detail: true,
        columns: [t('Permutação', 'Permutation'), 'PLS-MGA', t('Teste t de Welch', 'Welch t-test')],
        rows: r.paths.map((p) => ({ head: arrow(p), cells: [p.permutation, p.mga, p.welch].map((v): Cell => ({ v, p: true })) })),
        note: t('Valores-p bicaudais. Quando os três concordam, a conclusão é mais segura.', 'Two-tailed p-values. When all three agree, the conclusion is safer.'),
      },
      {
        title: t('R² em cada grupo', 'R² in each group'), corner: t('Constructo', 'Construct'), detail: true, columns: [r.a.name, r.b.name],
        rows: r.r2.map((x) => ({ head: L(x.id), cells: [{ v: x.a }, { v: x.b }] })),
      },
    ],
    advice: [
      ...(different.length ? [t(`${names(different.map((c) => L(c.id)), t)}: a medida muda entre os grupos. Reveja os indicadores ou não compare os caminhos ligados a ele.`, `${names(different.map((c) => L(c.id)), t)}: the measure changes between groups. Review the indicators or do not compare the paths linked to it.`)] : []),
      ...changed.map((p) => {
        const stronger = Math.abs(p.a) >= Math.abs(p.b) ? r.a.name : r.b.name
        return t(`${arrow(p)} é mais forte no grupo ${stronger}. Relate os coeficientes separados e discuta por quê.`, `${arrow(p)} is stronger in group ${stronger}. Report the coefficients separately and discuss why.`)
      }),
      ...(!changed.length && full ? [t('Nada mudou de forma clara: medida, médias, variâncias e caminhos são compatíveis. Você pode analisar os casos juntos.', 'Nothing clearly changed: measure, means, variances and paths are compatible. You can analyze the cases together.')] : []),
      ...(Math.min(r.a.n, r.b.n) < 50 ? [t('Há um grupo com menos de 50 casos. Com grupos pequenos, só diferenças muito grandes aparecem; “sem diferença clara” não prova igualdade.', 'One group has fewer than 50 cases. With small groups only very large differences show up; “no clear difference” does not prove equality.')] : []),
      ...(r.failed ? [t(`${r.failed} sorteios não tiveram solução e ficaram de fora.`, `${r.failed} draws had no solution and were left out.`)] : []),
    ],
  }
}
const range = (lo: number, hi: number, t: T) => {
  const f = (v: number) => (t('pt', 'en') === 'pt' ? v.toFixed(3).replace('.', ',') : v.toFixed(3)).replace('-', '−')
  return `${f(lo)} ${t('a', 'to')} ${f(hi)}`
}
const names = (v: string[], t: T) => (v.length < 2 ? v[0] : `${v.slice(0, -1).join(', ')} ${t('e', 'and')} ${v.at(-1)}`)
