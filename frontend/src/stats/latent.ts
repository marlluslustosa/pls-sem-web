import { inverse } from '../core/linalg.ts'
import { minimize } from '../core/minimize.ts'
import { ModelError } from '../core/model.ts'
import { chiSquareUpper } from '../core/distributions.ts'
import { RRandom } from '../core/rng.ts'
import { runsOf } from '../analyses/scores.ts'
import { complete, type Asked, type DataCompute, type DataOptions } from './types.ts'

// ------------------------------------------------------------ tipos de pessoas
export interface TypesOptions extends DataOptions {
  /** Número de tipos; `auto` deixa os dados dizerem. */
  classes: string
  samples: number
  seed: number
  /** Nos números, a variação dentro de cada tipo é a mesma ou é própria. */
  spread: 'same' | 'own'
}
export const MAX_TYPES = 6
export interface Types {
  names: string[]; levels?: string[][]; n: number; excluded: number
  /** Nos números, cada tipo tem a própria variação. */
  own: boolean
  fits: { k: number; logLik: number; parameters: number; aic: number; bic: number; entropy: number | null; smallest: number }[]
  chosen: number
  /** A escolha veio do menor BIC, e não de quem pediu. */
  automatic: boolean
  /** Do maior para o menor. `means` e `gaps` nos números; `answers` nas categorias. */
  types: { share: number; n: number; means?: number[]; gaps?: number[]; answers?: number[][] }[]
  /** Certeza média de quem foi para cada tipo. */
  certainty: number[]
  /** Partidas que chegaram à mesma solução. */
  repeated: number; samples: number; seed: number
  runs: [number, number][]
}
interface Mixture { P: Float64Array; share: Float64Array; logLik: number; mean: Float64Array[]; variance: Float64Array[]; answers: Float64Array[][] }
interface Sheet { n: number; x: Float64Array[]; levels: number[] | null; overall: { mean: number; sd: number }[]; own: boolean }

