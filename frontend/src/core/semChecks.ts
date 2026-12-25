import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { maximize } from './covariance.ts'
import { chiSquareUpper } from './distributions.ts'
import { inverse } from './linalg.ts'
import { drawSem, fitSem, scaleOf, type Sem, type SemSpec } from './sem.ts'

const PRODUCT = '×'
/** Itens de um produto, ou nulo quando é um item comum. */
export const productItems = (id: string): [string, string] | null => { const [a, b] = id.split(PRODUCT); return b ? [a, b] : null }

/** Pares de produtos que dividem um item com erro. */
export const sharedErrors = (products: string[][], single: Set<string>): [string, string][] =>
  products.flatMap((p, i) => products.slice(0, i).flatMap((q) => (p.length < 2 || q.length < 2 ? [] : p.flatMap((a) => q.filter((b) => productItems(a)!.some((k) => !single.has(k) && productItems(b)!.includes(k))).map((b): [string, string] => [b, a])))))

/**
 * Troca cada moderação por um constructo medido por produtos de itens. Os itens entram em pares, o mais
 * forte com o mais forte (Marsh, Wen e Hau, 2004), e o produto é centrado outra vez (Lin e outros, 2010).
 * Com um constructo de item único, ele multiplica todos os itens do outro.
 */
export function drawingWithProducts(spec: EngineSpec, data: EngineData): { spec: SemSpec; data: EngineData } {
  if (!spec.interactions.length) return { spec, data }
  const terms = new Set(spec.interactions.map((i) => i.id))
  const simple: EngineSpec = { ...spec, interactions: [], paths: spec.paths.filter(([a]) => !terms.has(a)) }
  const loads = new Map(fitSem(simple, data, true).coefficients.filter((c) => c.kind === 'load').map((c) => [c.to, Math.abs(c.standard)]))
  const at = new Map(spec.indicators.map((id, i) => [id, i]))
  const rows = data[0].map((_, r) => r).filter((r) => spec.indicators.every((_, c) => data[c][r] !== null))
  const centered = (v: Float64Array) => { const m = rows.reduce((s, r) => s + v[r], 0) / rows.length; return v.map((x) => x - m) }
  const ranked = (id: string) => [...spec.constructs.find((c) => c.id === id)!.items].sort((a, b) => loads.get(b)! - loads.get(a)!)
  const columns: (number | null)[][] = []
  const products = spec.interactions.map((x) => {
    const [a, b] = [ranked(x.iv), ranked(x.moderator)]
    const size = a.length === 1 || b.length === 1 ? Math.max(a.length, b.length) : Math.min(a.length, b.length)
    const items = Array.from({ length: size }, (_, i) => {
      const pair = [a[a.length === 1 ? 0 : i], b[b.length === 1 ? 0 : i]]
      const [u, v] = pair.map((id) => centered(Float64Array.from(data[at.get(id)!], (z) => z ?? 0)))
      const both = centered(u.map((z, r) => z * v[r]))
      const kept = new Set(rows)
      columns.push(Array.from(both, (z, r) => (kept.has(r) ? z : null)))
      return pair.join(PRODUCT)
    })
    return { ...x, items }
  })
  const single = new Set(spec.constructs.filter((c) => c.items.length === 1).map((c) => c.items[0]))
  // Dois produtos com o mesmo item também dividem o erro dele.
  const linked = sharedErrors(products.map((x) => x.items), single)
  return {
    spec: {
      ...spec, interactions: [], linked, products: products.map(({ id, iv, moderator }) => ({ id, iv, moderator })),
      indicators: [...spec.indicators, ...products.flatMap((x) => x.items)], constructs: [...spec.constructs, ...products.map((x) => ({ id: x.id, mode: 'A' as const, items: x.items }))],
    },
    data: [...data, ...columns],
  }
}

/** Correlações entre os constructos primeiro, caminhos depois (SAM, Rosseel e Loh, 2024). */
export function twoSteps(spec: SemSpec, measurement: Sem): Map<string, number> | null {
  const inside = new Set((spec.dimensions ?? []).filter((d) => spec.constructs.some((c) => c.items.includes(d.id))).map((d) => d.id))
  const ids = measurement.factors.map((f) => f.id).filter((id) => !inside.has(id))
  const at = ids.map((id) => measurement.factors.findIndex((f) => f.id === id))
  const n = ids.length
  // Em desvios-padrão dos constructos, menos os produtos, que têm a sua própria escala.
  const S = Float64Array.from({ length: n * n }, (_, i) => measurement.correlations[at[Math.floor(i / n)]][at[i % n]])
  const d = drawSem({ ...spec, dimensions: undefined, linked: undefined, indicators: ids, constructs: ids.map((id) => ({ id, mode: 'A', items: [id] })) }, S)
  const r = maximize(d.structure, [{ n: measurement.n, S, mean: new Float64Array(n) }], d.start)
  if (!r?.converged) return null
  const variance = (id: string) => Math.sqrt(measurement.variances[measurement.factors.findIndex((f) => f.id === id)])
  const own = new Map((spec.products ?? []).map((x) => [x.id, (variance(x.iv) * variance(x.moderator)) / variance(x.id)]))
  return new Map(d.structure.cells.filter((c) => c.kind === 'beta').map((c) => [`${d.factors[c.c]}>${d.factors[c.r]}`, r.x[c.par] * (own.get(d.factors[c.c]) ?? 1)]))
}

