/**
 * Modelo de estrutura de covariância e médias (CFA e CB-SEM), por máxima verossimilhança.
 *
 *   Σ = Λ (I − B)⁻¹ Ψ (I − B)⁻ᵀ Λᵀ + Θ      μ = ν + Λ (I − B)⁻¹ α
 *
 * Cada célula livre aponta para um parâmetro; células que apontam para o mesmo são iguais.
 * Assim, vários grupos e as restrições da invariância usam o mesmo caminho. A derivada de Σ em
 * relação a qualquer célula é u vᵀ + v uᵀ, e tudo abaixo se apoia nisso.
 */
import { inverse } from './linalg.ts'

export type CellKind = 'load' | 'beta' | 'psi' | 'theta' | 'nu' | 'alpha'
export interface Cell {
  group: number
  kind: CellKind
  /** Item em `load`, `theta` e `nu`; fator em `beta` (destino), `psi` e `alpha`. */
  r: number
  /** Fator em `load` e `beta` (origem) e `psi`; item em `theta`; 0 em `nu` e `alpha`. */
  c: number
  /** Parâmetro livre, ou −1 quando o valor é fixo. */
  par: number
  value: number
}
export interface GroupData {
  n: number
  /** Covariância com divisor n, por linhas. */
  S: Float64Array
  mean: Float64Array
}
export interface Structure {
  p: number
  k: number
  cells: Cell[]
  free: number
  means: boolean
}
interface State {
  W: Float64Array
  Sigma: Float64Array
  logDet: number
  /** Λ(I − B)⁻¹, Λ Ω e (I − B)⁻¹ α. */
  LG: Float64Array
  LO: Float64Array
  Omega: Float64Array
  Ga: Float64Array
  /** m − μ */
  d: Float64Array
}

/** Inversa e log do determinante de matriz simétrica positiva; nulo se não for. */
export function choleskyInverse(A: Float64Array, n: number): { inverse: Float64Array; logDet: number } | null {
  const L = new Float64Array(n * n)
  let logDet = 0
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let s = A[i * n + j]
    for (let k = 0; k < j; k++) s -= L[i * n + k] * L[j * n + k]
    if (i === j) {
      if (!(s > 1e-12 * Math.abs(A[i * n + i]))) return null
      L[i * n + i] = Math.sqrt(s)
      logDet += Math.log(s)
    } else L[i * n + j] = s / L[j * n + j]
  }
  const M = new Float64Array(n * n)
  for (let j = 0; j < n; j++) for (let i = j; i < n; i++) {
    let s = i === j ? 1 : 0
    for (let k = j; k < i; k++) s -= L[i * n + k] * M[k * n + j]
    M[i * n + j] = s / L[i * n + i]
  }
  const out = new Float64Array(n * n)
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let s = 0
    for (let k = i; k < n; k++) s += M[k * n + i] * M[k * n + j]
    out[i * n + j] = out[j * n + i] = s
  }
  return { inverse: out, logDet }
}

/** Triângulo de Cholesky: L Lᵀ = S. */
export function lower(S: Float64Array, p: number): Float64Array {
  const L = new Float64Array(p * p)
  for (let i = 0; i < p; i++) for (let j = 0; j <= i; j++) {
    let s = S[i * p + j]
    for (let k = 0; k < j; k++) s -= L[i * p + k] * L[j * p + k]
    L[i * p + j] = i === j ? Math.sqrt(s) : s / L[j * p + j]
  }
  return L
}

