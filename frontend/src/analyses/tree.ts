import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { fUpperTail } from '../core/distributions.ts'
import { solve } from '../core/linalg.ts'
import { ModelError } from '../core/model.ts'
import { innerModel, runsOf, usedRows, type Descriptor } from './scores.ts'

export interface TreeOptions {
  /** Níveis de divisão. */
  depth: number
  /** Menor grupo aceito. */
  least: number
  columns?: Descriptor[]
}
export interface Split {
  column: string
  /** Grupos da coluna que vão para cada lado. */
  sides: [string[], string[]]
  n: [number, number]
  f: number
  /** Sem correção. */
  p: number
  /** Corrigido pelo número de divisões testadas. */
  adjusted: number
}
export interface Tree {
  n: number
  depth: number
  least: number
  /** Divisões feitas. `path` lista as condições que levam até ela. */
  splits: (Split & { path: string[]; tested: number; arrow: { index: number; f: number; p: number } })[]
  /** Melhor divisão de cada coluna na amostra inteira, da que mais separa à que menos. */
  candidates: Split[]
  whole: { n: number; r2: number[]; paths: number[] }
  segments: { name: string; n: number; r2: number[]; paths: number[] }[]
  paths: [string, string][]
  targets: string[]
  runs: [number, number][]
  minimum: number
  plain?: boolean
  dropped: boolean
}

/** Somas e produtos de uma equação: intercepto, origens e destino. */
type Cross = Float64Array
/** Soma dos quadrados dos resíduos. */
function rss(M: Cross, q: number): number {
  const k = q - 1
  const A = new Float64Array(k * k)
  const b = new Float64Array(k)
  for (let i = 0; i < k; i++) {
    b[i] = M[i * q + k]
    for (let j = 0; j < k; j++) A[i * k + j] = M[i * q + j]
  }
  const x = solve(A, b, k)
  return x ? b.reduce((s, v, i) => s - v * x[i], M[k * q + k]) : NaN
}
/** Os dois grupos com o coeficiente `at` em comum. */
function tied(a: Cross, b: Cross, q: number, at: number): number {
  const k = q - 1
  const w = 2 * k - 1
  const place = (g: number, i: number) => (g === 0 || i === at ? i : k + (i > at ? i - 1 : i))
  const N = new Float64Array((w + 1) * (w + 1))
  ;[a, b].forEach((M, g) => {
    for (let i = 0; i < q; i++) for (let j = 0; j < q; j++) N[(i === k ? w : place(g, i)) * (w + 1) + (j === k ? w : place(g, j))] += M[i * q + j]
  })
  return rss(N, w + 1)
}

interface Node {
  rows: number[]
  path: string[]
}
/** Divisões possíveis dos grupos em dois lados: na ordem, se houver ordem; senão, todas. */
function cuts(names: string[]): boolean[][] {
  const k = names.length
  if (names.every((v) => v.trim() !== '' && Number.isFinite(Number(v)))) return Array.from({ length: k - 1 }, (_, c) => names.map((_, i) => i > c))
  return Array.from({ length: 2 ** (k - 1) - 1 }, (_, m) => names.map((_, i) => i > 0 && !((m >> (i - 1)) & 1)))
}

function fitNode(spec: EngineSpec, data: EngineData, rows: number[]) {
  try {
    return innerModel(spec, data.map((c) => rows.map((r) => c[r])))
  } catch (e) {
    if (e instanceof ModelError) return null
    throw e
  }
}
type Fitted = NonNullable<ReturnType<typeof fitNode>>

function search(m: Fitted, node: Node, columns: Descriptor[], least: number) {
  const eqs = m.equations.map((e) => ({ q: e.from.length + 2, v: [new Float64Array(m.n).fill(1), ...e.from.map((id) => m.score.get(id)!), m.score.get(e.to)!] }))
  const K = eqs.reduce((s, e) => s + e.q - 1, 0)
  let tested = 0
  const found: (Split & { left: boolean[]; groups: [Cross[], Cross[]]; at: Descriptor })[] = []
  for (const c of columns) {
    // Só os grupos presentes neste ramo.
    const present = c.names.map((_, i) => i).filter((i) => node.rows.some((r) => c.member[r] === i + 1))
    if (present.length < 2) continue
    const count = present.map(() => 0)
    const sums = present.map(() => eqs.map((e) => new Float64Array(e.q * e.q)))
    node.rows.forEach((r, i) => {
      const g = present.indexOf(c.member[r] - 1)
      if (g < 0) return
      count[g]++
      eqs.forEach((e, k) => { for (let a = 0; a < e.q; a++) for (let b = 0; b < e.q; b++) sums[g][k][a * e.q + b] += e.v[a][i] * e.v[b][i] })
    })
    const add = (pick: boolean[]) => eqs.map((e, k) => sums.reduce((s, x, g) => { if (pick[g]) for (let i = 0; i < s.length; i++) s[i] += x[k][i]; return s }, new Float64Array(e.q * e.q)))
    const total = add(present.map(() => true)).reduce((s, M, k) => s + rss(M, eqs[k].q), 0)
    const n = count.reduce((a, b) => a + b, 0)
    let best: (typeof found)[number] | null = null
    for (const right of cuts(present.map((i) => c.names[i]))) {
      const left = right.map((v) => !v)
      const nl = count.reduce((s, v, g) => s + (left[g] ? v : 0), 0)
      if (nl < least || n - nl < least) continue
      const groups: [Cross[], Cross[]] = [add(left), add(right)]
      const inside = groups.reduce((s, x) => s + x.reduce((a, M, k) => a + rss(M, eqs[k].q), 0), 0)
      const df = n * eqs.length - 2 * K
      const f = (total - inside) / K / (inside / df)
      if (!Number.isFinite(f)) continue
      tested++
      if (!best || f > best.f) {
        const names = (side: boolean[]) => present.filter((_, g) => side[g]).map((i) => c.names[i])
        best = { column: c.column, sides: [names(left), names(right)], n: [nl, n - nl], f, p: fUpperTail(f, K, df), adjusted: 1, left: present.reduce((a, i, g) => { a[i] = left[g]; return a }, [] as boolean[]), groups, at: c }
      }
    }
    if (best) found.push(best)
  }
  found.forEach((b) => (b.adjusted = Math.min(1, b.p * tested)))
  found.sort((a, b) => b.f - a.f)
  return { found, tested, eqs, K }
}
const bare = ({ column, sides, n, f, p, adjusted }: Split): Split => ({ column, sides, n, f, p, adjusted })