function sheetOf(data: (number | null)[][], o: Asked<TypesOptions>): Sheet & { rows: number[] } {
  const rows = complete(data)
  const categorical = o.variables.every((v) => v.levels)
  if (!categorical && o.variables.some((v) => v.levels)) throw new ModelError('variables', 'só números ou só categorias')
  const x = data.map((c) => Float64Array.from(rows, (r) => c[r]!))
  const overall = x.map((c) => { const mean = c.reduce((a, b) => a + b, 0) / c.length; return { mean, sd: Math.sqrt(c.reduce((a, b) => a + (b - mean) ** 2, 0) / c.length) } })
  o.variables.forEach((v, i) => { if (!(overall[i].sd > 0)) throw new ModelError('zeroVariance', v.name) })
  if (rows.length < 30) throw new ModelError('tooFewRows', '')
  return { rows, n: rows.length, x, levels: categorical ? o.variables.map((v) => v.levels!.length) : null, overall, own: o.spread === 'own' }
}
/** Passo M: tamanhos e respostas típicas de cada tipo. */
function settle(s: Sheet, k: number, P: Float64Array): Omit<Mixture, 'P' | 'logLik'> | null {
  const share = new Float64Array(k)
  for (let i = 0; i < s.n; i++) for (let g = 0; g < k; g++) share[g] += P[i * k + g]
  if (share.some((v) => v < 1)) return null
  if (s.levels) {
    const answers = s.x.map((c, j) => Array.from({ length: k }, (_, g) => { const a = new Float64Array(s.levels![j]); for (let i = 0; i < s.n; i++) a[c[i]] += P[i * k + g] / share[g]; return a }))
    return { share: share.map((v) => v / s.n), mean: [], variance: [], answers }
  }
  const mean = s.x.map((c) => { const m = new Float64Array(k); for (let i = 0; i < s.n; i++) for (let g = 0; g < k; g++) m[g] += (P[i * k + g] * c[i]) / share[g]; return m })
  const variance = s.x.map((c, j) => {
    const v = new Float64Array(k)
    for (let i = 0; i < s.n; i++) for (let g = 0; g < k; g++) v[g] += P[i * k + g] * (c[i] - mean[j][g]) ** 2
    if (s.own) return v.map((a, g) => a / share[g])
    return new Float64Array(k).fill(v.reduce((a, b) => a + b, 0) / s.n)
  })
  // Um tipo com variação quase nula só decorou respostas iguais.
  if (variance.some((v, j) => v.some((a) => a < 1e-3 * s.overall[j].sd ** 2))) return null
  return { share: share.map((v) => v / s.n), mean, variance, answers: [] }
}
/** Passo E: a chance de cada pessoa em cada tipo. Devolve a log-verossimilhança. */
function assign(s: Sheet, k: number, m: Omit<Mixture, 'P' | 'logLik'>, P: Float64Array): number {
  let total = 0
  const line = new Float64Array(k)
  const base = Float64Array.from(m.share, (v, g) => Math.log(v) - (s.levels ? 0 : m.variance.reduce((a, c) => a + Math.log(2 * Math.PI * c[g]) / 2, 0)))
  for (let i = 0; i < s.n; i++) {
    let top = -Infinity
    for (let g = 0; g < k; g++) {
      let v = base[g]
      if (s.levels) for (let j = 0; j < s.x.length; j++) v += Math.log(Math.max(m.answers[j][g][s.x[j][i]], 1e-300))
      else for (let j = 0; j < s.x.length; j++) v -= (s.x[j][i] - m.mean[j][g]) ** 2 / (2 * m.variance[j][g])
      line[g] = v
      if (v > top) top = v
    }
    let sum = 0
    for (let g = 0; g < k; g++) sum += line[g] = Math.exp(line[g] - top)
    for (let g = 0; g < k; g++) P[i * k + g] = line[g] / sum
    total += top + Math.log(sum)
  }
  return total
}
/** Uma partida ao acaso até parar de melhorar. */
function climb(s: Sheet, k: number, seed: number, precise = false): Mixture | null {
  const P = new Float64Array(s.n * k)
  if (k === 1) P.fill(1)
  else {
    // Cada tipo começa em torno de uma pessoa sorteada.
    const rng = new RRandom(seed)
    const seeds = new Set<number>()
    while (seeds.size < k) seeds.add(Math.min(s.n - 1, Math.floor(rng.uniform() * s.n)))
    const at = [...seeds]
    for (let i = 0; i < s.n; i++) {
      const near = at.map((c) => Math.exp(-s.x.reduce((a, x, j) => a + (s.levels ? (x[c] === x[i] ? 0 : 1) : ((x[c] - x[i]) / s.overall[j].sd) ** 2 / 2), 0)) + 1e-6)
      const sum = near.reduce((a, b) => a + b, 0)
      for (let g = 0; g < k; g++) P[i * k + g] = near[g] / sum
    }
  }
  let last = -Infinity
  for (let it = 0; it < 5000; it++) {
    const m = settle(s, k, P)
    if (!m) return null
    const logLik = assign(s, k, m, P)
    if (logLik - last < (precise ? 1e-10 : 1e-7) * Math.abs(logLik) && it > 3) return { ...m, P, logLik }
    last = logLik
  }
  return null
}
const wanted = (o: TypesOptions) => (o.classes === 'auto' ? 0 : Math.min(MAX_TYPES, Math.max(2, Number(o.classes))))
/** Todos são calculados sempre: quem escolhe o número também precisa ver os outros. */
const counts = Array.from({ length: MAX_TYPES - 1 }, (_, i) => i + 2)
const seedOf = (o: TypesOptions, line: number) => (o.seed + line * 7919) >>> 0
export const types = {
  total: (o: Asked<TypesOptions>) => o.samples * counts.length,
  chunk(_s, data, o, from, to) {
    const s = sheetOf(data, o)
    const ks = counts
    const out = new Float64Array((to - from + 1) * 2)
    for (let line = from; line <= to; line++) {
      const m = climb(s, ks[Math.floor((line - 1) / o.samples)], seedOf(o, line))
      out[(line - from) * 2] = m ? 1 : 0
      out[(line - from) * 2 + 1] = m ? m.logLik : 0
    }
    return out
  },
  finish(_s, data, o, lines): Types {
    const s = sheetOf(data, o)
    const ks = counts
    const each = s.levels ? s.levels.reduce((a, l) => a + l - 1, 0) : s.x.length * (s.own ? 2 : 1)
    // Com categorias, não dá para estimar mais do que as combinações de respostas permitem.
    const room = s.levels ? s.levels.reduce((a, l) => Math.min(1e9, a * l), 1) - 1 : Infinity
    const parameters = (k: number) => k * each + k - 1 + (s.levels || s.own ? 0 : s.x.length)
    const found = [{ k: 1, m: climb(s, 1, 0, true)!, repeated: 1 }]
    ks.forEach((k, i) => {
      const own = Array.from({ length: o.samples }, (_, r) => i * o.samples + r).filter((r) => lines[2 * r])
      if (!own.length || parameters(k) > room) return
      const best = own.reduce((a, r) => (lines[2 * r + 1] > lines[2 * a + 1] ? r : a))
      const m = climb(s, k, seedOf(o, best + 1), true)
      if (m) found.push({ k, m, repeated: own.filter((r) => lines[2 * r + 1] > lines[2 * best + 1] - 1e-3).length })
    })
    const n = s.n
    const fits = found.map(({ k, m }) => {
      let e = 0
      for (const v of m.P) if (v > 0) e -= v * Math.log(v)
      return { k, logLik: m.logLik, parameters: parameters(k), aic: -2 * m.logLik + 2 * parameters(k), bic: -2 * m.logLik + Math.log(n) * parameters(k), entropy: k > 1 ? 1 - e / (n * Math.log(k)) : null, smallest: Math.min(...m.share) }
    })
    const automatic = !wanted(o)
    const chosen = automatic ? fits.reduce((a, f) => (f.bic < a.bic ? f : a)).k : wanted(o)
    const pick = found.find((f) => f.k === chosen)
    if (!pick) throw new ModelError('singular', '')
    const { m, k } = { m: pick.m, k: chosen }
    const order = Array.from(m.share, (_, g) => g).sort((a, b) => m.share[b] - m.share[a])
    const place = new Map(order.map((g, i) => [g, i]))
    const sum = new Float64Array(k)
    const size = new Float64Array(k)
    const member = s.rows.map((_, i) => {
      let g = 0
      for (let c = 1; c < k; c++) if (m.P[i * k + c] > m.P[i * k + g]) g = c
      const t = place.get(g)!
      size[t]++; sum[t] += m.P[i * k + g]
      return t
    })
    return {
      names: o.variables.map((v) => v.name), ...(s.levels ? { levels: o.variables.map((v) => v.levels!) } : {}), n, excluded: data[0].length - n, own: !s.levels && s.own,
      fits, chosen, automatic, repeated: pick.repeated, samples: o.samples, seed: o.seed, certainty: Array.from(sum, (v, i) => v / size[i]), runs: runsOf(s.rows, member, data[0].length),
      types: order.map((g, i) => ({ share: m.share[g], n: size[i], ...(s.levels ? { answers: m.answers.map((a) => Array.from(a[g])) } : { means: m.mean.map((c) => c[g]), gaps: m.mean.map((c, j) => (c[g] - s.overall[j].mean) / s.overall[j].sd) }) })),
    }
  },
} satisfies DataCompute<TypesOptions, Types>

