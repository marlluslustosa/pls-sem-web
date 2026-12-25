import type { Setup } from './pos.ts'
import { Segment } from './pos.ts'
import { scoreOf } from '../core/solver.ts'

/** Acima disto, a tabela de distâncias do agrupamento não cabe na memória do navegador. */
export const REBUS_LIMIT = 4000

/** Agrupamento hierárquico de Ward sobre distâncias euclidianas, pela cadeia de vizinhos mais próximos. */
export function ward(points: Float64Array[], k: number): Int32Array {
  const n = points.length
  const D = new Float64Array(n * n)
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) {
    let s = 0
    for (let q = 0; q < points[i].length; q++) s += (points[i][q] - points[j][q]) ** 2
    D[i * n + j] = D[j * n + i] = Math.sqrt(s)
  }
  const size = new Float64Array(n).fill(1)
  const alive = new Uint8Array(n).fill(1)
  const merges: { a: number; b: number; h: number }[] = []
  const chain: number[] = []
  while (merges.length < n - 1) {
    if (!chain.length) chain.push(alive.indexOf(1))
    const a = chain.at(-1)!
    const before = chain.at(-2) ?? -1
    let b = before
    let h = before >= 0 ? D[a * n + before] : Infinity
    for (let j = 0; j < n; j++) if (alive[j] && j !== a && D[a * n + j] < h) { h = D[a * n + j]; b = j }
    if (b !== before) { chain.push(b); continue }
    chain.length -= 2
    merges.push({ a, b, h })
    for (let j = 0; j < n; j++) if (alive[j] && j !== a && j !== b) {
      const d = ((size[a] + size[j]) * D[a * n + j] + (size[b] + size[j]) * D[b * n + j] - size[j] * h) / (size[a] + size[b] + size[j])
      D[b * n + j] = D[j * n + b] = d
    }
    size[b] += size[a]
    alive[a] = 0
  }
  const parent = Int32Array.from({ length: n }, (_, i) => i)
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])))
  merges.sort((x, y) => x.h - y.h).slice(0, n - k).forEach(({ a, b }) => (parent[root(a)] = root(b)))
  const ids = new Map<number, number>()
  return Int32Array.from({ length: n }, (_, i) => { const r = root(i); if (!ids.has(r)) ids.set(r, ids.size); return ids.get(r)! })
}

/** REBUS-PLS (Esposito Vinzi et al., 2008): cada caso vai para o modelo local de que está mais perto. */
export function rebus(s: Setup, k: number): { value: number; member: Int32Array } | null {
  const { n, p, Z, m, targets } = s
  const { items, antecedents, c } = m.full
  const own = m.full.own
  const residuals = (f: Segment['solver'], x: Float64Array, inner: number[], outer: Float64Array) => {
    const P = f.paths()!
    const y = items.map((I) => scoreOf(x, 0, I, f.weights))
    for (let j = 0; j < p; j++) outer[j] = x[j] - y[own[j]] * f.loading(j)
    targets.forEach((t, q) => (inner[q] = Array.from(antecedents[t]).reduce((v, a) => v - P[a * c + t] * y[a], y[t])))
  }
  const start = Array.from({ length: n }, (_, i) => {
    const inner: number[] = []
    const outer = new Float64Array(p)
    residuals(s.est.full, Z.subarray(i * p, (i + 1) * p) as Float64Array, inner, outer)
    return Float64Array.from([...outer, ...inner])
  })
  let member = ward(start, k)
  for (let step = 0; step < 100; step++) {
    const C = new Float64Array(n * k)
    for (let g = 0; g < k; g++) {
      const seg = new Segment(s)
      const mean = new Float64Array(p)
      const sd = new Float64Array(p)
      for (let i = 0; i < n; i++) if (member[i] === g) { seg.move(i, 1); for (let j = 0; j < p; j++) mean[j] += Z[i * p + j] }
      if (seg.n < 6 || !seg.fit()) return null
      for (let j = 0; j < p; j++) mean[j] /= seg.n
      for (let i = 0; i < n; i++) if (member[i] === g) for (let j = 0; j < p; j++) sd[j] += (Z[i * p + j] - mean[j]) ** 2 / seg.n
      const f = seg.solver
      const P = seg.paths!
      const comm = Float64Array.from({ length: p }, (_, j) => f.loading(j) ** 2)
      const r2 = targets.map((t) => f.r2(t, P))
      const sums = [new Float64Array(n), new Float64Array(n)]
      const x = new Float64Array(p)
      const outer = new Float64Array(p)
      const inner: number[] = []
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < p; j++) x[j] = (Z[i * p + j] - mean[j]) / Math.sqrt(sd[j])
        residuals(f, x, inner, outer)
        for (let j = 0; j < p; j++) sums[0][i] += outer[j] ** 2 / comm[j]
        inner.forEach((e, q) => (sums[1][i] += e ** 2 / r2[q]))
      }
      const [a, b] = sums.map((v) => v.reduce((t, e) => t + e, 0) / (n - 2))
      for (let i = 0; i < n; i++) C[i * k + g] = Math.sqrt((sums[0][i] / a) * (sums[1][i] / b))
    }
    const next = Int32Array.from({ length: n }, (_, i) => { let best = 0; for (let g = 1; g < k; g++) if (C[i * k + g] < C[i * k + best]) best = g; return best })
    const moved = next.reduce((t, g, i) => t + (g === member[i] ? 0 : 1), 0)
    member = next
    if (moved / n < 0.005) break
  }
  let value = 0
  for (let g = 0; g < k; g++) {
    const seg = new Segment(s)
    member.forEach((x, i) => { if (x === g) seg.move(i, 1) })
    if (seg.n < 6 || !seg.fit()) return null
    value += seg.value
  }
  return { value, member }
}
