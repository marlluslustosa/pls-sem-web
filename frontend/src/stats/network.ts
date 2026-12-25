import { isingFit } from '../core/ising.ts'
import { ModelError } from '../core/model.ts'
import { ebicGlasso, influence, pathCentrality, predictability, strength, walktrap } from '../core/network.ts'
import { polychoricMatrix } from '../core/polychoric.ts'
import { RRandom } from '../core/rng.ts'
import { correlations } from './factor.ts'
import { ranks } from './ranks.ts'
import { complete, type Asked, type DataCompute, type DataOptions } from './types.ts'

export interface NetworkOptions extends DataOptions {
  method: 'pearson' | 'spearman' | 'polychoric'
  /** Quanta certeza exigir de uma ligação para desenhá-la. */
  search: 'usual' | 'strict' | 'explore'
  samples: number; seed: number
  /** Constructo de cada pergunta, quando há um modelo desenhado. */
  blocks?: Record<string, string>
}
export interface Edge { a: number; b: number; v: number; low: number; high: number; /** Parte das reamostragens em que a ligação apareceu. */ kept: number }
export interface Net {
  items: string[]; n: number; excluded: number
  /** `ising` quando todas as respostas têm só dois valores. */
  kind: 'pearson' | 'spearman' | 'polychoric' | 'ising'
  search: NetworkOptions['search']
  samples: number; failed: number
  lambda?: number; dense?: boolean
  edges: Edge[]
  strength: number[]; influence: number[]; closeness: number[]; betweenness: number[]
  /** Só nas redes de correlações parciais. */
  r2?: number[]
  /** Nós que não se distinguem do mais forte. */
  tied: number[]
  /** Retirada de casos: maior parte que se pode tirar com correlação acima de 0,7 em 95% das vezes. */
  cs: { strength: number; influence: number; edges: number }
  drops: { drop: number; strength: number; influence: number; edges: number }[]
  groups: number[]; modularity: number; stable: number[]
  /** Quantas vezes cada número de comunidades apareceu. */
  counts: { k: number; share: number }[]
  blocks?: string[]
  place: [number, number][]
}
export const LEVELS = Array.from({ length: 10 }, (_, i) => 0.05 + (0.7 * i) / 9)
const GAMMA = { usual: 0.5, strict: 0.5, explore: 0 }

const binary = (X: ArrayLike<number>[]) => X.every((x) => { const s = new Set<number>(); for (let i = 0; i < x.length && s.size < 3; i++) s.add(x[i]); return s.size === 2 })
interface Fit { net: Float64Array; K?: Float64Array; R?: Float64Array; lambda?: number; dense?: boolean }
/** Rede de uma amostra. Sem variação em alguma coluna, ou sem solução, devolve nulo. */
export function estimate(X: Float64Array[], kind: Net['kind'], search: NetworkOptions['search'], fine = true): Fit | null {
  const [p, n] = [X.length, X[0].length]
  if (X.some((x) => x.every((v) => v === x[0]))) return null
  if (kind === 'ising') {
    const low = X.map((x) => x.reduce((a, b) => Math.min(a, b), Infinity))
    const r = isingFit(X.map((x, j) => Float64Array.from(x, (v) => (v > low[j] ? 1 : 0))), GAMMA[search] / 2)
    if (r && search === 'strict') { const cut = Math.log((p * (p - 1)) / 2) / Math.sqrt(n); r.net.forEach((v, i) => { if (Math.abs(v) < cut) r.net[i] = 0 }) }
    return r
  }
  const { R } = correlations(kind === 'spearman' ? X.map((x) => ranks(x).r) : X)
  if (kind === 'polychoric') polychoricMatrix(Float64Array.from({ length: n * p }, (_, i) => X[i % p][Math.floor(i / p)]), R, p, p, n)
  const v = ebicGlasso(R, p, n, GAMMA[search], search === 'strict', 100, fine ? 1e-8 : 1e-5)
  return v && { ...v, R }
}
/** Colunas pedidas, só com os casos completos. */
export function take(data: ArrayLike<number | null>[], rows: number[], names: string[]) {
  if (rows.length < names.length + 10) throw new ModelError('tooFewRows', '')
  const X = data.slice(0, names.length).map((c) => Float64Array.from(rows, (r) => c[r]!))
  X.forEach((x, i) => { if (x.every((v) => v === x[0])) throw new ModelError('zeroVariance', names[i]) })
  return X
}
const kindOf = (X: Float64Array[], method: NetworkOptions['method']): Net['kind'] => (binary(X) ? 'ising' : method)
const triangle = (m: Float64Array, p: number) => { const out = new Float64Array((p * (p - 1)) / 2); let k = 0; for (let j = 0; j < p; j++) for (let i = j + 1; i < p; i++) out[k++] = m[i * p + j]; return out }
const square = (e: ArrayLike<number>, at: number, p: number) => { const m = new Float64Array(p * p); let k = at; for (let j = 0; j < p; j++) for (let i = j + 1; i < p; i++) m[i * p + j] = m[j * p + i] = e[k++]; return m }
const cor = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  const n = a.length
  let [ma, mb] = [0, 0]
  for (let i = 0; i < n; i++) { ma += a[i] / n; mb += b[i] / n }
  let [ab, aa, bb] = [0, 0, 0]
  for (let i = 0; i < n; i++) { ab += (a[i] - ma) * (b[i] - mb); aa += (a[i] - ma) ** 2; bb += (b[i] - mb) ** 2 }
  return aa && bb ? ab / Math.sqrt(aa * bb) : NaN
}
export const quantile = (sorted: ArrayLike<number>, q: number) => { const h = (sorted.length - 1) * q; const f = Math.floor(h); return sorted[f] + (h - f) * ((sorted[f + 1] ?? sorted[f]) - sorted[f]) }

