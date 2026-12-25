import { normalQuantile } from './distributions.ts'

/** Pontos e pesos de Gauss-Legendre em [−1, 1], só a metade positiva. */
function legendre(n: number): [number[], number[]] {
  const x: number[] = []
  const w: number[] = []
  for (let i = 0; i < n / 2; i++) {
    let z = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5))
    let d = 0
    for (let step = 0; step < 100; step++) {
      let [a, b] = [1, 0]
      for (let j = 0; j < n; j++) [a, b] = [((2 * j + 1) * z * a - j * b) / (j + 1), a]
      d = (n * (z * a - b)) / (z * z - 1)
      const next = z - a / d
      if (Math.abs(next - z) < 1e-15) break
      z = next
    }
    x.push(z)
    w.push(2 / ((1 - z * z) * d * d))
  }
  return [x, w]
}
const [GX, GW] = legendre(20)
const density = (a: number, b: number, r: number) => Math.exp(-(a * a - 2 * r * a * b + b * b) / (2 * (1 - r * r))) / (2 * Math.PI * Math.sqrt(1 - r * r))

/** Φ₂(a, b; r): integra a densidade em r, pela substituição do seno (Drezner e Wesolowsky, 1990). */
export function bivariateCdf(a: number, b: number, r: number, pa: number, pb: number): number {
  const h = Math.asin(r) / 2
  let s = 0
  for (let i = 0; i < GX.length; i++) for (const sign of [-1, 1]) {
    const q = Math.sin(h * (1 + sign * GX[i]))
    s += GW[i] * Math.exp(-(a * a - 2 * q * a * b + b * b) / (2 * (1 - q * q)))
  }
  return pa * pb + (s * h) / (2 * Math.PI)
}

interface Coded {
  /** Categoria de cada caso, a partir de 0. */
  code: Int32Array
  /** Limites entre as categorias e a proporção acumulada até cada um. */
  cut: number[]
  below: number[]
}
export function codeColumn(Z: Float64Array, width: number, n: number, j: number, w?: Float64Array): Coded {
  const values = [...new Set(Array.from({ length: n }, (_, i) => Z[i * width + j]))].sort((a, b) => a - b)
  const at = new Map(values.map((v, i) => [v, i]))
  const code = Int32Array.from({ length: n }, (_, i) => at.get(Z[i * width + j])!)
  const count = new Float64Array(values.length)
  code.forEach((c, i) => (count[c] += w ? w[i] : 1))
  const below: number[] = []
  let s = 0
  for (let c = 0; c < values.length - 1; c++) below.push((s += count[c]) / n)
  return { code, below, cut: below.map(normalQuantile) }
}

/** Correlação policórica em dois passos: limites pelas margens e ρ por máxima verossimilhança. */
export function polychoric(a: Coded, b: Coded, n: number, start: number, w?: Float64Array): number {
  const [r, s] = [a.cut.length + 1, b.cut.length + 1]
  const N = new Float64Array(r * s)
  for (let i = 0; i < n; i++) N[a.code[i] * s + b.code[i]] += w ? w[i] : 1
  const F = new Float64Array((r + 1) * (s + 1))
  const D = new Float64Array((r + 1) * (s + 1))
  for (let i = 1; i <= r; i++) F[i * (s + 1) + s] = i === r ? 1 : a.below[i - 1]
  for (let j = 1; j <= s; j++) F[r * (s + 1) + j] = j === s ? 1 : b.below[j - 1]
  /** Derivada da log-verossimilhança e a informação esperada. */
  const slope = (rho: number): [number, number] => {
    for (let i = 1; i < r; i++) for (let j = 1; j < s; j++) {
      F[i * (s + 1) + j] = bivariateCdf(a.cut[i - 1], b.cut[j - 1], rho, a.below[i - 1], b.below[j - 1])
      D[i * (s + 1) + j] = density(a.cut[i - 1], b.cut[j - 1], rho)
    }
    let [g, info] = [0, 0]
    for (let i = 0; i < r; i++) for (let j = 0; j < s; j++) {
      const k = i * (s + 1) + j
      const p = Math.max(F[k + s + 2] - F[k + s + 1] - F[k + 1] + F[k], 1e-14)
      const d = D[k + s + 2] - D[k + s + 1] - D[k + 1] + D[k]
      g += (N[i * s + j] * d) / p
      info += (n * d * d) / p
    }
    return [g, info]
  }
  let [lo, hi] = [-0.9999, 0.9999]
  let rho = Math.max(-0.95, Math.min(0.95, start))
  for (let step = 0; step < 60; step++) {
    const [g, info] = slope(rho)
    if (g > 0) lo = rho
    else hi = rho
    let next = rho + g / info
    // Fora do intervalo que contém o máximo, volta a dividir ao meio.
    if (!(next > lo && next < hi)) next = (lo + hi) / 2
    if (Math.abs(next - rho) < 1e-10) return next
    rho = next
  }
  return rho
}

/** Troca as correlações de Pearson pelas policóricas, no lugar. */
export function polychoricMatrix(Z: Float64Array, S: Float64Array, width: number, p: number, n: number, w?: Float64Array): void {
  const cols = Array.from({ length: p }, (_, j) => codeColumn(Z, width, n, j, w))
  for (let a = 0; a < p; a++) for (let b = a + 1; b < p; b++) S[a * width + b] = S[b * width + a] = polychoric(cols[a], cols[b], n, S[a * width + b], w)
}
