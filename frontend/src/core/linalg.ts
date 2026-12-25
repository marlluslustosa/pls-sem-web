/**
 * Resolve A·x = b por eliminação com pivotamento parcial. A é n×n por linhas.
 * Trabalha sobre cópias internas; devolve `null` se a matriz for singular.
 */
export function solve(A: Float64Array | number[], b: Float64Array | number[], n: number): Float64Array | null {
  const M = Float64Array.from(A)
  const x = Float64Array.from(b)
  let scale = 0
  for (let i = 0; i < n * n; i++) scale = Math.max(scale, Math.abs(M[i]))
  if (!(scale > 0)) return null
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r * n + c]) > Math.abs(M[p * n + c])) p = r
    if (!(Math.abs(M[p * n + c]) > scale * 1e-13)) return null
    if (p !== c) {
      for (let k = c; k < n; k++) {
        const t = M[c * n + k]
        M[c * n + k] = M[p * n + k]
        M[p * n + k] = t
      }
      const t = x[c]
      x[c] = x[p]
      x[p] = t
    }
    for (let r = c + 1; r < n; r++) {
      const f = M[r * n + c] / M[c * n + c]
      if (f !== 0) {
        for (let k = c; k < n; k++) M[r * n + k] -= f * M[c * n + k]
        x[r] -= f * x[c]
      }
    }
  }
  for (let r = n - 1; r >= 0; r--) {
    let s = x[r]
    for (let k = r + 1; k < n; k++) s -= M[r * n + k] * x[k]
    x[r] = s / M[r * n + r]
  }
  return x
}

/** Submatriz quadrada de S (p×p) nas posições `idx`, por linhas. */
export function submatrix(S: Float64Array, p: number, idx: ArrayLike<number>): Float64Array {
  const n = idx.length
  const out = new Float64Array(n * n)
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) out[a * n + b] = S[idx[a] * p + idx[b]]
  return out
}

/** VIF de cada variável de uma matriz de correlações: diagonal da inversa. */
export function vifs(R: Float64Array, n: number): (number | null)[] {
  if (n === 1) return [1]
  const out: (number | null)[] = []
  for (let j = 0; j < n; j++) {
    const e = new Float64Array(n)
    e[j] = 1
    const x = solve(R, e, n)
    out.push(x ? x[j] : null)
  }
  return out
}

/**
 * Regressão por mínimos quadrados a partir de correlações, ignorando colunas
 * linearmente dependentes, como faz `lm()` no R (coeficiente zero para elas).
 */
export function regressSkippingAliased(
  S: Float64Array,
  p: number,
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
): Float64Array[] {
  const n = xs.length
  const L = new Float64Array(n * n)
  const kept: number[] = []
  for (let j = 0; j < n; j++) {
    const row = new Float64Array(kept.length)
    let d = S[xs[j] * p + xs[j]]
    for (let k = 0; k < kept.length; k++) {
      let s = S[xs[j] * p + xs[kept[k]]]
      for (let m = 0; m < k; m++) s -= row[m] * L[k * n + m]
      row[k] = s / L[k * n + k]
      d -= row[k] * row[k]
    }
    if (d > 1e-12) {
      const r = kept.length
      for (let k = 0; k < r; k++) L[r * n + k] = row[k]
      L[r * n + r] = Math.sqrt(d)
      kept.push(j)
    }
  }
  const m = kept.length
  return Array.from({ length: ys.length }, (_, q) => {
    const z = new Float64Array(m)
    for (let r = 0; r < m; r++) {
      let s = S[xs[kept[r]] * p + ys[q]]
      for (let k = 0; k < r; k++) s -= L[r * n + k] * z[k]
      z[r] = s / L[r * n + r]
    }
    for (let r = m - 1; r >= 0; r--) {
      let s = z[r]
      for (let k = r + 1; k < m; k++) s -= L[k * n + r] * z[k]
      z[r] = s / L[r * n + r]
    }
    const b = new Float64Array(n)
    for (let r = 0; r < m; r++) b[kept[r]] = z[r]
    return b
  })
}

/** Inversa de matriz quadrada, por colunas; nulo se for singular. */
export function inverse(A: Float64Array, n: number): Float64Array | null {
  const out = new Float64Array(n * n)
  for (let j = 0; j < n; j++) {
    const x = solve(A, Float64Array.from({ length: n }, (_, i) => (i === j ? 1 : 0)), n)
    if (!x) return null
    for (let i = 0; i < n; i++) out[i * n + j] = x[i]
  }
  return out
}
