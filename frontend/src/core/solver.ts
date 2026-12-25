import { solve } from './linalg.ts'
import { polychoricMatrix } from './polychoric.ts'
import { otherWeights } from './weights.ts'
import type { Interaction, Prepared, Structure } from './model.ts'

/**
 * Algoritmo PLS escrito sobre a matriz de correlações dos indicadores.
 * Reproduz `simplePLS()` do seminr 2.5.0, sem recalcular escores a cada iteração.
 */
export class Solver {
  readonly s: Structure
  /** Pesos externos padronizados, um por indicador. */
  weights: Float64Array
  /** Covariância indicador × escore do constructo (cargas e cargas cruzadas), p×c. */
  readonly SW: Float64Array
  /** Correlações entre constructos, c×c. */
  readonly R: Float64Array
  /** Correlações usadas nos caminhos: iguais a R ou, no PLS consistente, corrigidas pelo ρA. */
  C: Float64Array
  /** Raiz do ρA de cada constructo; 1 onde não há correção. */
  readonly rel: Float64Array
  /** O PLS consistente não pôde corrigir algum constructo. */
  inadmissible = false
  /** Cargas corrigidas; nulas no PLS comum. */
  private lambda: Float64Array | null = null
  iterations = 0
  converged = false
  private next: Float64Array

  constructor(s: Structure) {
    this.s = s
    this.weights = new Float64Array(s.p)
    this.next = new Float64Array(s.p)
    this.SW = new Float64Array(s.p * s.c)
    this.R = new Float64Array(s.c * s.c)
    this.C = this.R
    this.rel = new Float64Array(s.c).fill(1)
  }

