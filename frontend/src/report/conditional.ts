import { formatNumber, type Lang, type T } from '../i18n.ts'
import type { BootstrapSummary } from '../state/project.ts'
import { screenCite, type RefKey } from './references.ts'
import type { ReportFacts } from './facts.ts'
import type { Cell, Criterion, ScatterPlot, Table } from './types.ts'

type Conditional = NonNullable<BootstrapSummary['conditional']>
type Curve = Conditional['slopes'][number]['curve']

/** Faixas do moderador em que o intervalo de confiança não contém zero (Johnson-Neyman). */
export function significantRanges(curve: Curve, [lo, hi]: [number, number]): [number, number][] {
  const sign = (c: Curve[number]) => (c.low > 0 ? 1 : c.high < 0 ? -1 : 0)
  const out: [number, number][] = []
  let start: number | null = null
  const crossing = (a: Curve[number], b: Curve[number], side: number) => {
    const [u, v] = side > 0 ? [a.low, b.low] : [a.high, b.high]
    return a.level + ((b.level - a.level) * -u) / (v - u)
  }
  curve.forEach((c, i) => {
    const before = i ? curve[i - 1] : null
    const [now, was] = [sign(c), before ? sign(before) : 0]
    if (now === was) return
    if (was && start !== null) { out.push([start, crossing(before!, c, was)]); start = null }
    if (now) start = before ? crossing(before, c, now) : c.level
  })
  if (start !== null) out.push([start, curve.at(-1)!.level])
  return out.map(([a, b]): [number, number] => [Math.max(a, lo), Math.min(b, hi)]).filter(([a, b]) => b > a)
}

