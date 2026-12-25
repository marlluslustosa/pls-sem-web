import { normalCdf, normalQuantile } from './distributions.ts'

const poly = (c: number[], x: number) => c.reduceRight((s, v) => s * x + v, 0)

/** Teste de Shapiro-Wilk pelo algoritmo AS R94 de Royston (1995), o mesmo do R. De 3 a 5.000 casos. */
export function shapiroWilk(values: ArrayLike<number>): { w: number; p: number } | null {
  const x = Float64Array.from(values).sort()
  const n = x.length
  if (n < 3 || n > 5000 || !(x[n - 1] - x[0] > 1e-19 * Math.abs(x[0]))) return null
  const half = n >> 1
  const a = new Float64Array(half)
  if (n === 3) a[0] = Math.SQRT1_2
  else {
    const m = Array.from({ length: half }, (_, i) => normalQuantile((i + 1 - 0.375) / (n + 0.25)))
    const total = 2 * m.reduce((s, v) => s + v * v, 0)
    const size = Math.sqrt(total)
    const rn = 1 / Math.sqrt(n)
    const a1 = poly([0, 0.221157, -0.147981, -2.07119, 4.434685, -2.706056], rn) - m[0] / size
    let from = 1
    let scale: number
    if (n > 5) {
      const a2 = poly([0, 0.042981, -0.293762, -1.752461, 5.682633, -3.582633], rn) - m[1] / size
      from = 2
      scale = Math.sqrt((total - 2 * m[0] ** 2 - 2 * m[1] ** 2) / (1 - 2 * a1 ** 2 - 2 * a2 ** 2))
      a[1] = a2
    } else scale = Math.sqrt((total - 2 * m[0] ** 2) / (1 - 2 * a1 ** 2))
    a[0] = a1
    for (let i = from; i < half; i++) a[i] = -m[i] / scale
  }
  const mean = x.reduce((s, v) => s + v, 0) / n
  const ss = x.reduce((s, v) => s + (v - mean) ** 2, 0)
  let top = 0
  for (let i = 0; i < half; i++) top += a[i] * (x[n - 1 - i] - x[i])
  const w = Math.min(1, top ** 2 / ss)
  if (n === 3) return { w, p: Math.max(0, (6 / Math.PI) * (Math.asin(Math.sqrt(w)) - Math.asin(Math.sqrt(0.75)))) }
  let y = Math.log(1 - w)
  const log = Math.log(n)
  let mu: number
  let sd: number
  if (n <= 11) {
    const g = poly([-2.273, 0.459], n)
    if (y >= g) return { w, p: 1e-99 }
    y = -Math.log(g - y)
    mu = poly([0.544, -0.39978, 0.025054, -6.714e-4], n)
    sd = Math.exp(poly([1.3822, -0.77857, 0.062767, -0.0020322], n))
  } else {
    mu = poly([-1.5861, -0.31082, -0.083751, 0.0038915], log)
    sd = Math.exp(poly([-0.4803, -0.082676, 0.0030302], log))
  }
  return { w, p: normalCdf(-(y - mu) / sd) }
}
