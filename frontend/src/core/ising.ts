/** Um caminho de regressões logísticas com penalidade lasso, como no `glmnet`. */
function logisticPath(X: Float64Array[], y: Float64Array, w: Float64Array, visit: (k: number, a: number, b: Float64Array, logLik: number) => void): void {
  const [p, n] = [X.length, y.length]
  const total = w.reduce((a, b) => a + b, 0)
  const share = Float64Array.from(w, (v) => v / total)
  const mean = X.map((x) => { let s = 0; for (let i = 0; i < n; i++) s += share[i] * x[i]; return s })
  const sd = X.map((x, j) => { let s = 0; for (let i = 0; i < n; i++) s += share[i] * (x[i] - mean[j]) ** 2; return Math.sqrt(s) })
  const Z = X.map((x, j) => Float64Array.from(x, (v) => (sd[j] ? (v - mean[j]) / sd[j] : 0)))
  let rate = 0
  for (let i = 0; i < n; i++) rate += share[i] * y[i]
  let top = 0
  for (const z of Z) { let s = 0; for (let i = 0; i < n; i++) s += share[i] * z[i] * (y[i] - rate); top = Math.max(top, Math.abs(s)) }
  const b = new Float64Array(p)
  let a = Math.log(rate / (1 - rate))
  const eta = new Float64Array(n).fill(a)
  const like = () => { let s = 0; for (let i = 0; i < n; i++) s += share[i] * (y[i] * eta[i] - Math.log1p(Math.exp(eta[i]))); return s }
  const none = like()
  let before = 0
  const small = total < p ? 0.01 : 1e-4
  const [r, v] = [new Float64Array(n), new Float64Array(n)]
  for (let k = 0; k < 100; k++) {
    const lambda = top * Math.exp((Math.log(small) * k) / 99)
    for (let outer = 0; outer < 100; outer++) {
      for (let i = 0; i < n; i++) { const m = 1 / (1 + Math.exp(-eta[i])); v[i] = share[i] * Math.max(1e-9, m * (1 - m)); r[i] = share[i] * (y[i] - m) }
      const curve = Z.map((z) => { let s = 0; for (let i = 0; i < n; i++) s += v[i] * z[i] * z[i]; return s })
      const all = v.reduce((x, u) => x + u, 0)
      let outerMove = 0
      for (let inner = 0; inner < 1000; inner++) {
        let most = 0
        const shift = r.reduce((x, u) => x + u, 0) / all
        if (shift) { a += shift; for (let i = 0; i < n; i++) { r[i] -= v[i] * shift; eta[i] += shift } most = Math.abs(shift) }
        for (let j = 0; j < p; j++) {
          if (!curve[j]) continue
          const z = Z[j]
          let g = curve[j] * b[j]
          for (let i = 0; i < n; i++) g += z[i] * r[i]
          const next = g > lambda ? (g - lambda) / curve[j] : g < -lambda ? (g + lambda) / curve[j] : 0
          const step = next - b[j]
          if (!step) continue
          b[j] = next
          for (let i = 0; i < n; i++) { r[i] -= v[i] * z[i] * step; eta[i] += z[i] * step }
          most = Math.max(most, Math.abs(step))
        }
        outerMove = Math.max(outerMove, most)
        if (most < 1e-9) break
      }
      if (outerMove < 1e-8) break
    }
    const now = like()
    const gain = 1 - now / none
    const raw = Float64Array.from(b, (x, j) => (sd[j] ? x / sd[j] : 0))
    visit(k, a - raw.reduce((s, x, j) => s + x * mean[j], 0), raw, now * total)
    // As mesmas paradas do glmnet: ajuste quase perfeito ou ganho desprezível.
    if (gain > 0.999 || (k >= 4 && gain - before < 1e-5)) break
    before = gain
  }
}

export interface Ising { net: Float64Array; thresholds: number[] }
/** Rede de Ising para respostas 0 e 1: uma regressão por nó, EBIC e regra E, como em `IsingFit`. */
export function isingFit(columns: ArrayLike<number>[], gamma: number): Ising | null {
  const [p, n] = [columns.length, columns[0].length]
  // Casos iguais contam uma vez só, com peso.
  const seen = new Map<string, number>()
  const rows: number[] = []
  const w: number[] = []
  for (let i = 0; i < n; i++) {
    const key = columns.map((c) => c[i]).join('')
    const at = seen.get(key)
    if (at === undefined) { seen.set(key, rows.length); rows.push(i); w.push(1) } else w[at]++
  }
  const weights = Float64Array.from(w)
  const X = columns.map((c) => Float64Array.from(rows, (i) => c[i]))
  const beta = new Float64Array(p * p)
  const thresholds: number[] = []
  for (let j = 0; j < p; j++) {
    const ones = X[j].reduce((s, v, i) => s + v * w[i], 0)
    if (ones < 2 || ones > n - 2) return null
    let best: { ebic: number; a: number; b: Float64Array } = { ebic: Infinity, a: 0, b: new Float64Array(p - 1) }
    logisticPath(X.filter((_, k) => k !== j), X[j], weights, (_k, a, b, logLik) => {
      const edges = b.reduce((s, v) => s + (v ? 1 : 0), 0)
      const ebic = -2 * logLik + edges * Math.log(n) + 2 * gamma * edges * Math.log(p - 1)
      if (ebic < best.ebic) best = { ebic, a, b }
    })
    thresholds.push(best.a)
    best.b.forEach((v, k) => { beta[j * p + (k < j ? k : k + 1)] = v })
  }
  const net = new Float64Array(p * p)
  for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) if (i !== j && beta[i * p + j] && beta[j * p + i]) net[i * p + j] = (beta[i * p + j] + beta[j * p + i]) / 2
  return { net, thresholds }
}
