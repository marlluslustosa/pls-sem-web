import { digamma, logGamma, normalCdf, studentCritical, studentTwoTailed, trigamma } from '../core/distributions.ts'
import { inverse, solve } from '../core/linalg.ts'

export type Family = 'linear' | 'logistic' | 'ordinal' | 'multinomial' | 'poisson' | 'negbin'

/** Coeficientes e covariância deles; `null` quando não há solução. */
export interface Fitted {
  b: Float64Array
  V: Float64Array
  logLik: number
  /** Só na linear: soma dos quadrados dos resíduos. */
  rss?: number
  theta?: number
}

/** Newton com passo reduzido, sobre uma função côncava. */
function newton(b: Float64Array, f: (b: Float64Array) => { value: number; g: Float64Array; H: Float64Array } | null, limit = 100): { b: Float64Array; H: Float64Array; value: number } | null {
  const q = b.length
  let now = f(b)
  if (!now) return null
  for (let k = 0; k < limit; k++) {
    const step = solve(now.H, now.g, q)
    if (!step) return null
    const gain = step.reduce((s, v, i) => s + v * now!.g[i], 0)
    if (gain < 1e-18 * (1 + Math.abs(now.value))) return { b, H: now.H, value: now.value }
    let size = 1
    for (;;) {
      const next = Float64Array.from(b, (v, i) => v + size * step[i])
      const r = f(next)
      if (r && r.value >= now.value - 1e-12 * Math.abs(now.value)) {
        b = next
        now = r
        break
      }
      size /= 2
      if (size < 1e-8) return { b, H: now.H, value: now.value }
    }
    if (gain < 1e-14 * (1 + Math.abs(now.value))) return { b, H: now.H, value: now.value }
  }
  return null
}

/** Mínimos quadrados. `X` por colunas, a primeira sendo a constante. */
export function leastSquares(X: Float64Array[], y: Float64Array): (Fitted & { rss: number; e: Float64Array; XX: Float64Array }) | null {
  const [q, n] = [X.length, y.length]
  if (n <= q) return null
  const size = X.map((x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0)))
  const A = new Float64Array(q * q)
  const c = new Float64Array(q)
  for (let i = 0; i < q; i++) {
    for (let j = 0; j <= i; j++) A[i * q + j] = A[j * q + i] = dot(X[i], X[j]) / (size[i] * size[j])
    c[i] = dot(X[i], y) / size[i]
  }
  const inv = inverse(A, q)
  if (!inv || Array.from({ length: q }, (_, i) => inv[i * (q + 1)]).some((v) => !(v < 1e9))) return null
  const b = Float64Array.from({ length: q }, (_, i) => c.reduce((s, v, j) => s + inv[i * q + j] * v, 0) / size[i])
  const e = Float64Array.from(y, (v, r) => v - X.reduce((s, x, i) => s + x[r] * b[i], 0))
  // Um passo de refinamento recupera as casas perdidas nas equações normais.
  const fix = X.map((x, i) => dot(x, e) / size[i])
  for (let i = 0; i < q; i++) b[i] += fix.reduce((s, v, j) => s + inv[i * q + j] * v, 0) / size[i]
  for (let r = 0; r < n; r++) e[r] = y[r] - X.reduce((s, x, i) => s + x[r] * b[i], 0)
  const XX = Float64Array.from(inv, (v, k) => v / (size[Math.floor(k / q)] * size[k % q]))
  const rss = dot(e, e)
  return { b, e, rss, XX, V: XX.map((v) => (v * rss) / (n - q)), logLik: (-n / 2) * (Math.log((2 * Math.PI * rss) / n) + 1) }
}
export function dot(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let s = 0
  for (let i = 0; i < a.length; i++) s += a[i] * b[i]
  return s
}

/** Médias e escalas das colunas: a busca é feita com preditores padronizados e devolvida à unidade original. */
function standardize(X: Float64Array[]) {
  const at = X.map((x, i) => (i ? x.reduce((s, v) => s + v, 0) / x.length : 0))
  const by = X.map((x, i) => (i ? Math.sqrt(x.reduce((s, v) => s + (v - at[i]) ** 2, 0) / x.length) : 1))
  return by.some((v) => !(v > 0)) ? null : { Z: X.map((x, i) => (i ? x.map((v) => (v - at[i]) / by[i]) : x)), at, by }
}
/** Volta da escala padronizada: b = T z, V = T Vz T'. */
function restore(T: Float64Array, z: Float64Array, H: Float64Array, q: number): { b: Float64Array; V: Float64Array } | null {
  const Vz = inverse(H, q)
  if (!Vz) return null
  const mul = (A: Float64Array, B: Float64Array, transpose = false) => {
    const out = new Float64Array(q * q)
    for (let i = 0; i < q; i++) for (let k = 0; k < q; k++) if (A[i * q + k]) for (let j = 0; j < q; j++) out[i * q + j] += A[i * q + k] * (transpose ? B[j * q + k] : B[k * q + j])
    return out
  }
  return { b: Float64Array.from({ length: q }, (_, i) => z.reduce((s, v, j) => s + T[i * q + j] * v, 0)), V: mul(mul(T, Vz), T, true) }
}
const expit = (v: number) => (v >= 0 ? 1 / (1 + Math.exp(-v)) : Math.exp(v) / (1 + Math.exp(v)))

