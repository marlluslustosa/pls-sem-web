import type { EngineSpec, Estimate } from '../contract/engine.ts'
import type { Nca } from '../analyses/nca.ts'
import { isNecessary } from '../analyses/nca.report.ts'
import type { T } from '../i18n.ts'
import { screenCite } from './references.ts'
import type { Cell, ScatterPlot, Section, Table } from './types.ts'

/** Mapa de importância e desempenho: onde agir primeiro para melhorar cada destino. */
export function ipmaSection(e: Estimate, spec: EngineSpec, t: T, L: (id: string) => string, nca?: Nca): Section | null {
  const m = e.ipma
  if (!m || spec.interactions.length || spec.consistent) return null
  const at = (id: string) => e.ids.indexOf(id)
  const targets = e.ids.filter((id) => spec.paths.some(([, b]) => b === id))
  const finals = targets.filter((id) => !spec.paths.some(([a]) => a === id))
  const order = [...finals, ...targets.filter((id) => !finals.includes(id))]
  const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length
  const tables: Table[] = []
  const plots: ScatterPlot[] = []
  const advice: string[] = []
  const negative = spec.constructs.some((c) => c.items.some((x) => (m.itemWeights[e.indicators.indexOf(x)] ?? 0) < 0))
  for (const to of order) {
    const rows = e.ids.flatMap((id) => {
      const [x, y] = [m.importance[at(id)][at(to)], m.performance[at(id)]]
      return x === null || y === null || id === to ? [] : [{ id, x, y }]
    }).sort((a, b) => b.x - a.x)
    if (!rows.length) continue
    const main = finals.includes(to)
    const needed = (id: string) => !!nca?.pairs.some((p) => p.from === id && p.to === to && isNecessary(p))
    const cross = { x: mean(rows.map((r) => r.x)), y: mean(rows.map((r) => r.y)) }
    const first = (r: { x: number; y: number }) => rows.length > 1 && r.x > 0 && r.x >= cross.x && r.y < cross.y
    tables.push({
      title: t(`Para melhorar ${L(to)}`, `To improve ${L(to)}`), corner: t('Constructo', 'Construct'), detail: !main,
      columns: [t('Importância', 'Importance'), t('Desempenho (0 a 100)', 'Performance (0 to 100)'), ...(nca ? [t('Pode faltar?', 'Can it be missing?')] : []), t('Leitura', 'Reading')],
      rows: rows.map((r) => ({ head: L(r.id), cells: [{ v: r.x }, { v: r.y, digits: 1 }, ...(nca ? [{ v: needed(r.id) ? t('não: é necessário', 'no: it is necessary') : t('sim', 'yes'), strong: needed(r.id) }] : []), reading(r)] })),
      note: t(`Desempenho atual de ${L(to)}: ${num(m.performance[at(to)], t)}. Importância é quanto ele sobe, em pontos, quando o constructo da linha sobe um ponto.`, `Current performance of ${L(to)}: ${num(m.performance[at(to)], t)}. Importance is how much it rises, in points, when the construct in the row rises one point.`),
    })
    function reading(r: { x: number; y: number }): Cell {
      if (rows.length < 2) return { v: t('único antecedente', 'only antecedent') }
      if (r.x <= 0) return { v: t('não ajuda a aumentar', 'does not help to increase') }
      if (first(r)) return { v: t('prioridade: pesa muito e vai mal', 'priority: matters a lot and does poorly'), strong: true }
      if (r.x >= cross.x) return { v: t('manter: pesa muito e vai bem', 'keep: matters a lot and does well') }
      return { v: t('pesa pouco', 'matters little') }
    }
    if (main && rows.length > 1) {
      const [hi, lo] = [Math.max(...rows.map((r) => r.x)), Math.min(0, ...rows.map((r) => r.x))]
      plots.push({
        title: t(`Importância e desempenho para ${L(to)}`, `Importance and performance for ${L(to)}`), x: t('Importância', 'Importance'), y: t('Desempenho', 'Performance'),
        points: rows.map((r) => ({ name: L(r.id), x: r.x, y: r.y })), cross, zone: t('prioridade', 'priority'),
        xRange: [lo * 1.1, (hi || 0.1) * 1.15], yRange: [Math.min(0, ...rows.map((r) => r.y)), Math.max(100, ...rows.map((r) => r.y))],
      })
      const top = rows.filter(first)
      if (top.length) advice.push(t(`Para melhorar ${L(to)}, comece por ${top.map((r) => L(r.id)).join(', ')}: a influência é grande e ainda há espaço para crescer.`, `To improve ${L(to)}, start with ${top.map((r) => L(r.id)).join(', ')}: the influence is large and there is still room to grow.`))
      const must = rows.filter((r) => needed(r.id))
      if (must.length) advice.push(t(`${must.map((r) => L(r.id)).join(', ')}: condição necessária para ${L(to)}. Garanta o mínimo antes de melhorar o resto.`, `${must.map((r) => L(r.id)).join(', ')}: necessary condition for ${L(to)}. Secure the minimum before improving the rest.`))
    }
  }
  for (const to of finals) {
    const rows = spec.constructs.flatMap((c) => {
      const total = m.importance[at(c.id)][at(to)]
      return total === null || c.id === to ? [] : c.items.map((x) => { const k = e.indicators.indexOf(x); return { x, c: c.id, i: total * (m.itemWeights[k] ?? 0), p: m.items[k] } })
    }).sort((a, b) => b.i - a.i)
    if (rows.length) tables.push({
      title: t(`Indicadores, para melhorar ${L(to)}`, `Indicators, to improve ${L(to)}`), corner: t('Indicador', 'Indicator'), detail: true,
      columns: [t('Constructo', 'Construct'), t('Importância', 'Importance'), t('Desempenho (0 a 100)', 'Performance (0 to 100)')],
      rows: rows.map((r) => ({ head: L(r.x), cells: [{ v: L(r.c) }, { v: r.i }, { v: r.p, digits: 1 }] })),
    })
  }
  if (negative) advice.push(t('Há indicador com peso negativo. Verifique se ele está invertido em relação aos outros; até lá, não use este mapa.', 'Some indicator has a negative weight. Check whether it is reversed in relation to the others; until then, do not use this map.'))
  return {
    id: 'ipma', group: 'final', title: t('Importância e desempenho', 'Importance and performance'),
    lead: t('Mostra onde agir primeiro: o que mais influencia o resultado e ainda tem desempenho baixo. Também chamado de IPMA.', 'Shows where to act first: what most influences the outcome and still performs poorly. Also called IPMA.'),
    criteria: [
      { text: t('Dê prioridade aos constructos de importância acima da média e desempenho abaixo da média.', 'Give priority to the constructs with above-average importance and below-average performance.'), source: screenCite('ringle2016'), ref: 'ringle2016' },
      { text: t('Todos os indicadores precisam apontar na mesma direção: valor maior significa mais desempenho.', 'All indicators must point in the same direction: a higher value means more performance.'), source: screenCite('ringle2016'), ref: 'ringle2016' },
      ...(nca ? [{ text: t('Um constructo necessário vem antes dos outros, mesmo com importância baixa.', 'A necessary construct comes before the others, even with low importance.'), source: screenCite('hauff2024'), ref: 'hauff2024' as const }] : []),
      { text: t('A escala de 0 a 100 usa o menor e o maior valor respondidos. Se ninguém marcou um extremo da escala, o desempenho muda um pouco.', 'The 0 to 100 scale uses the lowest and the highest answered values. If nobody chose an extreme of the scale, performance changes a little.'), source: t('Observação', 'Remark') },
    ],
    tables, scatters: plots, advice,
    next: nca ? undefined : { analysis: 'nca', question: t('Algum destes não pode faltar?', 'Is any of these indispensable?') },
  }
}
const num = (v: number | null, t: T) => (v === null ? '–' : t('pt', 'en') === 'pt' ? v.toFixed(1).replace('.', ',') : v.toFixed(1))