  /** Atualiza SW e R para os pesos atuais; devolve falso se algum escore não tiver variância. */
  private project(S: Float64Array): boolean {
    const { p, c, own } = this.s
    const { SW, R, weights: w } = this
    SW.fill(0)
    for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) SW[i * c + own[j]] += S[i * p + j] * w[j]
    R.fill(0)
    for (let i = 0; i < p; i++) for (let k = 0; k < c; k++) R[own[i] * c + k] += w[i] * SW[i * c + k]
    const d = new Float64Array(c)
    for (let k = 0; k < c; k++) {
      d[k] = Math.sqrt(R[k * c + k])
      if (!(d[k] > 0)) return false
    }
    for (let a = 0; a < c; a++) for (let b = 0; b < c; b++) R[a * c + b] /= d[a] * d[b]
    for (let i = 0; i < p; i++) for (let k = 0; k < c; k++) SW[i * c + k] /= d[k]
    return true
  }

  /** Regressão do constructo k sobre seus antecedentes. */
  regress(k: number, R = this.C): Float64Array | null {
    const { c, antecedents } = this.s
    const ant = antecedents[k]
    const n = ant.length
    const A = new Float64Array(n * n)
    const b = new Float64Array(n)
    for (let x = 0; x < n; x++) {
      for (let y = 0; y < n; y++) A[x * n + y] = R[ant[x] * c + ant[y]]
      b[x] = R[ant[x] * c + k]
    }
    return solve(A, b, n)
  }

  /** Estima pesos, cargas e correlações. Devolve falso se a solução não existir. */
  run(S: Float64Array): boolean {
    const { p, c, items, antecedents, successors, modeB, scheme, maxIterations, tolerance } = this.s
    if (this.s.method) {
      const r = otherWeights(this.s.method, S, this.s, this.weights)
      this.converged = !!r?.converged
      this.iterations = r?.iterations ?? 0
      return !!r && this.project(S)
    }
    this.weights.fill(1)
    this.converged = false
    const blocks = items.map((I, k) => {
      if (!modeB[k]) return null
      const m = I.length
      const B = new Float64Array(m * m)
      for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) B[a * m + b] = S[I[a] * p + I[b]]
      return B
    })
    const e = new Float64Array(c)
    for (let it = 0; it <= maxIterations; it++) {
      this.iterations = it
      if (!this.project(S)) return false
      const { R, SW, weights: w, next } = this
      for (let k = 0; k < c; k++) {
        e.fill(0)
        for (const i of successors[k]) e[i] = scheme === 'centroid' ? Math.sign(R[i * c + k]) : R[i * c + k]
        if (antecedents[k].length) {
          if (scheme !== 'path') for (const a of antecedents[k]) e[a] = scheme === 'centroid' ? Math.sign(R[a * c + k]) : R[a * c + k]
          else {
            const b = this.regress(k, R)
            if (!b) return false
            antecedents[k].forEach((a, q) => (e[a] = b[q]))
          }
        }
        let v = 0
        for (let a = 0; a < c; a++) if (e[a] !== 0) for (let b = 0; b < c; b++) v += e[a] * R[a * c + b] * e[b]
        v = Math.sqrt(v)
        if (!(v > 0)) return false
        const I = items[k]
        const m = I.length
        let x = new Float64Array(m)
        for (let q = 0; q < m; q++) {
          let s = 0
          for (let a = 0; a < c; a++) s += SW[I[q] * c + a] * e[a]
          x[q] = s / v
        }
        const block = blocks[k]
        if (block) {
          const y = solve(block, x, m)
          if (!y) return false
          x = Float64Array.from(y)
        }
        let q2 = 0
        for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) q2 += x[a] * S[I[a] * p + I[b]] * x[b]
        const q = Math.sqrt(q2)
        if (!(q > 0)) return false
        for (let a = 0; a < m; a++) next[I[a]] = x[a] / q
      }
      let diff = 0
      for (let i = 0; i < p; i++) diff += Math.abs(next[i] - w[i])
      this.weights = next
      this.next = w
      if (diff < tolerance) {
        this.converged = true
        break
      }
    }
    return this.project(S) && (!this.s.consistent || this.correct(S))
  }

  /** PLS consistente: desfaz a atenuação que o erro de medida causa nos reflexivos. */
  private correct(S: Float64Array): boolean {
    const { p, c, items, own, modeB } = this.s
    const { weights: w, R, SW, rel } = this
    const lambda = (this.lambda = Float64Array.from({ length: p }, (_, i) => SW[i * c + own[i]]))
    for (let k = 0; k < c; k++) {
      rel[k] = 1
      const I = items[k]
      if (modeB[k] || I.length < 2) continue
      const { rho, ww } = rhoA(S, p, I, w)
      if (!(rho > 0)) {
        this.inadmissible = true
        return false
      }
      rel[k] = Math.sqrt(rho)
      for (const i of I) lambda[i] = (w[i] * rel[k]) / ww
    }
    this.C = Float64Array.from(R, (v, i) => (i % (c + 1) ? v / (rel[Math.floor(i / c)] * rel[i % c]) : 1))
    return true
  }

  /** Carga do indicador i no constructo k; fora do próprio bloco, é a carga cruzada. */
  cross(i: number, k: number): number {
    return k === this.s.own[i] ? this.loading(i) : this.SW[i * this.s.c + k] / this.rel[k]
  }

  loading(i: number): number {
    if (this.lambda) return this.lambda[i]
    return this.SW[i * this.s.c + this.s.own[i]]
  }

  /** Coeficientes padronizados, c×c (linha: origem; coluna: destino). */
  paths(): Float64Array | null {
    const { c, antecedents } = this.s
    const out = new Float64Array(c * c)
    for (let k = 0; k < c; k++) {
      if (!antecedents[k].length) continue
      const b = this.regress(k)
      if (!b) return null
      antecedents[k].forEach((a, q) => (out[a * c + k] = b[q]))
    }
    return out
  }

  /** R² do constructo k: soma de coeficiente × correlação. */
  r2(k: number, paths: Float64Array): number {
    const { c, antecedents } = this.s
    let s = 0
    for (const a of antecedents[k]) s += paths[a * c + k] * this.C[a * c + k]
    return s
  }
}

/** ρA de Dijkstra e Henseler, com a soma dos quadrados dos pesos. */
export function rhoA(S: Float64Array, width: number, I: Int32Array, w: Float64Array): { rho: number; ww: number } {
  let ww = 0
  let wSw = 0
  let wwNon = 0
  for (const a of I) {
    ww += w[a] * w[a]
    for (const b of I)
      if (a !== b) {
        wSw += w[a] * S[a * width + b] * w[b]
        wwNon += w[a] * w[a] * w[b] * w[b]
      }
  }
  return { rho: (ww * ww * wSw) / wwNon, ww }
}

/** Dados padronizados de uma amostra e a sua matriz de correlações. */
export interface Standardized {
  /** n×width; ausentes já substituídos pela média (zero). */
  Z: Float64Array
  S: Float64Array
  mean: Float64Array
  sd: Float64Array
  width: number
  n: number
  /** Peso de cada linha da amostra, somando n. */
  w?: Float64Array
}
function sampleWeights(idx: Int32Array, weights?: Float64Array): Float64Array | undefined {
  if (!weights) return undefined
  let sum = 0
  for (const i of idx) sum += weights[i]
  return Float64Array.from(idx, (i) => (weights[i] * idx.length) / sum)
}