/** Categorias sem ordem, comparadas com a primeira. Com duas, é a regressão logística. */
function multinomial(X: Float64Array[], y: Float64Array, k: number): Fitted | null {
  const s = standardize(X)
  if (!s) return null
  const [q, n, m] = [X.length, y.length, k - 1]
  const Q = q * m
  const sol = newton(new Float64Array(Q), (b) => {
    const g = new Float64Array(Q)
    const H = new Float64Array(Q * Q)
    const eta = new Float64Array(m)
    let value = 0
    for (let r = 0; r < n; r++) {
      let top = 0
      for (let c = 0; c < m; c++) {
        eta[c] = 0
        for (let i = 0; i < q; i++) eta[c] += b[c * q + i] * s.Z[i][r]
        top = Math.max(top, eta[c])
      }
      let sum = Math.exp(-top)
      for (let c = 0; c < m; c++) sum += Math.exp(eta[c] - top)
      value += (y[r] ? eta[y[r] - 1] : 0) - top - Math.log(sum)
      for (let c = 0; c < m; c++) {
        const p = Math.exp(eta[c] - top) / sum
        for (let i = 0; i < q; i++) g[c * q + i] += ((y[r] === c + 1 ? 1 : 0) - p) * s.Z[i][r]
        for (let d = 0; d <= c; d++) {
          const w = p * ((c === d ? 1 : 0) - Math.exp(eta[d] - top) / sum)
          for (let i = 0; i < q; i++) for (let j = 0; j < q; j++) H[(c * q + i) * Q + d * q + j] += w * s.Z[i][r] * s.Z[j][r]
        }
      }
    }
    for (let i = 0; i < Q; i++) for (let j = i + 1; j < Q; j++) H[i * Q + j] = H[j * Q + i]
    return Number.isFinite(value) ? { value, g, H } : null
  })
  // Quando um preditor separa as categorias por completo, a verossimilhança vai a zero e não há solução.
  if (!sol || sol.b.some((v) => Math.abs(v) > 30) || sol.value > -1e-6 * n) return null
  const T = new Float64Array(Q * Q)
  for (let c = 0; c < m; c++) for (let i = 0; i < q; i++) {
    T[(c * q + i) * Q + c * q + i] = 1 / s.by[i]
    if (i) T[c * q * Q + c * q + i] = -s.at[i] / s.by[i]
  }
  const r = restore(T, sol.b, sol.H, Q)
  return r && { ...r, logLik: sol.value }
}

/** Categorias em ordem: logit de P(Y ≤ k) = corte − xb, como no `polr`. Primeiro os coeficientes, depois os cortes. */
function ordinal(X: Float64Array[], y: Float64Array, k: number): Fitted | null {
  const s = standardize(X)
  if (!s) return null
  const [p, n] = [X.length - 1, y.length]
  const Q = p + k - 1
  const start = new Float64Array(Q)
  for (let c = 1; c < k; c++) {
    const share = y.reduce((a, v) => a + (v < c ? 1 : 0), 0) / n
    start[p + c - 1] = Math.log(share / (1 - share))
  }
  const sol = newton(start, (b) => {
    const g = new Float64Array(Q)
    const H = new Float64Array(Q * Q)
    let value = 0
    for (let c = 1; c < k - 1; c++) if (!(b[p + c] > b[p + c - 1])) return null
    for (let r = 0; r < n; r++) {
      let eta = 0
      for (let i = 0; i < p; i++) eta += b[i] * s.Z[i + 1][r]
      const [U, L] = [y[r] < k - 1 ? expit(b[p + y[r]] - eta) : 1, y[r] > 0 ? expit(b[p + y[r] - 1] - eta) : 0]
      const P = U - L
      if (!(P > 0)) return null
      value += Math.log(P)
      const [fu, fl] = [U * (1 - U), L * (1 - L)]
      const [du, dl] = [fu / P, -fl / P]
      const [uu, ll, ul] = [(fu * (1 - 2 * U)) / P - du * du, (-fl * (1 - 2 * L)) / P - dl * dl, -du * dl]
      // Índices não nulos: todos os coeficientes e, no máximo, dois cortes.
      const at = [...Array(p).keys(), ...(y[r] < k - 1 ? [p + y[r]] : []), ...(y[r] > 0 ? [p + y[r] - 1] : [])]
      const parts = at.map((i): [number, number] => (i < p ? [-s.Z[i + 1][r], -s.Z[i + 1][r]] : i === p + y[r] ? [1, 0] : [0, 1]))
      at.forEach((i, a) => {
        const [u, l] = parts[a]
        g[i] += du * u + dl * l
        at.forEach((j, c) => (H[i * Q + j] -= uu * u * parts[c][0] + ll * l * parts[c][1] + ul * (u * parts[c][1] + l * parts[c][0])))
      })
    }
    return { value, g, H }
  })
  if (!sol || sol.b.some((v) => Math.abs(v) > 30)) return null
  const T = new Float64Array(Q * Q)
  for (let i = 0; i < p; i++) T[i * (Q + 1)] = 1 / s.by[i + 1]
  for (let c = p; c < Q; c++) {
    T[c * (Q + 1)] = 1
    for (let i = 0; i < p; i++) T[c * Q + i] = s.at[i + 1] / s.by[i + 1]
  }
  const r = restore(T, sol.b, sol.H, Q)
  return r && { ...r, logLik: sol.value }
}

