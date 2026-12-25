const SERIES = (() => {
  // Somas de ln(2)^k / k!.
  const q: number[] = []
  let term = 1
  for (let k = 1; k <= 16; k++) q.push((q.at(-1) ?? 0) + (term *= Math.LN2 / k))
  return q
})()

/**
 * Gerador de números aleatórios do R: Mersenne-Twister com sorteio por rejeição
 * (padrão desde o R 3.6). A mesma semente produz as mesmas subamostras que o R.
 */
export class RRandom {
  private readonly mt = new Uint32Array(624)
  private i = 624

  constructor(seed: number) {
    this.seed(seed)
  }

  seed(value: number): void {
    let s = value >>> 0
    for (let j = 0; j < 51; j++) s = (Math.imul(69069, s) + 1) >>> 0
    for (let j = 0; j < 624; j++) {
      s = (Math.imul(69069, s) + 1) >>> 0
      this.mt[j] = s
    }
    this.i = 624
  }

  uniform(): number {
    const m = this.mt
    if (this.i >= 624) {
      for (let k = 0; k < 624; k++) {
        const y = (m[k] & 0x80000000) | (m[(k + 1) % 624] & 0x7fffffff)
        m[k] = m[(k + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0)
      }
      this.i = 0
    }
    let y = m[this.i++]
    y ^= y >>> 11
    y ^= (y << 7) & 0x9d2c5680
    y ^= (y << 15) & 0xefc60000
    y ^= y >>> 18
    return (y >>> 0) * 2.3283064365386963e-10
  }

  /** Inteiro em [0, n), como `R_unif_index`; consome um sorteio mesmo com n = 1. */
  index(n: number): number {
    const bits = Math.ceil(Math.log2(n))
    const mask = 2 ** bits
    for (;;) {
      let v = 0
      for (let k = 0; k <= bits; k += 16) v = 65536 * v + Math.floor(this.uniform() * 65536)
      v %= mask
      if (v < n) return v
    }
  }

  /** `rexp(1)`, pelo algoritmo SA de Ahrens e Dieter (1972), como no R. */
  exponential(): number {
    let a = 0
    let u = this.uniform()
    while (u <= 0 || u >= 1) u = this.uniform()
    for (;;) {
      u += u
      if (u > 1) break
      a += SERIES[0]
    }
    u -= 1
    if (u <= SERIES[0]) return a + u
    let i = 0
    let least = this.uniform()
    do {
      least = Math.min(least, this.uniform())
      i++
    } while (u > SERIES[i])
    return a + least * SERIES[0]
  }

  /** `sample.int(n, size, replace = TRUE)`, com base zero; sem `size`, preenche `n` posições. */
  withReplacement(n: number, out: Int32Array, size = n): Int32Array {
    for (let i = 0; i < size; i++) out[i] = this.index(n)
    return out
  }

  /** `sample.int(n)`, com base zero. */
  permutation(n: number): Int32Array {
    const x = Int32Array.from({ length: n }, (_, i) => i)
    const y = new Int32Array(n)
    let left = n
    for (let i = 0; i < n; i++) {
      const j = this.index(left)
      y[i] = x[j]
      x[j] = x[--left]
    }
    return y
  }
}

/** Grupo (base zero) de cada posição, igual a `cut(seq_len(n), breaks = k)` do R. */
export function cutFolds(n: number, k: number): Int32Array {
  const by = (n - 1) / k
  const out = new Int32Array(n)
  for (let i = 0; i < n; i++) {
    let g = 0
    while (g < k - 1 && i + 1 > 1 + (g + 1) * by) g++
    out[i] = g
  }
  return out
}
