import type { EngineSpec } from '../contract/engine.ts'
import type { Prepared } from './model.ts'
import { Estimator, scoreOf, standardize } from './solver.ts'

/**
 * Q² de Stone-Geisser por blindfolding, com redundância validada: omite um a cada
 * `distance` valores do bloco, coluna por coluna, reestima e prevê o que saiu.
 * Só vale para constructos endógenos reflexivos.
 */
export function blindfold(spec: EngineSpec, m: Prepared): { distance: number; q2: (number | null)[] } {
  const { n, p, measured } = m
  // Uma distância que divide n tiraria sempre as mesmas linhas inteiras.
  const distance = [7, 8, 9, 10, 11, 5].find((d) => n % d)!
  const { items, antecedents, modeB } = m.full
  const own = standardize(m.X, p, Int32Array.from({ length: n }, (_, i) => i), 0, m.w)
  const est = new Estimator({ ...m, correlations: undefined, full: { ...m.full, consistent: false }, first: { ...m.first, consistent: false } })
  const rows = Int32Array.from({ length: n }, (_, i) => i)
  const dims = new Set(m.lower?.scores.map((s) => s.column))
  const q2 = m.ids.map((_, k) => {
    if (!own || k >= measured || !antecedents[k].length || modeB[k] || spec.constructs[k].items.some((_, q) => dims.has(items[k][q]))) return null
    const I = items[k]
    let [sse, sso] = [0, 0]
    for (let g = 0; g < distance; g++) {
      const X = Float64Array.from(m.X)
      const out: [number, number][] = []
      I.forEach((i, q) => { for (let r = 0; r < n; r++) if ((q * n + r) % distance === g && X[r * p + i] === X[r * p + i]) { out.push([r, i]); X[r * p + i] = NaN } })
      const paths = est.run(rows, X) ? est.full.paths() : null
      if (!paths) return null
      for (const [r, i] of out) {
        let s = 0
        for (const a of antecedents[k]) s += paths[a * m.full.c + k] * scoreOf(est.data.Z, r * est.data.width, items[a], est.full.weights)
        const z = own.Z[r * p + i]
        const c = m.w?.[r] ?? 1
        sse += c * (z - s * est.full.loading(i)) ** 2
        sso += c * z * z
      }
    }
    return sso > 0 ? 1 - sse / sso : null
  })
  return { distance, q2 }
}