/** Contagens, com ligação logarítmica. `theta` infinito é a Poisson. */
function counts(X: Float64Array[], y: Float64Array, theta: number, from?: Float64Array): (Fitted & { mu: Float64Array; z: Float64Array }) | null {
  const s = standardize(X)
  if (!s) return null
  const [q, n] = [X.length, y.length]
  const mean = y.reduce((a, v) => a + v, 0) / n
  const mu = new Float64Array(n)
  const sol = newton(from ?? Float64Array.from({ length: q }, (_, i) => (i ? 0 : Math.log(mean))), (b) => {
    const g = new Float64Array(q)
    const H = new Float64Array(q * q)
    let value = 0
    for (let r = 0; r < n; r++) {
      let eta = 0
      for (let i = 0; i < q; i++) eta += b[i] * s.Z[i][r]
      if (eta > 700) return null
      const m = (mu[r] = Math.exp(eta))
      const shrink = Number.isFinite(theta) ? 1 / (1 + m / theta) : 1
      value += Number.isFinite(theta)
        ? logGamma(y[r] + theta) - logGamma(theta) - logGamma(y[r] + 1) + theta * Math.log(theta) + y[r] * eta - (theta + y[r]) * Math.log(theta + m)
        : y[r] * eta - m - logGamma(y[r] + 1)
      for (let i = 0; i < q; i++) {
        g[i] += (y[r] - m) * shrink * s.Z[i][r]
        // Informação esperada, como no `glm`.
        for (let j = 0; j < q; j++) H[i * q + j] += m * shrink * s.Z[i][r] * s.Z[j][r]
      }
    }
    return { value, g, H }
  })
  if (!sol) return null
  const T = new Float64Array(q * q)
  for (let i = 0; i < q; i++) {
    T[i * (q + 1)] = 1 / s.by[i]
    if (i) T[i] = -s.at[i] / s.by[i]
  }
  const r = restore(T, sol.b, sol.H, q)
  return r && { ...r, logLik: sol.value, mu, z: sol.b }
}
/** Binomial negativa: alterna os coeficientes e a dispersão até as duas pararem, como o `glm.nb`. */
function negativeBinomial(X: Float64Array[], y: Float64Array): Fitted | null {
  let fit = counts(X, y, Infinity)
  if (!fit) return null
  let theta = 1 / Math.max(1e-6, y.reduce((s, v, r) => s + (v / fit!.mu[r] - 1) ** 2, 0) / y.length)
  for (let k = 0; k < 200; k++) {
    const before = theta
    for (let j = 0; j < 50; j++) {
      let [g, h] = [0, 0]
      for (let r = 0; r < y.length; r++) {
        const m = fit.mu[r]
        g += digamma(theta + y[r]) - digamma(theta) + Math.log(theta) + 1 - Math.log(theta + m) - (y[r] + theta) / (m + theta)
        h += -trigamma(theta + y[r]) + trigamma(theta) - 1 / theta + 2 / (m + theta) - (y[r] + theta) / (m + theta) ** 2
      }
      const step = g / h
      theta = h > 0 && theta + step > 0 ? theta + step : g > 0 ? theta * 2 : theta / 2
      if (theta > 1e7) return null
      if (Math.abs(step) < 1e-10 * theta) break
    }
    fit = counts(X, y, theta, fit.z)
    if (!fit) return null
    if (Math.abs(theta - before) < 1e-9 * theta) return { ...fit, theta }
  }
  return null
}

/** Ajusta um tipo de regressão. `k` é o número de categorias do resultado. */
export function fit(family: Family, X: Float64Array[], y: Float64Array, k = 2): Fitted | null {
  if (family === 'linear') return leastSquares(X, y)
  if (y.length <= X.length) return null
  if (family === 'ordinal') return ordinal(X, y, k)
  if (family === 'poisson') return counts(X, y, Infinity)
  if (family === 'negbin') return negativeBinomial(X, y)
  return multinomial(X, y, family === 'logistic' ? 2 : k)
}

/** Teste e intervalo de 95% de um coeficiente: t na linear, normal nas demais. */
export function inference(b: number, se: number, df = Infinity): { se: number; stat: number; p: number; low: number; high: number } {
  const stat = b / se
  const q = Number.isFinite(df) ? studentCritical(0.05, df) : 1.959963984540054
  return { se, stat, p: Number.isFinite(df) ? studentTwoTailed(stat, df) : 2 * normalCdf(-Math.abs(stat)), low: b - q * se, high: b + q * se }
}
