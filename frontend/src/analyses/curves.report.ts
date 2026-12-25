import { formatNumber, type Lang, type T } from '../i18n.ts'
import { screenCite, type RefKey } from '../report/references.ts'
import type { Cell, Criterion, ScatterPlot, Section } from '../report/types.ts'
import type { Curves } from './curves.ts'

export function curvesSection(r: Curves, t: T, L: (id: string) => string): Section {
  const lang: Lang = t('pt', 'en') as Lang
  const from = (ref: RefKey, text: string): Criterion => ({ text, source: screenCite(ref), ref })
  const arrow = (p: { from: string; to: string }) => `${L(p.from)} → ${L(p.to)}`
  const bent = (p: Curves['paths'][number]) => (p.quadratic.p ?? 1) < 0.05
  const found = r.paths.filter(bent)
  // O sinal do quadrado diz se o efeito acelera ou perde força no sentido do caminho.
  const gains = (p: Curves['paths'][number]) => p.quadratic.original * p.straight > 0
  const reading = (p: Curves['paths'][number]): Cell =>
    !bent(p) ? { v: t('a reta basta', 'the straight line is enough') }
      : p.turn !== null ? { v: t('curva que muda de direção', 'curve that changes direction'), strong: true }
      : { v: gains(p) ? t('curva: o efeito cresce', 'curve: the effect grows') : t('curva: o efeito perde força', 'curve: the effect weakens'), strong: true }
  const drawn = found.length ? found : [...r.paths].sort((a, b) => Math.abs(b.quadratic.t ?? 0) - Math.abs(a.quadratic.t ?? 0)).slice(0, 1)
  const scatters = drawn.map((p): ScatterPlot => {
    const xs = Array.from({ length: 41 }, (_, i) => p.range[0] + ((p.range[1] - p.range[0]) * i) / 40)
    const ys = p.points.map((q) => q.y)
    const curve = xs.map((x): [number, number] => [x, p.linear * x + p.quadratic.original * (x * x - 1)])
    const line = [p.range[0], p.range[1]].map((x): [number, number] => [x, p.straight * x])
    const all = [...ys, ...curve.map((c) => c[1]), ...line.map((c) => c[1])]
    return {
      title: bent(p) ? t(`${arrow(p)}: a curva acompanha melhor os casos`, `${arrow(p)}: the curve follows the cases better`) : t(`${arrow(p)}: a curva quase se confunde com a reta`, `${arrow(p)}: the curve is close to the straight line`),
      x: t(`${L(p.from)} (desvios-padrão)`, `${L(p.from)} (standard deviations)`), y: t(`${L(p.to)} (desvios-padrão)`, `${L(p.to)} (standard deviations)`), points: p.points,
      lines: [{ name: t('curva', 'curve'), points: curve }, { name: t('reta', 'straight line'), points: line }],
      xRange: [p.range[0], p.range[1]], yRange: [Math.min(...all), Math.max(...all)],
    }
  })
  return {
    id: 'curves', group: 'more', title: t('Relações em curva', 'Curved relationships'),
    lead: t('O PLS-SEM supõe que cada caminho é uma reta: mais de um, sempre o mesmo tanto a mais do outro. Aqui se testa se algum deles faz curva.', 'PLS-SEM assumes that each path is a straight line: more of one, always the same extra amount of the other. Here we test whether any of them bends.'),
    criteria: [
      from('sarstedt2020', t('Valor-p abaixo de 0,05 no termo ao quadrado: a relação não é uma reta. Se nenhum for significativo, o modelo linear está bem sustentado.', 'P-value below 0.05 for the squared term: the relationship is not a straight line. If none is significant, the linear model is well supported.')),
    ],
    tables: [
      {
        title: t('Cada caminho é mesmo uma reta?', 'Is each path really a straight line?'), corner: t('Caminho', 'Path'),
        columns: [t('Efeito do quadrado', 'Squared effect'), t('Valor-p', 'P-value'), t('Leitura', 'Reading')],
        rows: r.paths.map((p) => ({ head: arrow(p), cells: [{ v: p.quadratic.original }, { v: p.quadratic.p, p: true }, reading(p)] })),
        note: t(`Um teste por caminho, com o termo ao quadrado em dois estágios. ${r.samples} subamostras, semente ${r.seed}.`, `One test per path, with the squared term in two stages. ${r.samples} subsamples, seed ${r.seed}.`),
      },
      {
        title: t('Detalhes do teste', 'Test details'), corner: t('Caminho', 'Path'), detail: true,
        columns: [t('Reta sozinha', 'Straight line alone'), t('Parte reta, com o quadrado', 'Straight part, with the square'), t('Estatística t', 't statistic'), t('IC 2,5%', 'CI 2.5%'), t('IC 97,5%', 'CI 97.5%'), 'f²'],
        rows: r.paths.map((p) => ({ head: arrow(p), cells: [{ v: p.straight }, { v: p.linear }, { v: p.quadratic.t, digits: 2 }, { v: p.quadratic.low }, { v: p.quadratic.high }, { v: p.f2 }] })),
      },
    ],
    scatters,
    advice: [
      ...found.map((p) => p.turn !== null
        ? t(`${arrow(p)}: o efeito muda de direção perto de ${formatNumber(p.turn, lang, 1)} desvio-padrão de ${L(p.from)}. Olhe o gráfico antes de concluir e confira se a teoria explica isso.`, `${arrow(p)}: the effect changes direction near ${formatNumber(p.turn, lang, 1)} standard deviations of ${L(p.from)}. Look at the plot before concluding and check whether theory explains it.`)
        : t(`${arrow(p)}: relate a curva como verificação de robustez e veja se a teoria a explica. O coeficiente do modelo continua sendo o efeito médio.`, `${arrow(p)}: report the curve as a robustness check and see whether theory explains it. The model coefficient is still the average effect.`)),
      ...(found.length > 0 && r.paths.length > 4 ? [t(`Foram ${r.paths.length} testes: um resultado isolado e perto de 0,05 pode ser acaso.`, `There were ${r.paths.length} tests: a single result close to 0.05 may be chance.`)] : []),
      ...(found.length ? [] : [t('Nenhuma curva significativa. Diga no trabalho que a linearidade foi testada.', 'No significant curve. State in the paper that linearity was tested.')]),
      ...(r.plain ? [t('O teste usa o PLS-SEM padrão: o PLS consistente não corrige termos ao quadrado.', 'The test uses standard PLS-SEM: consistent PLS does not correct squared terms.')] : []),
      ...(r.skipped.length ? [t(`Sem teste: ${r.skipped.map(([a, b]) => arrow({ from: a, to: b })).join('; ')}. A origem tem só dois valores.`, `Not tested: ${r.skipped.map(([a, b]) => arrow({ from: a, to: b })).join('; ')}. The source has only two values.`)] : []),
    ],
  }
}
