import { solve } from '../core/linalg.ts'

/** Dominância geral (LMG): a parte do R² de cada variável, na média de todas as ordens de entrada. `blocks` junta as colunas de cada variável. */
export function dominance(X: ArrayLike<number>[], y: ArrayLike<number>, blocks: number[][]): number[] | null {
  const k = blocks.length
  const n = y.length
  const columns = [...X, y].map((c) => { let m = 0; for (let i = 0; i < n; i++) m += c[i] / n; return Float64Array.from({ length: n }, (_, i) => c[i] - m) })
  const q = X.length
  const S = columns.map((a) => columns.map((b) => { let s = 0; for (let i = 0; i < n; i++) s += a[i] * b[i]; return s }))
  const r2 = new Float64Array(2 ** k)
  for (let set = 1; set < r2.length; set++) {
    const own = blocks.flatMap((b, i) => (set & (1 << i) ? b : []))
    const m = own.length
    const rhs = Float64Array.from(own, (i) => S[i][q])
    const b = solve(Float64Array.from({ length: m * m }, (_, i) => S[own[Math.floor(i / m)]][own[i % m]]), rhs, m)
    if (!b) return null
    r2[set] = b.reduce((s, v, i) => s + v * rhs[i], 0) / S[q][q]
  }
  const bits = (v: number) => { let c = 0; for (; v; v &= v - 1) c++; return c }
  // Peso de cada tamanho de conjunto: 1 / (k · combinações).
  const weight = Array.from({ length: k }, (_, s) => { let c = 1; for (let i = 0; i < s; i++) c = (c * (k - 1 - i)) / (i + 1); return 1 / (k * c) })
  return blocks.map((_, i) => { let s = 0; for (let set = 0; set < r2.length; set++) if (!(set & (1 << i))) s += weight[bits(set)] * (r2[set | (1 << i)] - r2[set]); return s })
}