/** Desenho por molas (Fruchterman e Reingold), sempre igual para a mesma rede. */
export function layout(net: Float64Array, p: number): [number, number][] {
  const P = Array.from({ length: p }, (_, i): [number, number] => [Math.cos((2 * Math.PI * i) / p), Math.sin((2 * Math.PI * i) / p)])
  let top = 0
  for (const v of net) top = Math.max(top, Math.abs(v))
  const k = 1.6 / Math.sqrt(p)
  for (let t = 0; t < 600; t++) {
    const M = P.map(() => [0, 0])
    for (let i = 0; i < p; i++) for (let j = 0; j < i; j++) {
      const [dx, dy] = [P[i][0] - P[j][0], P[i][1] - P[j][1]]
      const d = Math.max(1e-3, Math.hypot(dx, dy))
      const w = top ? Math.abs(net[i * p + j]) / top : 0
      const f = (k * k) / d - (w * d * d) / k - 0.02 * d
      M[i][0] += (dx / d) * f; M[i][1] += (dy / d) * f; M[j][0] -= (dx / d) * f; M[j][1] -= (dy / d) * f
    }
    const heat = 0.12 * (1 - t / 600)
    for (let i = 0; i < p; i++) { const d = Math.max(1e-9, Math.hypot(M[i][0], M[i][1])); const s = Math.min(d, heat) / d; P[i][0] += M[i][0] * s; P[i][1] += M[i][1] * s }
  }
  const [xs, ys] = [P.map((q) => q[0]), P.map((q) => q[1])]
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  return P.map(([x, y]) => [(x - x0) / (x1 - x0 || 1), (y - y0) / (y1 - y0 || 1)])
}

/** Comunidades da reamostra renomeadas pelas da rede original com que mais coincidem. */
function matched(groups: number[], original: number[]): number[] {
  const used = new Set<number>()
  const name = new Map<number, number>()
  const pairs = new Map<string, number>()
  groups.forEach((g, i) => pairs.set(`${g},${original[i]}`, (pairs.get(`${g},${original[i]}`) ?? 0) + 1))
  for (const [key] of [...pairs].sort((a, b) => b[1] - a[1])) { const [g, o] = key.split(',').map(Number); if (!name.has(g) && !used.has(o)) { name.set(g, o); used.add(o) } }
  return groups.map((g) => name.get(g) ?? -1)
}