// ------------------------------------------------------------ teoria de resposta ao item
export interface ItemOptions extends DataOptions {
  /** `auto` compara a mesma força em todas as perguntas com a força própria de cada uma. */
  model: 'auto' | 'own' | 'same'
}
export interface Item { name: string; a: number; se: number; b: number[]; bSe: number[]; count: number[] }
export interface Items {
  n: number; excluded: number; binary: boolean
  /** A força de separar pessoas é a mesma em todas as perguntas. */
  same: boolean
  items: Item[]
  logLik: number; parameters: number; aic: number; bic: number
  comparison?: { stat: number; df: number; p: number }
  /** Informação do teste ao longo do traço. */
  information: [number, number][]
  reliability: number
  /** Pares de perguntas ligadas além do traço: resíduo da tabela cruzada e o limite. */
  linked: { a: string; b: string; value: number; limit: number }[]
}
const NODES = 61
const nodes = Float64Array.from({ length: NODES }, (_, i) => -6 + (12 * i) / (NODES - 1))
const weights = (() => { const w = nodes.map((z) => Math.exp(-z * z / 2)); const s = w.reduce((a, b) => a + b, 0); return w.map((v) => v / s) })()
/**
 * Resposta graduada (Samejima): P(resposta ≥ c) = logística(a z − d_c). Com duas respostas é o
 * modelo de dois parâmetros. Os limites entram como o primeiro mais incrementos exponenciais.
 */
