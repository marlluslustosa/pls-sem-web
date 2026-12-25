interface Point { value: number; g: Float64Array }
/** Mínimo de uma função suave por BFGS, com recuo; o gradiente vem junto com o valor. */
export function minimize(start: ArrayLike<number>, f: (x: Float64Array) => Point | null, limit = 500, tolerance = 1e-7): { x: Float64Array; value: number; g: Float64Array; converged: boolean } | null {
  const q = start.length
  let x = Float64Array.from(start)
  const first = f(x)
  if (!first) return null
  let now: Point = first
  const H = new Float64Array(q * q)
  const reset = () => { H.fill(0); for (let i = 0; i < q; i++) H[i * (q + 1)] = 1 }
  reset()
  let fresh = true
  for (let it = 0; it < limit; it++) {
    const g = now.g
    if (g.every((v) => Math.abs(v) < tolerance)) return { x, ...now, converged: true }
    const step = Float64Array.from({ length: q }, (_, i) => { let s = 0; for (let j = 0; j < q; j++) s -= H[i * q + j] * g[j]; return s })
    let slope = step.reduce((s, v, i) => s + v * g[i], 0)
    if (!(slope < 0)) { if (fresh) return { x, ...now, converged: false }; reset(); fresh = true; continue }
    let size = fresh ? Math.min(1, 1 / Math.sqrt(g.reduce((s, v) => s + v * v, 0))) : 1
    let next: Point | null = null
    let to = x
    for (; size > 1e-12; size /= 2) {
      to = x.map((v, i) => v + size * step[i])
      next = f(to)
      if (next && next.value <= now.value + 1e-4 * size * slope) break
      next = null
    }
    if (!next) {
      if (!fresh) { reset(); fresh = true; continue }
      return { x, ...now, converged: g.every((v) => Math.abs(v) < tolerance * 1e3) }
    }
    const s = to.map((v, i) => v - x[i])
    const y = next.g.map((v, i) => v - g[i])
    const sy = s.reduce((a, v, i) => a + v * y[i], 0)
    if (sy > 1e-14) {
      const Hy = Float64Array.from({ length: q }, (_, i) => { let a = 0; for (let j = 0; j < q; j++) a += H[i * q + j] * y[j]; return a })
      if (fresh) { const scale = sy / y.reduce((a, v) => a + v * v, 0); for (let i = 0; i < q * q; i++) H[i] *= scale; for (let i = 0; i < q; i++) Hy[i] *= scale }
      const yHy = y.reduce((a, v, i) => a + v * Hy[i], 0)
      const k = (1 + yHy / sy) / sy
      for (let i = 0; i < q; i++) for (let j = 0; j < q; j++) H[i * q + j] += k * s[i] * s[j] - (Hy[i] * s[j] + s[i] * Hy[j]) / sy
      fresh = false
    }
    slope = now.value - next.value
    x = to
    now = next
    if (slope <= 1e-14 * Math.abs(now.value) && now.g.every((v) => Math.abs(v) < tolerance * 1e2)) return { x, ...now, converged: true }
  }
  return { x, ...now, converged: false }
}
