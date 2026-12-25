import type { EngineData } from '../contract/engine.ts'
import { expectedInformation, implied, maximize, type GroupData, type Structure } from './covariance.ts'
import { drawSem, moments, scaleOf, type SemSpec } from './sem.ts'

/**
 * Máximo da verossimilhança por caso menos λ Σ w|x|, por passos de Newton com o problema
 * quadrático resolvido uma coordenada por vez. `weight` zero deixa o parâmetro sem penalidade.
 */
export function penalized(s: Structure, data: GroupData[], start: ArrayLike<number>, weight: ArrayLike<number>, lambda: number, tolerance = 1e-14): Float64Array | null {
  let x = Float64Array.from(start)
  const q = s.free
  const cost = (v: Float64Array) => v.reduce((a, b, i) => a + lambda * weight[i] * Math.abs(b), 0)
  let now = expectedInformation(s, x, data)
  if (!now) return null
  for (let it = 0; it < 500; it++) {
    const d = new Float64Array(q)
    const Hd = new Float64Array(q)
    for (let sweep = 0; sweep < 2000; sweep++) {
      let moved = 0
      for (let i = 0; i < q; i++) {
        const h = now.info[i * q + i] * (1 + 1e-9)
        if (!(h > 0)) continue
        const z = x[i] + d[i] + (now.gradient[i] - Hd[i]) / h
        const cut = (lambda * weight[i]) / h
        const to = Math.sign(z) * Math.max(0, Math.abs(z) - cut) - x[i]
        const step = to - d[i]
        if (!step) continue
        d[i] = to
        for (let j = 0; j < q; j++) Hd[j] += now.info[j * q + i] * step
        moved = Math.max(moved, step * step * h)
      }
      if (moved < 1e-20) break
    }
    const slope = d.reduce((a, v, i) => a + v * now.gradient[i], 0) + cost(x) - cost(x.map((v, i) => v + d[i]))
    if (slope < tolerance) return x
    let size = 1
    for (; size > 1e-8; size /= 2) {
      const to = x.map((v, i) => (d[i] === -v && size === 1 ? 0 : v + size * d[i]))
      const next = expectedInformation(s, to, data)
      if (next && next.f - cost(to) >= now.f - cost(x) + 1e-4 * size * slope) { x = to; now = next; break }
    }
    if (size <= 1e-8) return slope < 1e-9 ? x : null
  }
  return null
}

export interface Sparse {
  /** Um por seta do desenho: valor padronizado na conta completa e na escolhida; zero é seta retirada. */
  paths: { from: string; to: string; full: number; kept: number; }[]
  bic: { full: number; best: number }
  tried: number
}

/** Setas que se sustentam sob penalidade adaptativa; entre os desenhos da sequência, fica o de menor BIC. */
export function sparse(spec: SemSpec, data: EngineData): Sparse | null {
  const rows = data[0].map((_, r) => r).filter((r) => data.every((c) => c[r] !== null))
  const { group } = moments(data.map((c) => Float64Array.from(c, (v) => v ?? 0)), rows)
  const d = drawSem(spec, group.S)
  const s = d.structure
  const full = maximize(s, [group], d.start)
  if (!full?.converged) return null
  const cells = spec.paths.map(([a, b]) => s.cells.find((c) => c.kind === 'beta' && c.par >= 0 && c.r === d.factors.indexOf(b) && c.c === d.factors.indexOf(a))!)
  const weight = new Float64Array(s.free)
  for (const c of cells) weight[c.par] = 1 / Math.max(1e-8, Math.abs(full.x[c.par]))
  /** Refaz a conta sem as setas retiradas, para que as que ficam não saiam encolhidas. */
  const refit = (gone: Set<number>) => {
    const free = Array.from({ length: s.free }, (_, i) => i).filter((i) => !gone.has(i))
    const to = new Map(free.map((i, k) => [i, k]))
    const own: Structure = { ...s, free: free.length, cells: s.cells.map((c) => (c.par < 0 ? c : gone.has(c.par) ? { ...c, par: -1, value: 0 } : { ...c, par: to.get(c.par)! })) }
    const f = maximize(own, [group], free.map((i) => full.x[i]))
    if (!f?.converged) return null
    const x = new Float64Array(s.free)
    free.forEach((i, k) => { x[i] = f.x[k] })
    return { x, bic: -2 * group.n * f.f + group.n * s.p * Math.log(2 * Math.PI) + free.length * Math.log(group.n) }
  }
  const seen = new Map<string, { x: Float64Array; bic: number; gone: Set<number> }>()
  let x: Float64Array = full.x
  for (let lambda = 1e-4; lambda < 100; lambda *= 1.4) {
    const next = penalized(s, [group], x, weight, lambda, 1e-10)
    if (!next) break
    x = next
    const gone = new Set(cells.map((c) => c.par).filter((p) => x[p] === 0))
    const key = [...gone].sort((a, b) => a - b).join()
    if (!seen.has(key)) { const r = refit(gone); if (r) seen.set(key, { ...r, gone }) }
    if (gone.size === cells.length) break
  }
  const all = [...seen.values()]
  const none = refit(new Set())
  if (!none || !all.length) return null
  const best = all.reduce((a, b) => (b.bic < a.bic ? b : a), { ...none, gone: new Set<number>() })
  const scale = scaleOf(spec, d.factors)
  const standard = (v: Float64Array) => {
    const { Omega } = implied(s, v, 0, group)
    const sd = d.factors.map((_, i) => Math.sqrt(Omega[i * (s.k + 1)]))
    return cells.map((c) => (v[c.par] * scale(c.c, sd)) / sd[c.r])
  }
  const [a, b] = [standard(none.x), standard(best.x)]
  return { paths: spec.paths.map(([from, to], i) => ({ from, to, full: a[i], kept: b[i] })), bic: { full: none.bic, best: best.bic }, tried: all.length }
}