export const network = {
  total: (o) => 2 * o.samples,
  chunk(_spec, data, o, from, to) {
    const X = take(data, complete(data), o.variables.map((v) => v.name))
    const [p, n] = [X.length, X[0].length]
    const kind = kindOf(X, o.method)
    const width = (p * (p - 1)) / 2
    const out = new Float64Array((to - from + 1) * width).fill(NaN)
    for (let s = from - 1; s < to; s++) {
      const random = new RRandom(o.seed + 7919 * s)
      // A primeira metade reamostra os casos; a segunda retira parte deles.
      const at = s < o.samples ? Int32Array.from({ length: n }, () => random.index(n)) : random.permutation(n).slice(0, Math.round((1 - LEVELS[s % LEVELS.length]) * n))
      const r = estimate(X.map((x) => Float64Array.from(at, (i) => x[i])), kind, o.search, false)
      if (r) out.set(triangle(r.net, p), (s - from + 1) * width)
    }
    return out
  },
  finish(_spec, data, o: Asked<NetworkOptions>, rows): Net {
    const items = o.variables.map((v) => v.name)
    const p = items.length
    if (p < 3) throw new ModelError('variables', 'faltam variáveis')
    const at = complete(data)
    const X = take(data, at, items)
    const kind = kindOf(X, o.method)
    const main = estimate(X, kind, o.search)
    if (!main) throw new ModelError('singular', 'sem solução')
    const { net } = main
    const own = triangle(net, p)
    const width = own.length
    const [force, reach] = [strength(net, p), influence(net, p)]
    const path = pathCentrality(net, p)
    const { groups, modularity } = walktrap(net, p)
    const good = Array.from({ length: o.samples }, (_, s) => s).filter((s) => Number.isFinite(rows[s * width]))
    const forces = good.map((s) => { const m = square(rows, s * width, p); return { force: strength(m, p), groups: walktrap(m, p).groups } })
    const edges: Edge[] = []
    let k = 0
    for (let a = 0; a < p; a++) for (let b = a + 1; b < p; b++, k++) {
      const v = Float64Array.from(good, (s) => rows[s * width + k]).sort()
      edges.push({ a, b, v: own[k], low: v.length ? quantile(v, 0.025) : NaN, high: v.length ? quantile(v, 0.975) : NaN, kept: v.length ? v.reduce((s, x) => s + (x ? 1 : 0), 0) / v.length : NaN })
    }
    const top = force.indexOf(Math.max(...force))
    const tied = force.map((_, i) => i).filter((i) => {
      if (i === top || !forces.length) return false
      const d = Float64Array.from(forces, (f) => f.force[top] - f.force[i]).sort()
      return quantile(d, 0.025) <= 0
    })
    const drops = LEVELS.map((drop, l) => {
      const some = Array.from({ length: o.samples }, (_, s) => o.samples + s).filter((s) => s % LEVELS.length === l && Number.isFinite(rows[s * width])).map((s) => {
        const m = square(rows, s * width, p)
        return { strength: cor(strength(m, p), force), influence: cor(influence(m, p), reach), edges: cor(rows.subarray(s * width, (s + 1) * width), own) }
      })
      const sum = (key: 'strength' | 'influence' | 'edges') => { const v = some.map((x) => x[key]).filter(Number.isFinite); return { mean: v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN, pass: some.length ? v.filter((x) => x > 0.7).length / some.length > 0.95 : false } }
      return { drop, strength: sum('strength'), influence: sum('influence'), edges: sum('edges') }
    })
    const cs = (key: 'strength' | 'influence' | 'edges') => Math.max(0, ...drops.filter((d) => d[key].pass).map((d) => d.drop))
    const names = forces.map((f) => matched(f.groups, groups))
    const sizes = new Map<number, number>()
    for (const f of forces) { const c = new Set(f.groups).size; sizes.set(c, (sizes.get(c) ?? 0) + 1) }
    const blocks = o.blocks && items.every((i) => o.blocks![i]) ? items.map((i) => o.blocks![i]) : undefined
    return {
      items, n: at.length, excluded: data[0].length - at.length, kind, search: o.search, samples: o.samples, failed: o.samples - good.length,
      ...(main.lambda === undefined ? {} : { lambda: main.lambda, dense: main.dense }), edges, strength: force, influence: reach, ...path,
      ...(main.K && main.R ? { r2: predictability(main.K, main.R, p) } : {}), tied,
      cs: { strength: cs('strength'), influence: cs('influence'), edges: cs('edges') }, drops: drops.map((d) => ({ drop: d.drop, strength: d.strength.mean, influence: d.influence.mean, edges: d.edges.mean })),
      groups, modularity, stable: items.map((_, i) => (names.length ? names.filter((g) => g[i] === groups[i]).length / names.length : NaN)),
      counts: [...sizes].map(([c, v]) => ({ k: c, share: v / forces.length })).sort((a, b) => b.share - a.share), ...(blocks ? { blocks } : {}), place: layout(net, p),
    }
  },
} satisfies DataCompute<NetworkOptions, Net>