function graded(counts: number[], same: boolean) {
  const at: number[] = []
  let q = same ? 1 : 0
  for (const c of counts) { at.push(q); q += c - 1 + (same ? 0 : 1) }
  const read = (x: ArrayLike<number>, j: number) => {
    const base = at[j] + (same ? 0 : 1)
    const d = [x[base]]
    for (let c = 1; c < counts[j] - 1; c++) d.push(d[c - 1] + Math.exp(x[base + c]))
    return { a: x[same ? 0 : at[j]], d }
  }
  return { q, at, read }
}
const logistic = (v: number) => 1 / (1 + Math.exp(-v))
export const itemsModel = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_s, data, o: Asked<ItemOptions>): Items {
    const rows = complete(data)
    const J = data.length
    // As respostas viram 0, 1, 2… só com os valores que alguém marcou.
    const y = data.map((c, j) => { const seen = [...new Set(rows.map((r) => c[r]!))].sort((a, b) => a - b); if (seen.length < 2) throw new ModelError('zeroVariance', o.variables[j].name); if (seen.length > 10) throw new ModelError('levels', o.variables[j].name); const at = new Map(seen.map((v, i) => [v, i])); return Uint8Array.from(rows, (r) => at.get(c[r]!)!) })
    const count = y.map((c) => Math.max(...c) + 1)
    const pattern = new Map<string, { n: number; v: number[] }>()
    rows.forEach((_, i) => { const v = y.map((c) => c[i]); const key = v.join(); const p = pattern.get(key); if (p) p.n++; else pattern.set(key, { n: 1, v }) })
    const people = [...pattern.values()]
    const n = rows.length
    if (n < 5 * J || n < 50) throw new ModelError('tooFewRows', '')
    const build = (same: boolean) => {
      const g = graded(count, same)
      const start = new Float64Array(g.q)
      if (same) start[0] = 1
      y.forEach((c, j) => {
        const base = g.at[j] + (same ? 0 : 1)
        if (!same) start[g.at[j]] = 1
        const above = Array.from({ length: count[j] - 1 }, (_, k) => { const p = c.reduce((s, v) => s + (v > k ? 1 : 0), 0) / n; return -1.2 * Math.log(p / (1 - p)) })
        start[base] = above[0]
        for (let k = 1; k < above.length; k++) start[base + k] = Math.log(Math.max(0.05, above[k] - above[k - 1]))
      })
      // Valor e gradiente da verossimilhança marginal, com o sinal trocado.
      const value = (x: Float64Array) => {
        const p = count.map((c, j) => { const { a, d } = g.read(x, j); return Array.from({ length: NODES }, (_, k) => { const s = [1, ...d.map((v) => logistic(a * nodes[k] - v)), 0]; return { s, p: Array.from({ length: c }, (_v, i) => Math.max(s[i] - s[i + 1], 1e-300)) } }) })
        const seen = count.map((c) => new Float64Array(c * NODES))
        const line = new Float64Array(NODES)
        let total = 0
        for (const w of people) {
          let sum = 0
          for (let k = 0; k < NODES; k++) { let v = weights[k]; for (let j = 0; j < J; j++) v *= p[j][k].p[w.v[j]]; line[k] = v; sum += v }
          if (!(sum > 0)) return null
          total += w.n * Math.log(sum)
          for (let k = 0; k < NODES; k++) { const v = (w.n * line[k]) / sum; for (let j = 0; j < J; j++) seen[j][w.v[j] * NODES + k] += v }
        }
        const G = new Float64Array(g.q)
        for (let j = 0; j < J; j++) {
          const base = g.at[j] + (same ? 0 : 1)
          const by = new Float64Array(count[j] - 1)
          let slope = 0
          for (let k = 0; k < NODES; k++) {
            const { s, p: q } = p[j][k]
            for (let c = 1; c < count[j]; c++) {
              const pull = (seen[j][c * NODES + k] / q[c] - seen[j][(c - 1) * NODES + k] / q[c - 1]) * s[c] * (1 - s[c])
              slope += pull * nodes[k]
              by[c - 1] -= pull
            }
          }
          G[same ? 0 : g.at[j]] += slope
          for (let c = 0; c < by.length; c++) { G[base] += by[c]; for (let e = 1; e <= c; e++) G[base + e] += by[c] * Math.exp(x[base + e]) }
        }
        return { value: -total / n, g: G.map((v) => -v / n) }
      }
      const m = minimize(start, value, 2000, 1e-8)
      if (!m || !m.converged) throw new ModelError('singular', '')
      if (m.x[0] < 0 && same) throw new ModelError('singular', '')
      return { g, m, value, same, logLik: -m.value * n }
    }
    const [own, one] = [o.model === 'same' ? null : build(false), o.model === 'own' ? null : build(true)]
    const comparison = own && one ? (() => { const stat = Math.max(0, 2 * (own.logLik - one.logLik)); return { stat, df: J - 1, p: chiSquareUpper(stat, J - 1) } })() : undefined
    const fit = !own ? one! : !one || comparison!.p < 0.05 ? own : one
    // Observações: a derivada do gradiente, coluna por coluna.
    const q = fit.g.q
    const H = new Float64Array(q * q)
    for (let i = 0; i < q; i++) {
      const h = 1e-4
      const [up, down] = [h, -h].map((e) => fit.value(fit.m.x.map((v, k) => (k === i ? v + e : v)))!.g)
      for (let k = 0; k < q; k++) H[i * q + k] = (up[k] - down[k]) / (2 * h)
    }
    for (let i = 0; i < q; i++) for (let k = 0; k < i; k++) H[i * q + k] = H[k * q + i] = (H[i * q + k] + H[k * q + i]) / 2
    const V = inverse(H, q)
    if (!V) throw new ModelError('singular', '')
    const delta = (d: Float64Array) => { let s = 0; for (let i = 0; i < q; i++) if (d[i]) for (let k = 0; k < q; k++) s += d[i] * V[i * q + k] * d[k]; return Math.sqrt(s / n) }
    const items = o.variables.map((v, j): Item => {
      const { a, d } = fit.g.read(fit.m.x, j)
      const base = fit.g.at[j] + (fit.same ? 0 : 1)
      const ia = fit.same ? 0 : fit.g.at[j]
      const da = new Float64Array(q); da[ia] = 1
      return {
        name: v.name, a, se: delta(da), b: d.map((x) => x / a), count: Array.from({ length: count[j] }, (_, c) => y[j].reduce((s, x) => s + (x === c ? 1 : 0), 0)),
        bSe: d.map((x, c) => { const g = new Float64Array(q); g[ia] = -x / a ** 2; g[base] = 1 / a; for (let e = 1; e <= c; e++) g[base + e] = Math.exp(fit.m.x[base + e]) / a; return delta(g) }),
      }
    })
    const curve = (z: number) => items.map((it) => { const s = [1, ...it.b.map((b) => logistic(it.a * (z - b))), 0]; return s })
    const info = (z: number) => curve(z).reduce((sum, s, j) => { let v = 0; for (let c = 0; c < s.length - 1; c++) { const p = s[c] - s[c + 1]; const dp = items[j].a * (s[c] * (1 - s[c]) - s[c + 1] * (1 - s[c + 1])); if (p > 1e-12) v += (dp * dp) / p } return sum + v }, 0)
    // Confiabilidade empírica: quanto dos escores é traço e quanto é erro.
    const table = Array.from(nodes, (z) => curve(z).map((s) => s.slice(0, -1).map((v, c) => v - s[c + 1])))
    let [m1, m2, err] = [0, 0, 0]
    for (const w of people) {
      let [s0, s1, s2] = [0, 0, 0]
      for (let k = 0; k < NODES; k++) { let v = weights[k]; for (let j = 0; j < J; j++) v *= table[k][j][w.v[j]]; s0 += v; s1 += v * nodes[k]; s2 += v * nodes[k] ** 2 }
      const e = s1 / s0
      m1 += (w.n * e) / n; m2 += (w.n * e * e) / n; err += (w.n * (s2 / s0 - e * e)) / n
    }
    const spread = m2 - m1 ** 2
    // Resíduo de cada par de perguntas: a tabela cruzada observada contra a que o traço explica.
    const linked: Items['linked'] = []
    for (let i = 0; i < J; i++) for (let j = 0; j < i; j++) {
      const seen = new Float64Array(count[i] * count[j])
      for (const w of people) seen[w.v[i] * count[j] + w.v[j]] += w.n
      let value = 0
      for (let a = 0; a < count[i]; a++) for (let b = 0; b < count[j]; b++) {
        let p = 0
        for (let k = 0; k < NODES; k++) p += weights[k] * table[k][i][a] * table[k][j][b]
        value += (seen[a * count[j] + b] - n * p) ** 2 / (n * p)
      }
      linked.push({ a: items[j].name, b: items[i].name, value, limit: 3.5 * count[i] * count[j] })
    }
    return {
      n, excluded: data[0].length - n, binary: count.every((c) => c === 2), same: fit.same, items, logLik: fit.logLik, parameters: q, aic: -2 * fit.logLik + 2 * q, bic: -2 * fit.logLik + Math.log(n) * q,
      ...(comparison ? { comparison } : {}), information: Array.from({ length: 61 }, (_, i): [number, number] => { const z = -4 + (8 * i) / 60; return [z, info(z)] }),
      reliability: spread / (spread + err), linked: linked.sort((a, b) => b.value / b.limit - a.value / a.limit).slice(0, 10),
    }
  },
} satisfies DataCompute<ItemOptions, Items>
