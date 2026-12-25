import { chiSquareUpper, fUpperTail } from '../core/distributions.ts'
import { inverse } from '../core/linalg.ts'
import { ModelError } from '../core/model.ts'
import { correlations, eigenSorted } from './factor.ts'
import { complete, type Asked, type DataCompute, type DataOptions } from './types.ts'

/** Raiz inversa de uma matriz simétrica positiva; `null` se houver colunas repetidas. */
function inverseRoot(S: Float64Array, p: number): number[][] | null {
  const { values, vectors } = eigenSorted(S, p)
  if (values[p - 1] <= 1e-10 * values[0]) return null
  return Array.from({ length: p }, (_, i) => Array.from({ length: p }, (_v, j) => vectors.reduce((s, v, k) => s + (v[i] * v[j]) / Math.sqrt(values[k]), 0)))
}
const numbers = (o: Asked<DataOptions>, role: string) => o.variables.flatMap((v, i) => (v.role === role ? [i] : []))
const signOf = (v: number[]) => (v.reduce((s, x) => s + (Math.abs(x) > Math.abs(s) ? x - s : 0), 0) < 0 ? -1 : 1)

// ------------------------------------------------------------------ o que separa os grupos
export interface Discriminant {
  group: string; levels: string[]; sizes: number[]; variables: string[]; n: number; excluded: number
  functions: { eigen: number; share: number; correlation: number; /** Coeficientes padronizados. */ coefficients: number[]; /** Correlação de cada variável com a função, dentro dos grupos. */ structure: number[]; centroids: number[]; wilks: number; stat: number; df: number; p: number }[]
  /** Linha: grupo verdadeiro. Coluna: grupo previsto por um cálculo que não viu o caso. */
  hits: number[][]
  correct: number
  /** Acerto de quem apostasse sempre no maior grupo. */
  chance: number
  plot?: { group: number; x: number; y: number }[]
}
export const discriminant = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_spec, data, o: Asked<DataOptions>): Discriminant {
    const [g] = numbers(o, 'group')
    const xs = numbers(o, 'predictors')
    if (g === undefined || !xs.length) throw new ModelError('variables', 'faltam variáveis')
    const rows = complete(data)
    const seen = [...new Set(rows.map((r) => data[g][r]!))].sort((a, b) => a - b)
    const [k, p, n] = [seen.length, xs.length, rows.length]
    if (k < 2) throw new ModelError('zeroVariance', o.variables[g].name)
    const code = rows.map((r) => seen.indexOf(data[g][r]!))
    const X = rows.map((r) => xs.map((c) => data[c][r]!))
    const size = seen.map((_, j) => code.filter((c) => c === j).length)
    if (size.some((s) => s < 2)) throw new ModelError('smallGroup', o.variables[g].name)
    if (n <= p + k) throw new ModelError('tooFewRows', '')
    const mean = seen.map((_, j) => xs.map((_c, i) => X.reduce((s, x, r) => s + (code[r] === j ? x[i] : 0), 0) / size[j]))
    const grand = xs.map((_, i) => X.reduce((s, x) => s + x[i], 0) / n)
    const [W, B] = [new Float64Array(p * p), new Float64Array(p * p)]
    X.forEach((x, r) => { const m = mean[code[r]]; for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) W[i * p + j] += (x[i] - m[i]) * (x[j] - m[j]) })
    for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) for (let c = 0; c < k; c++) B[i * p + j] += size[c] * (mean[c][i] - grand[i]) * (mean[c][j] - grand[j])
    if (xs.some((_, i) => !W[i * p + i])) throw new ModelError('zeroVariance', '')
    const H = inverseRoot(W, p)
    if (!H) throw new ModelError('singular', '')
    const M = new Float64Array(p * p)
    for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) for (let a = 0; a < p; a++) for (let b = 0; b < p; b++) M[i * p + j] += H[i][a] * B[a * p + b] * H[b][j]
    const e = eigenSorted(M, p)
    const q = Math.min(p, k - 1)
    const total = e.values.slice(0, q).reduce((a, b) => a + b, 0)
    const free = n - k
    const functions = Array.from({ length: q }, (_, f) => {
      const raw = H.map((h) => h.reduce((s, v, j) => s + v * e.vectors[f][j], 0) * Math.sqrt(free))
      const sd = xs.map((_c, i) => Math.sqrt(W[i * p + i] / free))
      const structure = xs.map((_c, i) => raw.reduce((s, v, j) => s + (v * W[i * p + j]) / free, 0) / sd[i])
      const sign = signOf(structure)
      const wilks = e.values.slice(f, q).reduce((s, v) => s / (1 + v), 1)
      const stat = -(n - 1 - (p + k) / 2) * Math.log(wilks)
      const df = (p - f) * (k - 1 - f)
      return { eigen: e.values[f], share: e.values[f] / total, correlation: Math.sqrt(e.values[f] / (1 + e.values[f])), raw: raw.map((v) => sign * v), coefficients: raw.map((v, i) => sign * v * sd[i]), structure: structure.map((v) => sign * v), centroids: mean.map((m) => sign * raw.reduce((s, v, i) => s + v * (m[i] - grand[i]), 0)), wilks, stat, df, p: chiSquareUpper(stat, df) }
    })
    // Cada caso é classificado sem participar das médias nem da variação.
    const inv = inverse(W, p)!
    const hits = seen.map(() => seen.map(() => 0))
    X.forEach((x, r) => {
      const own = code[r]
      const c = size[own] / (size[own] - 1)
      const d = x.map((v, i) => v - mean[own][i])
      const u = d.map((_, i) => d.reduce((s, v, j) => s + inv[i * p + j] * v, 0))
      const h = d.reduce((s, v, i) => s + v * u[i], 0)
      const scores = seen.map((_, j) => {
        const z = x.map((v, i) => (j === own ? c : 1) * (v - mean[j][i]))
        const Az = z.reduce((s, v, i) => s + v * z.reduce((t, w, l) => t + inv[i * p + l] * w, 0), 0)
        const uz = z.reduce((s, v, i) => s + v * u[i], 0)
        return Math.log(size[j] / n) - ((n - 1 - k) / 2) * (Az + (c * uz * uz) / Math.max(1e-300, 1 - c * h))
      })
      hits[own][scores.indexOf(Math.max(...scores))]++
    })
    return {
      group: o.variables[g].name, levels: seen.map((v) => o.variables[g].levels?.[v] ?? String(v)), sizes: size, variables: xs.map((i) => o.variables[i].name), n, excluded: data[0].length - n,
      functions: functions.map(({ raw: _raw, ...f }) => f), hits, correct: hits.reduce((s, h, i) => s + h[i], 0) / n, chance: Math.max(...size) / n,
      ...(q > 1 ? { plot: X.slice(0, 1500).map((x, r) => { const at = (f: number) => functions[f].raw.reduce((s, v, i) => s + v * (x[i] - grand[i]), 0); return { group: code[r], x: at(0), y: at(1) } }) } : {}),
    }
  },
} satisfies DataCompute<DataOptions, Discriminant>