const byGroup = (s: Structure, g: number) => s.cells.filter((c) => c.group === g)
/** Matrizes de um grupo para os valores `x`. */
export function matrices(s: Structure, x: ArrayLike<number>, g: number) {
  const { p, k } = s
  const [L, B, P, T, nu, al] = [new Float64Array(p * k), new Float64Array(k * k), new Float64Array(k * k), new Float64Array(p * p), new Float64Array(p), new Float64Array(k)]
  for (const c of byGroup(s, g)) {
    const v = c.par < 0 ? c.value : x[c.par]
    if (c.kind === 'load') L[c.r * k + c.c] = v
    else if (c.kind === 'beta') B[c.r * k + c.c] = v
    else if (c.kind === 'psi') P[c.r * k + c.c] = P[c.c * k + c.r] = v
    else if (c.kind === 'theta') T[c.r * p + c.c] = T[c.c * p + c.r] = v
    else if (c.kind === 'nu') nu[c.r] = v
    else al[c.r] = v
  }
  return { L, B, P, T, nu, al }
}
function state(s: Structure, x: ArrayLike<number>, g: number, data: GroupData): State | null {
  const { p, k } = s
  const m = matrices(s, x, g)
  const G = inverse(Float64Array.from({ length: k * k }, (_, i) => (i % (k + 1) === 0 ? 1 : 0) - m.B[i]), k)
  if (!G) return null
  const mul = (A: Float64Array, a: number, b: number, C: Float64Array, c: number) => {
    const o = new Float64Array(a * c)
    for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const v = A[i * b + j]; if (v) for (let q = 0; q < c; q++) o[i * c + q] += v * C[j * c + q] }
    return o
  }
  const flip = (A: Float64Array, a: number, b: number) => Float64Array.from({ length: a * b }, (_, i) => A[(i % a) * b + Math.floor(i / a)])
  const Omega = mul(mul(G, k, k, m.P, k), k, k, flip(G, k, k), k)
  const LO = mul(m.L, p, k, Omega, k)
  const Sigma = mul(LO, p, k, flip(m.L, p, k), p)
  for (let i = 0; i < p * p; i++) Sigma[i] += m.T[i]
  const inv = choleskyInverse(Sigma, p)
  if (!inv) return null
  const Ga = mul(G, k, k, m.al, 1)
  const LGa = mul(m.L, p, k, Ga, 1)
  return { W: inv.inverse, logDet: inv.logDet, Sigma, LG: mul(m.L, p, k, G, k), LO, Omega, Ga, d: s.means ? data.mean.map((v, i) => v - m.nu[i] - LGa[i]) : new Float64Array(p) }
}