/** Padroniza as linhas `idx` de X, trocando ausentes pela média da própria amostra. */
export function standardize(
  X: Float64Array,
  p: number,
  idx: Int32Array,
  extra = 0,
  weights?: Float64Array,
  correlations?: Prepared['correlations'],
): Standardized | null {
  const n = idx.length
  const width = p + extra
  const Z = new Float64Array(n * width)
  const mean = new Float64Array(width)
  const sd = new Float64Array(width)
  const w = sampleWeights(idx, weights)
  for (let j = 0; j < p; j++) {
    let s = 0
    let k = 0
    for (let i = 0; i < n; i++) {
      const v = X[idx[i] * p + j]
      if (v === v) {
        s += w ? w[i] * v : v
        k += w ? w[i] : 1
      }
    }
    if (!k) return null
    const m = s / k
    let q = 0
    for (let i = 0; i < n; i++) {
      const v = X[idx[i] * p + j]
      const d = v === v ? v - m : 0
      Z[i * width + j] = d
      q += w ? w[i] * d * d : d * d
    }
    const dev = Math.sqrt(q / (n - 1))
    if (!(dev > 1e-12 * (1 + Math.abs(m)))) return null
    mean[j] = m
    sd[j] = dev
    for (let i = 0; i < n; i++) Z[i * width + j] /= dev
    if (correlations === 'spearman') rankColumn(Z, width, n, j)
  }
  const S = new Float64Array(width * width)
  for (let i = 0; i < n; i++) {
    const o = i * width
    for (let a = 0; a < p; a++) {
      const za = w ? w[i] * Z[o + a] : Z[o + a]
      for (let b = a; b < p; b++) S[a * width + b] += za * Z[o + b]
    }
  }
  for (let a = 0; a < p; a++)
    for (let b = a; b < p; b++) {
      const v = a === b ? 1 : S[a * width + b] / (n - 1)
      S[a * width + b] = v
      S[b * width + a] = v
    }
  if (correlations === 'polychoric') polychoricMatrix(Z, S, width, p, n, w)
  return { Z, S, mean, sd, width, n, ...(w ? { w } : {}) }
}

/** Troca a coluna pelos postos padronizados, com a média nos empates: assim Pearson vira Spearman. */
function rankColumn(Z: Float64Array, width: number, n: number, j: number): void {
  const order = Int32Array.from({ length: n }, (_, i) => i).sort((a, b) => Z[a * width + j] - Z[b * width + j])
  const rank = new Float64Array(n)
  for (let i = 0; i < n;) {
    let k = i
    while (k < n && Z[order[k] * width + j] - Z[order[i] * width + j] < 1e-12) k++
    for (let q = i; q < k; q++) rank[order[q]] = (i + k + 1) / 2
    i = k
  }
  const mean = (n + 1) / 2
  const sd = Math.sqrt(rank.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1))
  for (let i = 0; i < n; i++) Z[i * width + j] = (rank[i] - mean) / sd
}

/** Escores de constructo de uma linha padronizada. */
export function scoreOf(Z: Float64Array, offset: number, items: Int32Array, w: Float64Array): number {
  let s = 0
  for (const i of items) s += w[i] * Z[offset + i]
  return s
}

/** Acrescenta a Z e S as colunas de produto dos escores do primeiro estágio. */
export function appendInteractions(d: Standardized, p: number, inter: Interaction[], first: Solver): boolean {
  const { Z, S, mean, sd, width, n, w } = d
  inter.forEach((it, k) => {
    const col = p + k
    let sum = 0
    for (let i = 0; i < n; i++) {
      const o = i * width
      const v =
        scoreOf(Z, o, first.s.items[it.iv], first.weights) *
        scoreOf(Z, o, first.s.items[it.moderator], first.weights)
      Z[o + col] = v
      sum += w ? w[i] * v : v
    }
    const m = sum / n
    let q = 0
    for (let i = 0; i < n; i++) q += (w ? w[i] : 1) * (Z[i * width + col] -= m) ** 2
    mean[col] = m
    sd[col] = Math.sqrt(q / (n - 1))
    for (let i = 0; i < n; i++) Z[i * width + col] /= sd[col]
    for (let j = 0; j <= col; j++) {
      let s = 0
      for (let i = 0; i < n; i++) s += (w ? w[i] : 1) * Z[i * width + col] * Z[i * width + j]
      S[col * width + j] = S[j * width + col] = j === col ? 1 : s / (n - 1)
    }
  })
  return inter.every((_, k) => sd[p + k] > 0)
}

/** Dois estágios para uma amostra. Reutilizável no bootstrap: guarda os solucionadores. */
export class Estimator {
  readonly m: Prepared
  readonly first: Solver
  readonly full: Solver
  data!: Standardized
  /** Primeiro estágio dos constructos de ordem superior. */
  readonly lower?: Estimator
  private S1: Float64Array

