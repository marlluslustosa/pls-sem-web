import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { quantile } from '../core/bootstrap.ts'
import { lowerOrder, ModelError, prepare } from '../core/model.ts'
import { RRandom } from '../core/rng.ts'

export interface CtaOptions {
  samples: number
  seed: number
}
type Quad = [number, number, number, number]
interface Tested {
  construct: string
  mode: 'A' | 'B'
  /** Constructo vizinho que emprestou itens, para completar quatro. */
  donor?: string
  borrowed: string[]
}
export interface Cta {
  samples: number
  failed: number
  seed: number
  constructs: (Tested & {
    /** Tétrades diferentes de zero, com a correção de Benjamini e Hochberg. */
    significant: number
    tetrads: { items: string[]; kind: 1 | 2 | 3; value: number; low: number; high: number; p: number; adjusted: number }[]
  })[]
  /** Constructos com itens de menos para o teste. */
  skipped: string[]
  /** Constructos de ordem superior: o teste usa as dimensões no lugar deles. */
  higher: string[]
}

const pairs = (n: number) => Array.from({ length: n }, (_, a) => Array.from({ length: n - a - 1 }, (_, k): [number, number] => [a, a + 1 + k])).flat()

/** Valor-p corrigido como em `p.adjust(method = "BH")` do R. */
export function benjaminiHochberg(p: number[]): number[] {
  const order = p.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v)
  const out = [...p]
  let last = 1
  order.forEach(({ v, i }, k) => (out[i] = last = Math.min(last, (v * p.length) / (p.length - k))))
  return out
}

/** Que constructos testar, com que itens e que tétrades precisam ser zero. */
function setup(spec: EngineSpec, data: EngineData) {
  const terms = new Set(spec.interactions.map((i) => i.id))
  const low: EngineSpec = spec.dimensions ? lowerOrder(spec) : { ...spec, interactions: [], paths: spec.paths.filter(([a]) => !terms.has(a)) }
  const m = prepare(low, data)
  const { n, p } = m
  // Médias no lugar dos ausentes e escala fixa: só a unidade das tétrades muda, não o teste.
  const Z = new Float64Array(n * p)
  for (let j = 0; j < p; j++) {
    const v = Array.from({ length: n }, (_, i) => m.X[i * p + j])
    const known = v.filter((x) => !Number.isNaN(x))
    const mean = known.reduce((a, b) => a + b, 0) / known.length
    const filled = v.map((x) => (Number.isNaN(x) ? 0 : x - mean))
    const sd = Math.sqrt(filled.reduce((a, b) => a + b * b, 0) / (n - 1))
    if (!(sd > 0)) throw new ModelError('zeroVariance', 'indicador sem variância')
    filled.forEach((x, i) => (Z[i * p + j] = x / sd))
  }
  const items = low.constructs.flatMap((c) => c.items)
  const at = new Map(items.map((x, i) => [x, i]))
  const tested: (Tested & { quads: { q: Quad; kind: 1 | 2 | 3 }[] })[] = []
  const skipped: string[] = []
  for (const c of low.constructs) {
    const own = c.items.map((x) => at.get(x)!)
    const all = (I: number[]) => {
      const quads: { q: Quad; kind: 1 | 2 | 3 }[] = []
      for (let a = 0; a < I.length; a++) for (let b = a + 1; b < I.length; b++) for (let d = b + 1; d < I.length; d++) for (let e = d + 1; e < I.length; e++)
        for (const kind of [1, 2] as const) quads.push({ q: [I[a], I[b], I[d], I[e]], kind })
      return quads
    }
    if (own.length >= 4) { tested.push({ construct: c.id, mode: c.mode, borrowed: [], quads: all(own) }); continue }
    // Com dois ou três itens, completam-se quatro com os de um constructo ligado a este.
    const near = [...new Set([...low.paths.filter(([a]) => a === c.id).map(([, b]) => b), ...low.paths.filter(([, b]) => b === c.id).map(([a]) => a)])].map((id) => low.constructs.find((d) => d.id === id)!)
    const fits = c.mode === 'A' && own.length >= 2 ? near.filter((d) => d.items.length >= 4 - own.length && (own.length === 2 || d.mode === 'A' || d.items.length === 1)) : []
    const donor = fits.reduce<(typeof fits)[number] | undefined>((best, d) => (!best || d.items.length > best.items.length ? d : best), undefined)
    if (!donor) { skipped.push(c.id); continue }
    const borrowed = donor.items.slice(0, 4 - own.length)
    const guest = borrowed.map((x) => at.get(x)!)
    tested.push({
      construct: c.id, mode: c.mode, donor: donor.id, borrowed,
      quads: own.length === 3 ? all([...own, ...guest]) : [{ q: [own[0], own[1], guest[0], guest[1]], kind: 3 }],
    })
  }
  const higher = spec.dimensions ? spec.constructs.filter((c) => spec.dimensions!.some((d) => d.id === c.items[0])).map((c) => c.id) : []
  return { n, p, Z, items, tested, skipped, higher, width: Math.max(1, tested.reduce((s, x) => s + x.quads.length, 0)) }
}
type Setup = ReturnType<typeof setup>