/** Direções u, v, w (média) e o fator de cada célula. */
function direction(s: Structure, st: State, c: Cell, u: Float64Array, v: Float64Array, w: Float64Array): number {
  const { p, k } = s
  u.fill(0); v.fill(0); w.fill(0)
  if (c.kind === 'load') {
    u[c.r] = 1
    for (let i = 0; i < p; i++) v[i] = st.LO[i * k + c.c]
    w[c.r] = st.Ga[c.c]
    return 1
  }
  if (c.kind === 'beta') {
    for (let i = 0; i < p; i++) { u[i] = st.LG[i * k + c.r]; v[i] = st.LO[i * k + c.c]; w[i] = u[i] * st.Ga[c.c] }
    return 1
  }
  if (c.kind === 'psi') {
    for (let i = 0; i < p; i++) { u[i] = st.LG[i * k + c.r]; v[i] = st.LG[i * k + c.c] }
    return c.r === c.c ? 0.5 : 1
  }
  if (c.kind === 'theta') {
    u[c.r] = 1; v[c.c] = 1
    return c.r === c.c ? 0.5 : 1
  }
  if (c.kind === 'nu') w[c.r] = 1
  else for (let i = 0; i < p; i++) w[i] = st.LG[i * k + c.r]
  return 0
}
interface Local {
  f: number
  gradient: Float64Array
  info: Float64Array
}
interface Wanted {
  cells?: Cell[]
  size?: number
  info?: boolean
}
/** Log-verossimilhança por caso (sem a constante), gradiente e informação esperada. */
function evaluate(s: Structure, x: ArrayLike<number>, data: GroupData[], o: Wanted = {}): Local | null {
  const { p } = s
  const q = o.size ?? s.free
  const total = data.reduce((a, d) => a + d.n, 0)
  const gradient = new Float64Array(q)
  const info = new Float64Array(o.info ? q * q : 0)
  let f = 0
  for (const [g, d] of data.entries()) {
    const st = state(s, x, g, d)
    if (!st) return null
    const share = d.n / total
    const cells = (o.cells ?? s.cells).filter((c) => c.group === g && c.par >= 0)
    const D = d.S.map((v, i) => v + st.d[Math.floor(i / p)] * st.d[i % p])
    let trace = 0
    for (let i = 0; i < p * p; i++) trace += st.W[i] * D[i]
    f -= (share / 2) * (st.logDet + trace)
    const rows = cells.length
    const [WU, WV, WM, U, V, M] = [0, 0, 0, 0, 0, 0].map(() => new Float64Array(rows * p))
    const factor = new Float64Array(rows)
    const [u, v, w] = [new Float64Array(p), new Float64Array(p), new Float64Array(p)]
    cells.forEach((c, a) => {
      factor[a] = direction(s, st, c, u, v, w)
      U.set(u, a * p); V.set(v, a * p); M.set(w, a * p)
      for (const [from, to] of [[u, WU], [v, WV], [w, WM]] as const)
        for (let j = 0; j < p; j++) { const z = from[j]; if (z) for (let i = 0; i < p; i++) to[a * p + i] += z * st.W[i * p + j] }
      // Q = W (D − Σ) W, sem formar a matriz inteira.
      let g1 = 0
      for (let i = 0; i < p; i++) { let r = 0; for (let j = 0; j < p; j++) r += (D[i * p + j] - st.Sigma[i * p + j]) * WV[a * p + j]; g1 += WU[a * p + i] * r }
      let g2 = 0
      for (let i = 0; i < p; i++) g2 += WM[a * p + i] * st.d[i]
      gradient[c.par] += share * (factor[a] * g1 + g2)
    })
    if (o.info) {
      const dot = (A: Float64Array, a: number, B: Float64Array, b: number) => { let r = 0; for (let i = 0; i < p; i++) r += A[a * p + i] * B[b * p + i]; return r }
      for (let a = 0; a < rows; a++) for (let b = 0; b <= a; b++) {
        const t = share * (factor[a] * factor[b] * (dot(WU, a, U, b) * dot(WV, a, V, b) + dot(WU, a, V, b) * dot(WV, a, U, b)) + (s.means ? dot(WM, a, M, b) : 0))
        info[cells[a].par * q + cells[b].par] += t
        if (a !== b) info[cells[b].par * q + cells[a].par] += t
      }
    }
  }
  return { f, gradient, info }
}

export interface Solution {
  x: Float64Array
  /** Log-verossimilhança por caso, sem a constante. */
  f: number
  iterations: number
  converged: boolean
}
/** Fisher scoring com recuo: poucas iterações e a informação já sai pronta. */
export function maximize(s: Structure, data: GroupData[], start: ArrayLike<number>, maxIterations = 400, tolerance = 1e-18): Solution | null {
  let x = Float64Array.from(start)
  let now = evaluate(s, x, data, { info: true })
  if (!now) return null
  const q = s.free
  for (let it = 1; it <= maxIterations; it++) {
    let step: Float64Array | null = null
    for (let ridge = 0; ridge < 1e3 && !step; ridge = ridge ? ridge * 10 : 1e-8) {
      const inv = choleskyInverse(now.info.map((v, i) => (i % (q + 1) === 0 ? v * (1 + ridge) + ridge * 1e-6 : v)), q)
      if (inv) step = now.gradient.map((_, i) => { let r = 0; for (let j = 0; j < q; j++) r += inv.inverse[i * q + j] * now!.gradient[j]; return r })
    }
    if (!step) return { x, f: now.f, iterations: it, converged: false }
    const gain = step.reduce((a, v, i) => a + v * now!.gradient[i], 0)
    if (gain < tolerance) return { x, f: now.f, iterations: it, converged: true }
    let next: Local | null = null
    let to = x
    for (let size = 1; size > 1e-6; size /= 2) {
      to = x.map((v, i) => v + size * step![i])
      next = evaluate(s, to, data, { info: true })
      if (next && next.f >= now.f - 1e-14) break
      next = null
    }
    if (!next) return { x, f: now.f, iterations: it, converged: gain < 1e-10 }
    x = to
    now = next
  }
  return { x, f: now.f, iterations: maxIterations, converged: false }
}

