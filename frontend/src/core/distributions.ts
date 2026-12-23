function logGamma(x: number): number {
  const g = [
    676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ]
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x)
  const y = x - 1
  let a = 0.99999999999980993
  const t = y + 7.5
  g.forEach((v, i) => (a += v / (y + i + 1)))
  return 0.5 * Math.log(2 * Math.PI) + (y + 0.5) * Math.log(t) - t + Math.log(a)
}

/** Beta incompleta regularizada, por fração continuada (Lentz). */
function betaInc(x: number, a: number, b: number): number {
  if (x <= 0) return 0
  if (x >= 1) return 1
  if (x > (a + 1) / (a + b + 2)) return 1 - betaInc(1 - x, b, a)
  const front = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x)) / a
  const tiny = 1e-300
  let f = 1
  let c = 1
  let d = 0
  for (let i = 0; i <= 500; i++) {
    const m = i >> 1
    const num =
      i === 0
        ? 1
        : i % 2 === 0
          ? (m * (b - m) * x) / ((a + 2 * m - 1) * (a + 2 * m))
          : -((a + m) * (a + b + m) * x) / ((a + 2 * m) * (a + 2 * m + 1))
    d = 1 + num * d
    d = 1 / (Math.abs(d) < tiny ? tiny : d)
    c = 1 + num / c
    if (Math.abs(c) < tiny) c = tiny
    const step = c * d
    f *= step
    if (Math.abs(1 - step) < 1e-14) break
  }
  return front * (f - 1)
}

/** P(|T| > t) para a t de Student com `df` graus de liberdade. */
export function studentTwoTailed(t: number, df: number): number {
  return betaInc(df / (df + t * t), df / 2, 0.5)
}
