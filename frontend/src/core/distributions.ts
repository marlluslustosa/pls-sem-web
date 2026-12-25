export function logGamma(x: number): number {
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

/** P(F > f) para a F com `a` e `b` graus de liberdade. */
export function fUpperTail(f: number, a: number, b: number): number {
  return f <= 0 ? 1 : betaInc(b / (b + a * f), b / 2, a / 2)
}

/** Função de distribuição da normal padrão, pela gama incompleta. */
export function normalCdf(z: number): number {
  const x = (z * z) / 2
  if (x === 0) return 0.5
  if (x > 700) return z > 0 ? 1 : 0
  let tail: number
  if (x < 3) {
    let term = 1 / 0.5
    let sum = term
    for (let k = 1; k < 200 && term > sum * 1e-17; k++) sum += term *= x / (0.5 + k)
    tail = (1 - (sum * Math.exp(-x) * Math.sqrt(x)) / Math.sqrt(Math.PI)) / 2
  } else {
    // Fração continuada de Lentz para a cauda.
    let b = x + 0.5
    let c = 1e300
    let d = 1 / b
    let h = d
    for (let i = 1; i < 300; i++) {
      const a = -i * (i - 0.5)
      b += 2
      d = 1 / (a * d + b)
      c = b + a / c
      h *= c * d
      if (Math.abs(c * d - 1) < 1e-16) break
    }
    tail = (Math.exp(-x) * Math.sqrt(x) * h) / Math.sqrt(Math.PI) / 2
  }
  return z > 0 ? 1 - tail : tail
}

/** Quantil da normal padrão: aproximação de Acklam refinada por Newton. */
export function normalQuantile(p: number): number {
  if (!(p > 0)) return -Infinity
  if (!(p < 1)) return Infinity
  if (p > 0.5) return -normalQuantile(1 - p)
  const q = Math.sqrt(-2 * Math.log(p))
  let z = -(q - (2.515517 + 0.802853 * q + 0.010328 * q * q) / (1 + 1.432788 * q + 0.189269 * q * q + 0.001308 * q ** 3))
  for (let i = 0; i < 8; i++) {
    const e = (normalCdf(z) - p) * Math.sqrt(2 * Math.PI) * Math.exp((z * z) / 2)
    const step = e / (1 + (z * e) / 2)
    z -= step
    if (Math.abs(step) < 1e-14 * (1 + Math.abs(z))) break
  }
  return z
}

/** P(X > x) de uma qui-quadrado com `df` graus de liberdade. */
export function chiSquareUpper(x: number, df: number): number {
  if (!(x > 0)) return 1
  const [a, z] = [df / 2, x / 2]
  const front = Math.exp(a * Math.log(z) - z - logGamma(a))
  if (z < a + 1) {
    let term = 1 / a
    let sum = term
    for (let n = 1; n < 2000 && term > sum * 1e-16; n++) sum += term *= z / (a + n)
    return Math.max(0, 1 - sum * front)
  }
  // Fração contínua de Lentz.
  let b = z + 1 - a
  let c = 1e300
  let d = 1 / b
  let h = d
  for (let n = 1; n < 2000; n++) {
    const an = -n * (n - a)
    b += 2
    d = 1 / (an * d + b || 1e-300)
    c = b + an / c || 1e-300
    h *= d * c
    if (Math.abs(d * c - 1) < 1e-15) break
  }
  return Math.min(1, front * h)
}
/** P(X > x) de uma qui-quadrado não central: mistura de Poisson em torno do termo mais provável. */
export function chiSquareUpperNoncentral(x: number, df: number, ncp: number): number {
  if (ncp <= 0) return chiSquareUpper(x, df)
  const h = ncp / 2
  const weight = (j: number) => Math.exp(j * Math.log(h) - h - logGamma(j + 1))
  const mid = Math.floor(h)
  let sum = 0
  for (let j = mid; j >= 0; j--) { const w = weight(j); sum += w * chiSquareUpper(x, df + 2 * j); if (w < 1e-14) break }
  for (let j = mid + 1; ; j++) { const w = weight(j); sum += w * chiSquareUpper(x, df + 2 * j); if (w < 1e-14) break }
  return Math.min(1, sum)
}

/** Quantil bilateral da t de Student: o `t` com P(|T| > t) = alpha. */
export function studentCritical(alpha: number, df: number): number {
  let [low, high] = [0, 2]
  while (studentTwoTailed(high, df) > alpha) high *= 2
  for (let i = 0; i < 200 && high - low > 1e-13 * high; i++) {
    const mid = (low + high) / 2
    if (studentTwoTailed(mid, df) > alpha) low = mid
    else high = mid
  }
  return (low + high) / 2
}
/** Primeira e segunda derivadas do logaritmo da função gama. */
export function digamma(x: number): number {
  let [s, y] = [0, x]
  for (; y < 10; y++) s -= 1 / y
  const q = 1 / (y * y)
  return s + Math.log(y) - 0.5 / y - q * (1 / 12 - q * (1 / 120 - q * (1 / 252 - q * (1 / 240 - q / 132))))
}
export function trigamma(x: number): number {
  let [s, y] = [0, x]
  for (; y < 10; y++) s += 1 / (y * y)
  const q = 1 / (y * y)
  return s + 1 / y + q / 2 + (q / y) * (1 / 6 - q * (1 / 30 - q * (1 / 42 - q * (1 / 30 - (q * 5) / 66))))
}

/** Poder de um teste F: P(F > `critical`) quando o efeito tem não centralidade `lambda`. */
export function fPower(critical: number, a: number, b: number, lambda: number): number {
  const half = lambda / 2
  const from = Math.max(0, Math.floor(half - 12 * Math.sqrt(half + 1)))
  let sum = 0
  for (let j = from; j <= half + 12 * Math.sqrt(half + 1) + 20; j++) sum += Math.exp(-half + (half ? j * Math.log(half) : j ? -Infinity : 0) - logGamma(j + 1)) * betaInc(b / (b + a * critical), b / 2, a / 2 + j)
  return Math.min(1, sum)
}