function result(m: Fitted): { n: number; r2: number[]; paths: number[] } {
  const out = { n: m.n, r2: [] as number[], paths: [] as number[] }
  for (const e of m.equations) {
    const X = e.from.map((id) => m.score.get(id)!)
    const y = m.score.get(e.to)!
    const dot = (a: Float64Array, b: Float64Array) => a.reduce((s, v, i) => s + v * b[i], 0)
    const b = X.map((x) => dot(x, y))
    const x = solve(X.flatMap((u) => X.map((v) => dot(u, v))), b, X.length)!
    out.paths.push(...x)
    out.r2.push(b.reduce((s, v, i) => s + v * x[i], 0) / dot(y, y))
  }
  return out
}

/** Árvore de grupos (PATHMOX, Lamberti, Aluja e Sanchez, 2016). Não há sorteio: uma só linha de trabalho. */
export const tree = {
  total: (_: TreeOptions) => 1,
  chunk: () => new Float64Array(1),
  finish(full: EngineSpec, data: EngineData, o: TreeOptions): Tree {
    const terms = new Set(full.interactions.map((i) => i.id))
    const spec: EngineSpec = { ...full, interactions: [], paths: full.paths.filter(([a]) => !terms.has(a)) }
    const used = usedRows(spec, data)
    const first = fitNode(spec, data, used)
    if (!first) throw new ModelError('singular', 'o modelo não tem solução')
    const least = Math.max(o.least, ...first.equations.map((e) => e.from.length + 3))
    const pairs = first.equations.flatMap((e) => e.from.map((a): [string, string] => [a, e.to]))
    const splits: Tree['splits'] = []
    const ends: (Node & { m: Fitted })[] = []
    let candidates: Split[] = []
    const visit = (node: Node, m: Fitted) => {
      const s = node.path.length < o.depth && node.rows.length >= 2 * least ? search(m, node, o.columns ?? [], least) : null
      if (s && !node.path.length) candidates = s.found.map(bare)
      const best = s?.found[0]
      if (!s || !best || best.adjusted > 0.05) return void ends.push({ ...node, m })
      const side = (left: boolean) => node.rows.filter((r) => { const g = best.at.member[r]; return g > 0 && best.left[g - 1] === left })
      const kids = [true, false].map((l, i) => { const rows = side(l); return { rows, path: [...node.path, `${best.column}: ${best.sides[i].join(', ')}`], m: fitNode(spec, data, rows) } })
      if (kids.some((k) => !k.m)) return void ends.push({ ...node, m })
      // Qual seta mais muda entre os dois lados.
      const inside = best.groups.reduce((a, x) => a + x.reduce((t, M, k) => t + rss(M, s.eqs[k].q), 0), 0)
      const df = (best.n[0] + best.n[1]) * s.eqs.length - 2 * s.K
      let index = 0
      let arrow = { index: 0, f: -1, p: 1 }
      s.eqs.forEach((e, k) => {
        const own = rss(best.groups[0][k], e.q) + rss(best.groups[1][k], e.q)
        for (let j = 1; j < e.q - 1; j++, index++) {
          const f = (tied(best.groups[0][k], best.groups[1][k], e.q, j) - own) / (inside / df)
          if (f > arrow.f) arrow = { index, f, p: fUpperTail(f, 1, df) }
        }
      })
      splits.push({ ...bare(best), path: node.path, tested: s.tested, arrow })
      kids.forEach((k) => visit(k, k.m!))
    }
    visit({ rows: used, path: [] }, first)
    const total = data[0].length
    const where = new Int32Array(total).fill(-1)
    ends.forEach((e, g) => e.rows.forEach((r) => (where[r] = g)))
    return {
      n: used.length, depth: o.depth, least, splits, candidates, whole: result(first),
      segments: ends.map((e) => ({ name: e.path.join(' · '), ...result(e.m) })),
      paths: pairs, targets: first.equations.map((e) => e.to),
      runs: runsOf(Array.from({ length: total }, (_, r) => r), Array.from(where), total),
      minimum: 10 * Math.max(...first.equations.map((e) => e.from.length)), dropped: terms.size > 0, ...(full.consistent ? { plain: true } : {}),
    }
  },
}