export const expectedInformation = (s: Structure, x: ArrayLike<number>, data: GroupData[], cells?: Cell[], size?: number) => evaluate(s, x, data, { info: true, cells, size })!
/** Informação observada: diferenças centrais do gradiente, como no lavaan. */
export function observedInformation(s: Structure, x: Float64Array, data: GroupData[]): Float64Array | null {
  const q = s.free
  const H = new Float64Array(q * q)
  for (let j = 0; j < q; j++) {
    const h = 1e-5 * Math.max(1, Math.abs(x[j]))
    const at = (d: number) => evaluate(s, x.map((v, i) => (i === j ? v + d : v)), data)?.gradient
    const [a, b] = [at(h), at(-h)]
    if (!a || !b) return null
    for (let i = 0; i < q; i++) H[i * q + j] = -(a[i] - b[i]) / (2 * h)
  }
  return H.map((v, i) => (v + H[(i % q) * q + Math.floor(i / q)]) / 2)
}
/** Σ das parcelas de cada caso no gradiente, em produto cruzado, por caso. `rows` tem os casos por grupo. */
export function crossInformation(s: Structure, x: Float64Array, data: GroupData[], rows: Float64Array[][]): Float64Array {
  const { p, free: q } = s
  const total = data.reduce((a, d) => a + d.n, 0)
  const J = new Float64Array(q * q)
  const [u, v, w] = [new Float64Array(p), new Float64Array(p), new Float64Array(p)]
  for (const [g, d] of data.entries()) {
    const st = state(s, x, g, d)!
    const cells = s.cells.filter((c) => c.group === g && c.par >= 0)
    const mu = d.mean.map((m, i) => m - st.d[i])
    const T = cells.map((c) => {
      const factor = direction(s, st, c, u, v, w)
      const [a, b, m] = [u, v, w].map((z) => Float64Array.from({ length: p }, (_, i) => { let r = 0; for (let j = 0; j < p; j++) r += st.W[i * p + j] * z[j]; return r }))
      return { factor, a, b, m, base: u.reduce((t, z, i) => t + z * b[i], 0) }
    })
    const score = new Float64Array(q)
    const z = new Float64Array(p)
    for (const row of rows[g]) {
      score.fill(0)
      for (let i = 0; i < p; i++) z[i] = row[i] - mu[i]
      cells.forEach((c, k) => {
        const t = T[k]
        let [a, b, m] = [0, 0, 0]
        for (let i = 0; i < p; i++) { a += t.a[i] * z[i]; b += t.b[i] * z[i]; m += t.m[i] * z[i] }
        score[c.par] += t.factor * (a * b - t.base) + m
      })
      for (let i = 0; i < q; i++) for (let j = 0; j <= i; j++) J[i * q + j] += score[i] * score[j]
    }
  }
  for (let i = 0; i < q; i++) for (let j = 0; j <= i; j++) J[j * q + i] = J[i * q + j] = J[i * q + j] / total
  return J
}
export function implied(s: Structure, x: ArrayLike<number>, g: number, data: GroupData) {
  const st = state(s, x, g, data)!
  return { Sigma: st.Sigma, Omega: st.Omega, residualMean: st.d }
}