/** O que a moderação ganha com o bootstrapping: efeito por nível, faixa significativa e mediação moderada. */
export function conditionalParts(c: Conditional, products: ReportFacts['products'], t: T, L: (id: string) => string): { tables: Table[]; criteria: Criterion[]; scatters: ScatterPlot[]; advice: string[] } {
  const lang = t('pt', 'en') as Lang
  const f = (v: number) => formatNumber(v, lang, 2)
  const from = (ref: RefKey, text: string): Criterion => ({ text, source: screenCite(ref), ref })
  const names = [t('−1 DP', '−1 SD'), t('média', 'mean'), t('+1 DP', '+1 SD')]
  const rangeOf = (s: Conditional['slopes'][number]): [number, number] => {
    const [a, b] = products[s.term]?.range ?? [-2, 2]
    return [Math.max(a, -4), Math.min(b, 4)]
  }
  const zones = c.slopes.map((s) => ({ s, seen: rangeOf(s), parts: significantRanges(s.curve, rangeOf(s)) }))
  const zoneText = ({ seen: [lo, hi], parts }: (typeof zones)[number]) =>
    !parts.length ? t('em nenhuma', 'nowhere')
      : parts.length === 1 && parts[0][0] <= lo && parts[0][1] >= hi ? t('em toda a faixa observada', 'over the whole observed range')
      : parts.map(([a, b]) => (a <= lo ? t(`até ${f(b)} DP`, `up to ${f(b)} SD`) : b >= hi ? t(`a partir de ${f(a)} DP`, `from ${f(a)} SD up`) : t(`de ${f(a)} a ${f(b)} DP`, `from ${f(a)} to ${f(b)} SD`))).join('; ')
  const holds = (s: { low: number; high: number }) => s.low > 0 || s.high < 0
  const tables: Table[] = [
    {
      title: t('Para quem o efeito existe?', 'For whom does the effect exist?'), corner: t('Caminho e nível do moderador', 'Path and moderator level'),
      columns: [t('Efeito', 'Effect'), t('Valor-p', 'P-value'), t('IC inferior', 'CI lower'), t('IC superior', 'CI upper')],
      rows: c.slopes.flatMap((s) => s.levels.map((l, i) => ({ head: t(`${L(s.from)} → ${L(s.to)}, ${L(s.moderator)} ${['em −1 DP', 'na média', 'em +1 DP'][i]}`, `${L(s.from)} → ${L(s.to)}, ${L(s.moderator)} ${['at −1 SD', 'at the mean', 'at +1 SD'][i]}`), cells: [{ v: l.original, strong: holds(l) }, { v: l.p, p: true }, { v: l.low }, { v: l.high }] as Cell[] }))),
    },
    {
      title: t('Em que faixa do moderador o efeito é significativo?', 'In which range of the moderator is the effect significant?'), corner: t('Caminho', 'Path'),
      columns: [t('Moderador', 'Moderator'), t('Faixa significativa', 'Significant range'), t('Faixa observada', 'Observed range')],
      rows: zones.map((z) => ({ head: `${L(z.s.from)} → ${L(z.s.to)}`, cells: [{ v: L(z.s.moderator) }, { v: zoneText(z), strong: !!z.parts.length }, { v: t(`${f(z.seen[0])} a ${f(z.seen[1])} DP`, `${f(z.seen[0])} to ${f(z.seen[1])} SD`) }] })),
      note: t('Técnica de Johnson-Neyman, com o intervalo do bootstrapping. DP conta desvios-padrão a partir da média do moderador.', 'Johnson-Neyman technique, with the bootstrapping interval. SD counts standard deviations from the mean of the moderator.'),
    },
  ]
  if (c.indirect.length)
    tables.push({
      title: t('A mediação muda com o moderador?', 'Does the mediation change with the moderator?'), corner: t('Trajeto', 'Route'),
      columns: [t('Moderador', 'Moderator'), ...names, t('Índice', 'Index'), t('IC inferior', 'CI lower'), t('IC superior', 'CI upper'), t('Leitura', 'Reading')],
      rows: c.indirect.map((r) => ({
        head: r.route.map(L).join(' → '),
        cells: [{ v: L(r.moderator) }, ...r.levels.map((l): Cell => ({ v: l.original, strong: holds(l) })), { v: r.index?.original ?? null }, { v: r.index?.low ?? null }, { v: r.index?.high ?? null },
          { v: !r.index ? t('compare os níveis', 'compare the levels') : holds(r.index) ? t('sim, muda', 'yes, it changes') : t('não há evidência', 'no evidence'), strong: !!r.index && holds(r.index) }],
      })),
      note: t('Efeito indireto em cada nível; em negrito, os significativos. O índice diz quanto ele muda a cada desvio-padrão do moderador. Sem índice, o moderador age em mais de um trecho.', 'Indirect effect at each level; in bold, the significant ones. The index tells how much it changes per standard deviation of the moderator. With no index, the moderator acts on more than one leg.'),
    })
  return {
    tables,
    criteria: [
      from('spiller2013', t('Faixa significativa: onde o intervalo de confiança do efeito não contém zero.', 'Significant range: where the confidence interval of the effect does not contain zero.')),
      ...(c.indirect.length ? [from('hayes2015', t('Há mediação moderada quando o intervalo de confiança do índice não contém zero.', 'There is moderated mediation when the confidence interval of the index does not contain zero.'))] : []),
    ],
    scatters: zones.map(({ s, seen: [lo, hi] }) => {
      const seen = s.curve.filter((k) => k.level >= lo && k.level <= hi)
      const edge = (key: 'value' | 'low' | 'high') => seen.map((k): [number, number] => [k.level, k[key]])
      const all = [0, ...seen.flatMap((k) => [k.low, k.high])]
      return {
        title: t(`Efeito de ${L(s.from)} sobre ${L(s.to)}, conforme ${L(s.moderator)}`, `Effect of ${L(s.from)} on ${L(s.to)}, by ${L(s.moderator)}`),
        x: t(`${L(s.moderator)} (desvios-padrão)`, `${L(s.moderator)} (standard deviations)`), y: t('Efeito', 'Effect'), points: [], zero: true,
        lines: [
          { name: t('efeito', 'effect'), points: edge('value') },
          { name: t('intervalo de confiança; onde ele não toca o zero, o efeito é significativo', 'confidence interval; where it does not touch zero, the effect is significant'), points: edge('low') },
          { name: '', points: edge('high') },
        ],
        xRange: [lo, hi], yRange: [Math.min(...all), Math.max(...all)],
      }
    }),
    advice: zones.filter((z) => z.parts.length && zoneText(z) !== t('em toda a faixa observada', 'over the whole observed range')).map((z) =>
      t(`${L(z.s.from)} → ${L(z.s.to)} só é significativo ${zoneText(z)} de ${L(z.s.moderator)}. Diga isso no trabalho em vez de falar de um efeito único.`, `${L(z.s.from)} → ${L(z.s.to)} is significant only ${zoneText(z)} of ${L(z.s.moderator)}. Say so in the paper instead of describing a single effect.`)),
  }
}