function tetrads(s: Setup, rows: Int32Array | null, out: Float64Array, offset: number) {
  const { n, p, Z } = s
  const S = new Float64Array(p * p)
  const mean = new Float64Array(p)
  for (let r = 0; r < n; r++) for (let j = 0; j < p; j++) mean[j] += Z[(rows ? rows[r] : r) * p + j] / n
  const need = new Set(s.tested.flatMap((x) => x.quads.flatMap(({ q }) => pairs(4).map(([a, b]) => q[a] * p + q[b]))))
  for (const k of need) {
    const [a, b] = [Math.floor(k / p), k % p]
    let sum = 0
    for (let r = 0; r < n; r++) {
      const i = (rows ? rows[r] : r) * p
      sum += (Z[i + a] - mean[a]) * (Z[i + b] - mean[b])
    }
    S[a * p + b] = S[b * p + a] = sum / (n - 1)
  }
  const c = (a: number, b: number) => S[a * p + b]
  let k = offset
  for (const x of s.tested)
    for (const { q: [g, h, i, j], kind } of x.quads)
      out[k++] = kind === 1 ? c(g, h) * c(i, j) - c(g, i) * c(h, j) : kind === 2 ? c(g, h) * c(i, j) - c(g, j) * c(h, i) : c(g, i) * c(h, j) - c(g, j) * c(h, i)
}

/**
 * Análise confirmatória de tétrades (Bollen e Ting, 2000; Gudergan et al., 2008).
 * Se os itens refletem uma só causa comum, certas diferenças de produtos de
 * covariâncias são zero; aqui se testa isso por bootstrapping.
 */
export const cta = {
  total: (o: CtaOptions) => o.samples,
  chunk(spec: EngineSpec, data: EngineData, o: CtaOptions, from: number, to: number): Float64Array {
    const s = setup(spec, data)
    const out = new Float64Array((to - from + 1) * s.width).fill(NaN)
    const rng = new RRandom(0)
    const idx = new Int32Array(s.n)
    for (let i = from; i <= to; i++) {
      rng.seed(o.seed + i)
      rng.withReplacement(s.n, idx)
      tetrads(s, idx, out, (i - from) * s.width)
    }
    return out
  },
  finish(spec: EngineSpec, data: EngineData, o: CtaOptions, rows: Float64Array): Cta {
    const s = setup(spec, data)
    const original = new Float64Array(s.width)
    tetrads(s, null, original, 0)
    const total = rows.length / s.width
    let k = 0
    const constructs = s.tested.map(({ quads, ...x }) => {
      const list = quads.map(({ q, kind }) => {
        const v = Float64Array.from({ length: total }, (_, i) => rows[i * s.width + k]).sort()
        const value = original[k++]
        const above = v.filter((z) => z >= 0).length / total
        const below = v.filter((z) => z <= 0).length / total
        return { items: q.map((i) => s.items[i]), kind, value, low: quantile(v, 0.025), high: quantile(v, 0.975), p: Math.min(1, 2 * Math.min(above, below)), adjusted: 1 }
      })
      benjaminiHochberg(list.map((y) => y.p)).forEach((p, i) => (list[i].adjusted = p))
      return { ...x, tetrads: list, significant: list.filter((y) => y.adjusted <= 0.05).length }
    })
    return { samples: total, failed: 0, seed: o.seed, constructs, skipped: s.skipped, higher: s.higher }
  },
}
