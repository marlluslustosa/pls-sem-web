import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { summarize, type BootstrapStat } from '../core/bootstrap.ts'
import { normalCdf, normalQuantile } from '../core/distributions.ts'
import { solve } from '../core/linalg.ts'
import { RRandom } from '../core/rng.ts'
import { innerModel } from './scores.ts'

export interface CopulaOptions {
  samples: number
  seed: number
}
/** Se a amostra e a forma da origem dão força ao teste (Becker, Proksch e Ringle, 2022). */
export type Power = 'enough' | 'weak' | 'categories'
interface Tested {
  from: string
  to: string
  original: number
  corrected: BootstrapStat
  term: BootstrapStat
}
export interface Copula {
  samples: number
  failed: number
  seed: number
  n: number
  sources: { id: string; skewness: number; andersonDarling: number; values: number; power: Power }[]
  /** Uma cópula por vez. */
  single: Tested[]
  /** Todas as cópulas da mesma equação juntas, quando há mais de uma origem. */
  joint: Tested[]
  /** Teste de Hausman, com os antecedentes indiretos como instrumentos. */
  hausman?: (Tested & { instruments: string[]; strength: number })[]
  skipped: string[]
  plain?: boolean
}

/** Termo da cópula, com a função acumulada ajustada de Liengaard et al. (2025). */
export function copulaTerm(v: Float64Array): Float64Array {
  const n = v.length
  const order = Int32Array.from({ length: n }, (_, i) => i).sort((a, b) => v[a] - v[b])
  const out = new Float64Array(n)
  for (let i = 0; i < n;) {
    let j = i
    while (j < n && Math.abs(v[order[j]] - v[order[i]]) < 1e-9) j++
    const q = normalQuantile(1 / (2 * n) + (((n - 1) / n) * j) / n)
    for (; i < j; i++) out[order[i]] = q
  }
  return out
}
export function shape(v: Float64Array): { skewness: number; andersonDarling: number; values: number } {
  const n = v.length
  const mean = v.reduce((a, b) => a + b, 0) / n
  const m = (k: number) => v.reduce((a, b) => a + (b - mean) ** k, 0) / n
  const sd = Math.sqrt((m(2) * n) / (n - 1))
  const z = Float64Array.from(v, (x) => (x - mean) / sd).sort()
  let s = 0
  for (let i = 0; i < n; i++) s += (2 * i + 1) * (Math.log(normalCdf(z[i])) + Math.log(normalCdf(-z[n - 1 - i])))
  return { skewness: m(3) / m(2) ** 1.5, andersonDarling: -n - s / n, values: new Set(Array.from(v, (x) => x.toFixed(8))).size }
}
export function powerOf(n: number, s: ReturnType<typeof shape>): Power {
  if (s.values < 10) return 'categories'
  const skew = Math.abs(s.skewness)
  // 0,752 é o limite de 5% do teste de Anderson-Darling, com média e variância estimadas.
  const odd = s.andersonDarling * (1 + 0.75 / n + 2.25 / n ** 2) > 0.752
  return odd && (n > 2000 || (n > 1000 && skew > 0.774) || (n >= 400 && skew >= 1.932)) ? 'enough' : 'weak'
}

/** Mínimos quadrados com intercepto; devolve os coeficientes sem ele. */
function regress(y: Float64Array, X: Float64Array[], rows: Int32Array): Float64Array | null {
  const k = X.length + 1
  const A = new Float64Array(k * k)
  const b = new Float64Array(k)
  const line = new Float64Array(k)
  line[0] = 1
  for (let q = 0; q < rows.length; q++) {
    for (let j = 1; j < k; j++) line[j] = X[j - 1][q]
    for (let i = 0; i < k; i++) {
      b[i] += line[i] * y[q]
      for (let j = i; j < k; j++) A[i * k + j] += line[i] * line[j]
    }
  }
  for (let i = 0; i < k; i++) for (let j = 0; j < i; j++) A[i * k + j] = A[j * k + i]
  return solve(A, b, k)?.subarray(1) ?? null
}

/** As regressões a fazer: uma cópula por vez e, havendo mais de uma origem, todas juntas. */
function setup(spec: EngineSpec, data: EngineData) {
  const inner = innerModel(spec, data)
  const terms = new Set(spec.interactions.map((i) => i.id))
  const sources = [...new Set(spec.paths.map(([a]) => a))].filter((id) => !terms.has(id))
  const forms = new Map(sources.map((id) => [id, shape(inner.score.get(id)!)]))
  const fine = sources.filter((id) => forms.get(id)!.values > 2)
  const single: { to: string; from: string[]; with: string[] }[] = []
  const joint: typeof single = []
  for (const e of inner.equations) {
    const own = e.from.filter((id) => fine.includes(id))
    single.push(...own.map((id) => ({ ...e, with: [id] })))
    if (own.length > 1) joint.push({ ...e, with: own })
  }
  const models = [...single, ...joint]
  const targets = new Set(spec.paths.map(([, b]) => b))
  const above = (id: string, seen = new Set<string>()): Set<string> => {
    for (const [a, b] of spec.paths) if (b === id && !seen.has(a)) above(a, seen.add(a))
    return seen
  }
  // Origem que também é destino pode ser instrumentada pelos exógenos que só chegam ao destino por ela.
  const iv = inner.equations.flatMap((e) => {
    const endo = e.from.filter((id) => targets.has(id))
    if (!endo.length || e.from.some((id) => terms.has(id))) return []
    const roots = [...new Set(endo.flatMap((id) => [...above(id)]))].filter((id) => !targets.has(id) && !terms.has(id) && !e.from.includes(id))
    return roots.length >= endo.length ? [{ ...e, endo, instruments: roots, base: e.from.filter((id) => !endo.includes(id)) }] : []
  })
  const before = models.reduce((s, m) => s + 2 * m.with.length, 0)
  return { ...inner, sources, forms, models, iv, before, singles: single.length, skipped: sources.filter((id) => !fine.includes(id)), width: Math.max(1, before + iv.reduce((s, e) => s + 2 * e.endo.length, 0)) }
}
type Setup = ReturnType<typeof setup>