  constructor(m: Prepared) {
    this.m = m
    if (m.lower) this.lower = new Estimator(m.lower.m)
    this.full = new Solver(m.full)
    this.first = m.interactions.length ? new Solver(m.first) : this.full
    this.S1 = new Float64Array(m.interactions.length ? m.p * m.p : 0)
  }

  /**
   * `XL` são os dados do primeiro estágio, refeito a cada amostra. Com `null`,
   * os escores das dimensões que já estão em X valem como estão.
   */
  run(idx: Int32Array, X = this.m.X, XL: Float64Array | null | undefined = this.m.lower?.m.X): boolean {
    const { p, interactions, lower } = this.m
    let w = this.m.w
    if (lower && XL) {
      if (!this.lower!.run(idx, XL)) return false
      const n = idx.length
      const Y = new Float64Array(n * p)
      for (let i = 0; i < n; i++) for (let j = 0; j < p; j++) Y[i * p + j] = X[idx[i] * p + j]
      const { Z, width } = this.lower!.data
      for (const { column, construct } of lower.scores)
        for (let i = 0; i < n; i++) Y[i * p + column] = scoreOf(Z, i * width, lower.m.full.items[construct], this.lower!.full.weights)
      X = Y
      if (w) w = Float64Array.from(idx, (i) => w![i])
      idx = Int32Array.from({ length: n }, (_, i) => i)
    }
    const d = standardize(X, p, idx, interactions.length, w, this.m.correlations)
    if (!d) return false
    this.data = d
    if (interactions.length) {
      for (let a = 0; a < p; a++) for (let b = 0; b < p; b++) this.S1[a * p + b] = d.S[a * d.width + b]
      if (!this.first.run(this.S1)) return false
      if (!appendInteractions(d, p, interactions, this.first)) return false
    }
    return this.full.run(d.S)
  }

  /** Desvio-padrão do escore: 1, exceto nas interações, que o seminr mantém sem padronizar. */
  scoreSd(k: number): number {
    return k < this.m.measured ? 1 : this.data.sd[this.m.p + k - this.m.measured]
  }

  /**
   * Coeficientes na escala do seminr: o termo de interação entra como produto
   * de escores padronizados, sem nova padronização.
   */
  paths(): Float64Array | null {
    const out = this.full.paths()
    if (!out) return null
    const c = this.m.full.c
    for (let k = this.m.measured; k < c; k++) {
      const s = this.scoreSd(k)
      for (let j = 0; j < c; j++) out[k * c + j] /= s
    }
    return out
  }
}

export function totalEffects(paths: Float64Array, c: number): Float64Array {
  const out = Float64Array.from(paths)
  let step = Float64Array.from(paths)
  for (let depth = 1; depth < c; depth++) {
    const next = new Float64Array(c * c)
    let any = false
    for (let a = 0; a < c; a++)
      for (let k = 0; k < c; k++) {
        const v = step[a * c + k]
        if (v !== 0) for (let b = 0; b < c; b++) if (paths[k * c + b] !== 0) {
          next[a * c + b] += v * paths[k * c + b]
          any = true
        }
      }
    if (!any) break
    for (let i = 0; i < out.length; i++) out[i] += next[i]
    step = next
  }
  return out
}

/** Médias do HTMT: aritméticas, ou geométricas no HTMT2. */
const average = (geometric: boolean) => ({
  put: geometric ? (v: number) => Math.log(Math.abs(v)) : (v: number) => Math.abs(v),
  end: geometric ? (s: number, n: number) => Math.exp(s / n) : (s: number, n: number) => s / n,
})

/** HTMT ou HTMT2 (triângulo superior) entre constructos medidos. */
export function htmt(S: Float64Array, width: number, items: Int32Array[], measured: number, out: Float64Array, geometric = false): void {
  const { put, end } = average(geometric)
  const mono = new Float64Array(measured)
  for (let k = 0; k < measured; k++) {
    const I = items[k]
    if (I.length < 2) {
      mono[k] = 1
      continue
    }
    let s = 0
    for (let a = 0; a < I.length; a++) for (let b = a + 1; b < I.length; b++) s += put(S[I[a] * width + I[b]])
    mono[k] = end(s, (I.length * (I.length - 1)) / 2)
  }
  for (let a = 0; a < measured; a++)
    for (let b = a + 1; b < measured; b++) {
      let s = 0
      for (const i of items[a]) for (const j of items[b]) s += put(S[i * width + j])
      out[a * measured + b] = end(s, items[a].length * items[b].length) / Math.sqrt(mono[a] * mono[b])
    }
}