// ------------------------------------------------------------------ dois conjuntos de variáveis
export interface Canonical {
  first: string[]; second: string[]; n: number; excluded: number
  pairs: { r: number; wilks: number; f: number; df1: number; df2: number; p: number; /** Correlação de cada variável com a combinação do seu conjunto. */ first: number[]; second: number[] }[]
  /** Quanto da variação de cada conjunto o outro explica. */
  redundancy: { first: number; second: number }
}
export const canonical = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_spec, data, o: Asked<DataOptions>): Canonical {
    const [A, B] = [numbers(o, 'first'), numbers(o, 'second')]
    if (!A.length || !B.length) throw new ModelError('variables', 'faltam variáveis')
    const rows = complete(data)
    const [p, q, n] = [A.length, B.length, rows.length]
    if (n < p + q + 3) throw new ModelError('tooFewRows', '')
    const X = [...A, ...B].map((c) => Float64Array.from(rows, (r) => data[c][r]!))
    if (X.some((x) => x.every((v) => v === x[0]))) throw new ModelError('zeroVariance', '')
    const { R } = correlations(X)
    const m = p + q
    const part = (a: number, na: number, b: number, nb: number) => Float64Array.from({ length: na * nb }, (_, i) => R[(a + Math.floor(i / nb)) * m + b + (i % nb)])
    const [Ha, Hb] = [inverseRoot(part(0, p, 0, p), p), inverseRoot(part(p, q, p, q), q)]
    if (!Ha || !Hb) throw new ModelError('singular', '')
    // K = Rxx^-½ Rxy Ryy^-½; os pares vêm dos valores singulares dela.
    const K = Ha.map((h) => Hb.map((g) => h.reduce((s, v, i) => s + v * g.reduce((t, w, j) => t + R[i * m + p + j] * w, 0), 0)))
    const KK = Float64Array.from({ length: p * p }, (_, i) => K[Math.floor(i / p)].reduce((s, v, j) => s + v * K[i % p][j], 0))
    const e = eigenSorted(KK, p)
    const s = Math.min(p, q)
    const roots = e.values.slice(0, s).map((v) => Math.sqrt(Math.max(0, Math.min(1, v))))
    const pairs = roots.map((r, f) => {
      const u = e.vectors[f]
      const v = Hb.map((_, j) => K.reduce((t, x, i) => t + x[j] * u[i], 0) / (r || 1))
      const [a, b] = [Ha.map((h) => h.reduce((t, x, i) => t + x * u[i], 0)), Hb.map((h) => h.reduce((t, x, i) => t + x * v[i], 0))]
      const own = (at: number, size: number, w: number[]) => Array.from({ length: size }, (_, i) => w.reduce((t, x, j) => t + x * R[(at + i) * m + at + j], 0))
      const [la, lb] = [own(0, p, a), own(p, q, b)]
      const sign = signOf(la)
      const wilks = roots.slice(f).reduce((t, x) => t * (1 - x * x), 1)
      const [pp, qq] = [p - f, q - f]
      const c = pp * pp + qq * qq - 5 > 0 ? Math.sqrt((pp * pp * qq * qq - 4) / (pp * pp + qq * qq - 5)) : 1
      const [df1, df2] = [pp * qq, (n - 1.5 - (p + q) / 2) * c - (pp * qq) / 2 + 1]
      const w = wilks ** (1 / c)
      const stat = ((1 - w) / w) * (df2 / df1)
      return { r, wilks, f: stat, df1, df2, p: fUpperTail(stat, df1, df2), first: la.map((x) => sign * x), second: lb.map((x) => sign * x) }
    })
    const share = (key: 'first' | 'second', size: number) => pairs.reduce((t, x) => t + (x[key].reduce((z, v) => z + v * v, 0) / size) * x.r * x.r, 0)
    return { first: A.map((i) => o.variables[i].name), second: B.map((i) => o.variables[i].name), n, excluded: data[0].length - n, pairs, redundancy: { first: share('first', p), second: share('second', q) } }
  },
} satisfies DataCompute<DataOptions, Canonical>