// ------------------------------------------------------------------ comparação de duas redes
export interface TwoNets {
  items: string[]; group: string; levels: [string, string]; sizes: [number, number]; excluded: number
  kind: Net['kind']; search: NetworkOptions['search']; samples: number; failed: number
  edges: { a: number; b: number; first: number; second: number; p: number }[]
  strength: [number[], number[]]
  /** Maior diferença entre duas ligações iguais, e se é maior que a do acaso. */
  structure: { value: number; p: number }
  /** Soma de todas as ligações de cada rede. */
  overall: { first: number; second: number; value: number; p: number }
  place: [number, number][]
}
function split(data: ArrayLike<number | null>[], o: Asked<NetworkOptions>) {
  const items = o.variables.filter((v) => v.role === 'items').map((v) => v.name)
  const at = complete(data as never)
  const X = take(data, at, items)
  const g = at.map((r) => data[items.length][r]!)
  const seen = [...new Set(g)].sort((a, b) => a - b)
  if (seen.length !== 2) throw new ModelError('smallGroup', o.variables[items.length].name)
  const sides = seen.map((s) => g.flatMap((v, i) => (v === s ? [i] : [])))
  if (Math.min(...sides.map((s) => s.length)) < items.length + 10) throw new ModelError('smallGroup', o.variables[items.length].name)
  return { items, at, X, seen, sides, kind: kindOf(X, o.method) }
}
const pick = (X: Float64Array[], at: ArrayLike<number>) => X.map((x) => Float64Array.from(at, (i) => x[i]))
export const networks = {
  total: (o) => o.samples,
  chunk(_spec, data, o, from, to) {
    const { X, sides, kind, items } = split(data, o)
    const p = items.length
    const width = (p * (p - 1)) / 2 + 1
    const out = new Float64Array((to - from + 1) * width).fill(NaN)
    const n = X[0].length
    for (let s = from - 1; s < to; s++) {
      const mix = new RRandom(o.seed + 7919 * s).permutation(n)
      const [a, b] = [mix.slice(0, sides[0].length), mix.slice(sides[0].length)].map((v) => estimate(pick(X, v), kind, o.search, false))
      if (!a || !b) continue
      const [ea, eb] = [triangle(a.net, p), triangle(b.net, p)]
      const at = (s - from + 1) * width
      out[at] = ea.reduce((t, v) => t + Math.abs(v), 0) - eb.reduce((t, v) => t + Math.abs(v), 0)
      ea.forEach((v, i) => { out[at + 1 + i] = v - eb[i] })
    }
    return out
  },
  finish(_spec, data, o: Asked<NetworkOptions>, rows): TwoNets {
    const { X, sides, kind, items, seen, at } = split(data, o)
    const p = items.length
    const width = (p * (p - 1)) / 2 + 1
    const [a, b] = sides.map((s) => estimate(pick(X, s), kind, o.search))
    if (!a || !b) throw new ModelError('singular', 'sem solução')
    const [ea, eb] = [triangle(a.net, p), triangle(b.net, p)]
    const good = Array.from({ length: o.samples }, (_, s) => s).filter((s) => Number.isFinite(rows[s * width]))
    // Conta o próprio resultado, para o valor-p nunca ser zero.
    const share = (value: number, f: (at: number) => number) => (good.filter((s) => f(s * width) >= value - 1e-12).length + 1) / (good.length + 1)
    const sum = (e: Float64Array) => e.reduce((t, v) => t + Math.abs(v), 0)
    const most = ea.reduce((m, v, i) => Math.max(m, Math.abs(v - eb[i])), 0)
    const edges: TwoNets['edges'] = []
    let k = 0
    for (let i = 0; i < p; i++) for (let j = i + 1; j < p; j++, k++) { const c = k; edges.push({ a: i, b: j, first: ea[c], second: eb[c], p: share(Math.abs(ea[c] - eb[c]), (q) => Math.abs(rows[q + 1 + c])) }) }
    const g = o.variables[p]
    const name = (v: number) => g.levels?.[v] ?? String(v)
    const both = a.net.map((v, i) => (Math.abs(v) + Math.abs(b.net[i])) / 2)
    return {
      items, group: g.name, levels: [name(seen[0]), name(seen[1])], sizes: [sides[0].length, sides[1].length], excluded: data[0].length - at.length, kind, search: o.search, samples: o.samples, failed: o.samples - good.length,
      edges, strength: [strength(a.net, p), strength(b.net, p)],
      structure: { value: most, p: share(most, (q) => { let m = 0; for (let i = 1; i < width; i++) m = Math.max(m, Math.abs(rows[q + i])); return m }) },
      overall: { first: sum(ea), second: sum(eb), value: Math.abs(sum(ea) - sum(eb)), p: share(Math.abs(sum(ea) - sum(eb)), (q) => Math.abs(rows[q])) },
      place: layout(both, p),
    }
  },
} satisfies DataCompute<NetworkOptions, TwoNets>