/** Uma equação do modelo resolvida sozinha, com o teste dos instrumentos. */
export interface Instrumental {
  to: string
  paths: { from: string; value: number; se: number; standard: number }[]
  instruments: number
  /** Sargan: valor baixo indica que algo no desenho não combina com os dados nesta parte. */
  sargan: { stat: number; df: number; p: number } | null
}
/**
 * Mínimos quadrados em dois estágios com instrumentos vindos do próprio modelo (Bollen, 1996). Cada constructo
 * é trocado pelo primeiro item menos o erro dele; servem de instrumento os itens que o modelo diz não ter
 * relação com o erro que sobra na equação. Um item único, que o modelo supõe sem erro, serve de instrumento para
 * si mesmo; com `strict`, não, como faz o pacote MIIVsem. Os produtos da moderação só entram onde há moderação.
 */
export function instruments(spec: SemSpec, data: EngineData, fit: Sem, strict = false): Instrumental[] {
  if (spec.dimensions) return []
  const rows = data[0].map((_, r) => r).filter((r) => spec.indicators.every((_, c) => data[c][r] !== null))
  const n = rows.length
  const X = spec.indicators.map((_, c) => { const v = rows.map((r) => data[c][r]!); const m = v.reduce((a, b) => a + b, 0) / n; return Float64Array.from(v, (x) => x - m) })
  const at = new Map(spec.indicators.map((id, i) => [id, i]))
  const owner = new Map(spec.constructs.flatMap((c) => c.items.map((i) => [i, c.id] as const)))
  const marker = new Map(spec.constructs.map((c) => [c.id, c.items[0]]))
  const cov = (a: number, b: number) => { let s = 0; for (let r = 0; r < n; r++) s += X[a][r] * X[b][r]; return s / n }
  /** O constructo e tudo o que está antes dele. */
  const above = (id: string, seen = new Set<string>()): Set<string> => { if (!seen.has(id)) { seen.add(id); spec.paths.filter(([, b]) => b === id).forEach(([a]) => above(a, seen)) } return seen }
  const tied = (id: string) => new Set([id, ...fit.coefficients.filter((c) => c.kind === 'covariance' && (c.from === id || c.to === id)).map((c) => (c.from === id ? c.to : c.from))])
  const sds = fit.variances.map(Math.sqrt)
  const scale = scaleOf(spec, fit.factors.map((f) => f.id))
  const index = (id: string) => fit.factors.findIndex((f) => f.id === id)
  return [...new Set(spec.paths.map(([, b]) => b))].flatMap((to): Instrumental[] => {
    const from = spec.paths.filter(([, b]) => b === to).map(([a]) => a)
    const used = [to, ...from].map((id) => marker.get(id)!)
    const moderated = from.some((id) => spec.products?.some((x) => x.id === id))
    const exact = new Set(strict ? [] : from.filter((id) => spec.constructs.find((c) => c.id === id)!.items.length === 1).map((id) => marker.get(id)!))
    const banned = tied(to)
    const shares = new Set((spec.linked ?? []).flatMap(([a, b]) => (used.includes(a) ? [b] : used.includes(b) ? [a] : [])))
    const z = spec.indicators.filter((i) => (!used.includes(i) || exact.has(i)) && (moderated || !productItems(i)) && !shares.has(i) && ![...above(owner.get(i)!)].some((k) => banned.has(k))).map((i) => at.get(i)!)
    if (z.length < from.length) return []
    const x = from.map((id) => at.get(marker.get(id)!)!)
    const y = at.get(marker.get(to)!)!
    const [k, q] = [x.length, z.length]
    const Z = inverse(Float64Array.from({ length: q * q }, (_, i) => cov(z[Math.floor(i / q)], z[i % q])), q)
    if (!Z) return []
    const project = (a: number[], b: number[]) => {
      const right = b.map((j) => { const v = z.map((i) => cov(i, j)); return z.map((_, r) => v.reduce((s, w, c) => s + Z[r * q + c] * w, 0)) })
      return a.map((i) => { const v = z.map((j) => cov(j, i)); return right.map((r) => r.reduce((s, w, c) => s + w * v[c], 0)) })
    }
    const inv = inverse(Float64Array.from(project(x, x).flat()), k)
    if (!inv) return []
    const xy = project(x, [y]).map((r) => r[0])
    const b = x.map((_, i) => xy.reduce((s, v, j) => s + inv[i * k + j] * v, 0))
    // Resíduos com os itens de verdade, e não com os previstos pelos instrumentos.
    const u = Float64Array.from({ length: n }, (_, r) => X[y][r] - b.reduce((s, v, i) => s + v * X[x[i]][r], 0))
    const s2 = u.reduce((s, v) => s + v * v, 0) / n
    const zu = z.map((i) => { let s = 0; for (let r = 0; r < n; r++) s += X[i][r] * u[r]; return s / n })
    const stat = (n * zu.reduce((s, v, i) => s + v * zu.reduce((a, w, j) => a + Z[i * q + j] * w, 0), 0)) / s2
    return [{
      to, instruments: q, sargan: q > k ? { stat, df: q - k, p: chiSquareUpper(stat, q - k) } : null,
      paths: from.map((id, i) => ({ from: id, value: b[i], se: Math.sqrt((s2 * inv[i * (k + 1)]) / n), standard: (b[i] * scale(index(id), sds)) / sds[index(to)] })),
    }]
  })
}
