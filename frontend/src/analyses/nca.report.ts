import type { T } from '../i18n.ts'
import { screenCite, type RefKey } from '../report/references.ts'
import type { Cell, Criterion, ScatterPlot, Section, Table } from '../report/types.ts'
import { BEYOND, LEVELS, type Nca } from './nca.ts'

type Pair = Nca['pairs'][number]
/** Necessária quando o efeito é relevante e maior que o do acaso. */
export const isNecessary = (p: Pair) => (p.ce.d ?? 0) >= 0.1 && (p.ce.p ?? 1) < 0.05

export function ncaSection(r: Nca, t: T, L: (id: string) => string): Section {
  const from = (ref: RefKey, text: string): Criterion => ({ text, source: screenCite(ref), ref })
  const arrow = (p: Pair) => `${L(p.from)} → ${L(p.to)}`
  const targets = [...new Set(r.pairs.map((p) => p.to))]
  const direct = r.pairs.filter((p) => p.direct)
  const found = direct.filter(isNecessary)
  const size = (d: number) => (d < 0.1 ? t('pequeno', 'small') : d < 0.3 ? t('médio', 'medium') : d < 0.5 ? t('grande', 'large') : t('muito grande', 'very large'))
  const reading = (p: Pair): Cell =>
    isNecessary(p) ? { v: t(`necessária, efeito ${size(p.ce.d!)}`, `necessary, ${size(p.ce.d!)} effect`), strong: true }
      : { v: (p.ce.d ?? 0) >= 0.1 ? t('não dá para afirmar: pode ser acaso', 'cannot be claimed: may be chance') : t('não é necessária', 'not necessary') }
  const effects = (list: Pair[], detail: boolean, title: string): Table => ({
    title, corner: t('Condição → resultado', 'Condition → outcome'), detail,
    columns: [t('Efeito d', 'Effect d'), t('Valor-p', 'P-value'), t('Leitura', 'Reading')],
    rows: list.map((p) => ({ head: arrow(p), cells: [{ v: p.ce.d }, { v: p.ce.p, p: true }, reading(p)] })),
    note: detail ? undefined : t(`Teto em escada (CE-FDH), sobre os escores do modelo. ${r.samples} permutações, semente ${r.seed}.`, `Step ceiling (CE-FDH), on the model scores. ${r.samples} permutations, seed ${r.seed}.`),
  })
  const cell = (v: number | null): Cell => (v === null ? { v: t('livre', 'free') } : v === BEYOND ? { v: t('acima do observado', 'above observed') } : { v, digits: 1 })
  const bottleneck = (to: string, which: 'ce' | 'cr', detail: boolean): Table => {
    const list = direct.filter((p) => p.to === to)
    return {
      title: which === 'ce' ? t(`Mínimo exigido para cada nível de ${L(to)}`, `Minimum required for each level of ${L(to)}`) : t(`Mínimo exigido para ${L(to)}, pela reta (CR-FDH)`, `Minimum required for ${L(to)}, by the line (CR-FDH)`),
      corner: t(`Nível de ${L(to)} (%)`, `Level of ${L(to)} (%)`), detail, columns: list.map((p) => `${L(p.from)} (%)`),
      rows: LEVELS.map((l, i) => ({ head: String(l), cells: list.map((p) => cell(p[which].minimum[i])) })),
      note: which === 'ce' ? t('Leia a linha do nível desejado: abaixo do mínimo de qualquer coluna, nenhum caso o alcançou. “Livre” quer dizer que qualquer valor serve. 0% e 100% são o menor e o maior escore observados.', 'Read the row of the level you want: below the minimum of any column, no case reached it. “Free” means that any value will do. 0% and 100% are the lowest and highest observed scores.') : undefined,
    }
  }
  const finals = targets.filter((id) => !r.pairs.some((p) => p.from === id))
  const indirect = r.pairs.filter((p) => !p.direct)
  // Um gráfico por condição necessária; sem nenhuma, o par de maior efeito mostra como ler.
  const drawn = found.length ? found : [...direct].sort((a, b) => (b.ce.d ?? 0) - (a.ce.d ?? 0)).slice(0, 1)
  const scatters = drawn.map((p): ScatterPlot => {
    const stairs = p.peers.flatMap((c, i): [number, number][] => (i ? [[c.x, p.peers[i - 1].y], [c.x, c.y]] : [[c.x, c.y]]))
    const cut = (y: number) => (y - p.line![0]) / p.line![1]
    const [a, b] = p.line ? [Math.max(0, cut(0)), Math.min(100, cut(100))] : [0, 0]
    return {
      title: t(`${arrow(p)}: o canto vazio, no alto à esquerda, é o que nenhum caso conseguiu`, `${arrow(p)}: the empty corner, top left, is what no case achieved`),
      x: `${L(p.from)} (%)`, y: `${L(p.to)} (%)`, points: r.points[p.from].map((x, i) => ({ x, y: r.points[p.to][i] })),
      lines: [
        { name: t('teto em escada (CE-FDH)', 'step ceiling (CE-FDH)'), points: [...stairs, [100, p.peers.at(-1)!.y]] },
        ...(p.line ? [{ name: t('teto em reta (CR-FDH)', 'line ceiling (CR-FDH)'), points: [a, b].map((x): [number, number] => [x, p.line![0] + p.line![1] * x]) }] : []),
      ],
      xRange: [0, 100], yRange: [0, 100],
    }
  })
  return {
    id: 'nca', group: 'more', title: t('Condições necessárias (NCA)', 'Necessary conditions (NCA)'),
    lead: t('Os coeficientes dizem o que ajuda. Esta parte diz o que não pode faltar: sem um mínimo da condição, o resultado não acontece, por melhor que esteja o resto.', 'The coefficients tell what helps. This part tells what cannot be missing: without a minimum of the condition, the outcome does not happen, however good the rest may be.'),
    criteria: [
      from('dul2016', t('Efeito d: abaixo de 0,1, pequeno; de 0,1 a 0,3, médio; de 0,3 a 0,5, grande; de 0,5 em diante, muito grande.', 'Effect d: below 0.1, small; from 0.1 to 0.3, medium; from 0.3 to 0.5, large; from 0.5 on, very large.')),
      from('dul2020', t('Valor-p abaixo de 0,05: um efeito desse tamanho dificilmente surgiria se condição e resultado não tivessem ligação.', 'P-value below 0.05: an effect of this size would hardly arise if condition and outcome were unrelated.')),
      from('richter2020', t('A teoria também precisa sustentar a necessidade. Os números, sozinhos, não a provam.', 'Theory must also support the necessity. The numbers alone do not prove it.')),
    ],
    tables: [
      effects(direct, false, t('O que não pode faltar?', 'What cannot be missing?')),
      ...targets.filter((to) => direct.some((p) => p.to === to)).sort((a, b) => Number(finals.includes(b)) - Number(finals.includes(a))).map((to) => bottleneck(to, 'ce', !finals.includes(to))),
      ...(indirect.length ? [effects(indirect, true, t('Condições ligadas só por caminhos indiretos', 'Conditions linked only by indirect paths'))] : []),
      {
        title: t('Pelo teto em reta (CR-FDH)', 'By the line ceiling (CR-FDH)'), corner: t('Condição → resultado', 'Condition → outcome'), detail: true, columns: [t('Efeito d', 'Effect d'), t('Valor-p', 'P-value'), t('Casos acima da reta', 'Cases above the line')],
        rows: direct.map((p) => ({ head: arrow(p), cells: [{ v: p.cr.d }, { v: p.cr.p, p: true }, { v: p.above, digits: 0 }] })),
        note: t('A reta suaviza a escada. Se as duas concordam, a conclusão não depende da forma do teto.', 'The line smooths the steps. If both agree, the conclusion does not depend on the shape of the ceiling.'),
      },
      ...finals.map((to) => bottleneck(to, 'cr', true)),
      {
        title: t('Casos que definem o teto', 'Cases that define the ceiling'), corner: t('Condição → resultado', 'Condition → outcome'), detail: true, columns: [t('Linhas dos dados', 'Rows of the data')],
        rows: direct.map((p) => ({ head: arrow(p), cells: [{ v: p.peers.flatMap((c) => c.rows).join('; ') }] })),
        note: t('O teto depende de poucos casos. Confira se eles não têm erro de digitação.', 'The ceiling depends on a few cases. Check that they have no typing errors.'),
      },
    ],
    scatters,
    advice: [
      ...found.map((p) => {
        const i = LEVELS.indexOf(80)
        const m = p.ce.minimum[i]
        return m === null
          ? t(`${L(p.from)} é necessário para os níveis mais altos de ${L(p.to)}. Veja o mínimo na tabela.`, `${L(p.from)} is necessary for the highest levels of ${L(p.to)}. See the minimum in the table.`)
          : t(`Garanta ${L(p.from)} antes de investir no resto: para ${L(p.to)} chegar a 80%, ele precisa de pelo menos ${m.toFixed(0)}%.`, `Secure ${L(p.from)} before investing in the rest: for ${L(p.to)} to reach 80%, it needs at least ${m.toFixed(0)}%.`)
      }),
      ...(found.length ? [t('Confira a tabela “Casos que definem o teto”: um só valor errado pode mudar esta conclusão.', 'Check the table “Cases that define the ceiling”: a single wrong value may change this conclusion.')] : [t('Nenhuma condição se mostrou necessária. Os caminhos continuam valendo: eles ajudam, mas a falta de um pode ser compensada por outro.', 'No condition proved necessary. The paths still hold: they help, but the lack of one may be offset by another.')]),
    ],
  }
}