/** Para cada regressão: efeitos corrigidos e, em seguida, os termos das cópulas. */
function fit(s: Setup, rows: Int32Array, out: Float64Array, offset: number) {
  const pick = new Map([...s.score].map(([id, v]) => [id, Float64Array.from(rows, (r) => v[r])]))
  const term = new Map<string, Float64Array>()
  for (const id of new Set(s.models.flatMap((m) => m.with))) term.set(id, copulaTerm(pick.get(id)!))
  let k = offset
  for (const m of s.models) {
    const b = regress(pick.get(m.to)!, [...m.from.map((id) => pick.get(id)!), ...m.with.map((id) => term.get(id)!)], rows)
    m.with.forEach((id, q) => {
      out[k + q] = b?.[m.from.indexOf(id)] ?? NaN
      out[k + m.with.length + q] = b?.[m.from.length + q] ?? NaN
    })
    k += 2 * m.with.length
  }
  for (const e of s.iv) {
    const b = regress(pick.get(e.to)!, [...e.from, ...e.endo.map((id) => residual(pick, id, [...e.base, ...e.instruments], rows))].map((v) => (typeof v === 'string' ? pick.get(v)! : v)), rows)
    e.endo.forEach((id, q) => {
      out[k + q] = b?.[e.from.indexOf(id)] ?? NaN
      out[k + e.endo.length + q] = b?.[e.from.length + q] ?? NaN
    })
    k += 2 * e.endo.length
  }
}
/** Parte da origem que os instrumentos não explicam. */
function residual(score: Map<string, Float64Array>, id: string, by: string[], rows: Int32Array): Float64Array {
  const y = score.get(id)!
  const X = by.map((q) => score.get(q)!)
  const b = regress(y, X, rows)
  if (!b) return new Float64Array(y.length).fill(NaN)
  const out = y.map((v, i) => X.reduce((s, x, j) => s - b[j] * x[i], v))
  const mean = out.reduce((a, v) => a + v, 0) / out.length
  return out.map((v) => v - mean)
}
/** Estatística F dos instrumentos no primeiro estágio (Staiger e Stock, 1997). */
function strength(s: Setup, id: string, base: string[], instruments: string[], rows: Int32Array): number {
  const ss = (by: string[]) => residual(s.score, id, by, rows).reduce((a, v) => a + v * v, 0)
  const full = ss([...base, ...instruments])
  return (ss(base) - full) / instruments.length / (full / (s.n - base.length - instruments.length - 1))
}

/**
 * Endogeneidade por cópula gaussiana (Park e Gupta, 2012; Hult et al., 2018).
 * O termo da cópula representa o que a origem tem em comum com o erro.
 */
export const copula = {
  total: (o: CopulaOptions) => o.samples,
  chunk(spec: EngineSpec, data: EngineData, o: CopulaOptions, from: number, to: number): Float64Array {
    const s = setup(spec, data)
    const out = new Float64Array((to - from + 1) * s.width).fill(NaN)
    const rng = new RRandom(0)
    const idx = new Int32Array(s.n)
    for (let i = from; i <= to; i++) {
      rng.seed(o.seed + i)
      rng.withReplacement(s.n, idx)
      fit(s, idx, out, (i - from) * s.width)
    }
    return out
  },
  finish(spec: EngineSpec, data: EngineData, o: CopulaOptions, rows: Float64Array): Copula {
    const s = setup(spec, data)
    const all = Int32Array.from({ length: s.n }, (_, i) => i)
    const original = new Float64Array(s.width)
    fit(s, all, original, 0)
    const total = rows.length / s.width
    let failed = 0
    const stat = (k: number) => {
      const v = Float64Array.from({ length: total }, (_, i) => rows[i * s.width + k]).filter(Number.isFinite)
      failed = Math.max(failed, total - v.length)
      if (v.length < 2) throw new Error('nenhuma subamostra teve solução')
      return summarize(v, original[k], 0.05, 2)
    }
    let k = 0
    const tested = s.models.map((m) => {
      const base = regress(s.score.get(m.to)!, m.from.map((id) => s.score.get(id)!), all)!
      const list = m.with.map((id, q): Tested => ({ from: id, to: m.to, original: base[m.from.indexOf(id)], corrected: stat(k + q), term: stat(k + m.with.length + q) }))
      k += 2 * m.with.length
      return list
    })
    const hausman = s.iv.flatMap((e) => {
      const base = regress(s.score.get(e.to)!, e.from.map((id) => s.score.get(id)!), all)!
      const list = e.endo.map((id, q) => ({ from: id, to: e.to, original: base[e.from.indexOf(id)], corrected: stat(k + q), term: stat(k + e.endo.length + q), instruments: e.instruments, strength: strength(s, id, e.base, e.instruments, all) }))
      k += 2 * e.endo.length
      return list
    })
    return {
      ...(hausman.length ? { hausman } : {}),
      samples: total - failed, failed, seed: o.seed, n: s.n, skipped: s.skipped,
      sources: s.sources.map((id) => ({ id, ...s.forms.get(id)!, power: powerOf(s.n, s.forms.get(id)!) })),
      single: tested.slice(0, s.singles).flat(), joint: tested.slice(s.singles).flat(), ...(spec.consistent ? { plain: true } : {}),
    }
  },
}
