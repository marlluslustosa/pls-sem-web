import { maximize } from '../core/covariance.ts'
import { chiSquareUpper } from '../core/distributions.ts'
import { minimize } from '../core/minimize.ts'
import { ModelError } from '../core/model.ts'
import { drawSem, moments, withMeans } from '../core/sem.ts'
import { fit } from './fit.ts'
import { holm } from './ranks.ts'
import { complete, type Asked, type DataCompute, type DataOptions } from './types.ts'

export type DifOptions = DataOptions
export interface DifItem {
  name: string
  /** Um grupo responde sempre mais alto (uniforme) ou a diferença muda conforme o nível. */
  uniform: number; nonuniform: number
  stat: number; df: number; p: number; holm: number
  /** Ganho de R² de Nagelkerke. */
  effect: number
  flagged: boolean
  /** Média do item em cada grupo, entre pessoas com a mesma pontuação do conjunto. */
  adjusted: number[]
}
export interface Dif {
  group: string; groups: { name: string; n: number }[]; n: number; excluded: number
  items: DifItem[]
  /** Perguntas sem solução. */
  failed: string[]
  /** Perguntas tiradas da pontuação que serve de base. */
  removed: string[]
  /** Médias do conceito com o alinhamento; só com três grupos ou mais. */
  aligned?: { mean: number[]; sd: number[]; raw: number[] }
}
/** Corte de Jodoin e Gierl (2001). */
export const DIF_CUT = 0.035

/**
 * Alinhamento (Asparouhov e Muthén, 2014): acha a média e o desvio-padrão de cada grupo que deixam
 * cargas e interceptos o mais parecidos possível. Cargas com o fator em desvio-padrão 1; o primeiro
 * grupo tem média 0 e desvio 1.
 */
export function align(load: number[][], nu: number[][], n: number[]): { mean: number[]; sd: number[] } | null {
  const [G, J] = [load.length, load[0].length]
  const middle = (v: number[]) => { const s = [...v].sort((a, b) => a - b); const h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2 }
  const w = n.map(Math.sqrt)
  const all = w.reduce((a, b) => a + b, 0)
  let x = new Float64Array(2 * (G - 1))
  for (let g = 1; g < G; g++) { x[g - 1] = middle(nu[g]) - middle(nu[0]); x[G - 2 + g] = Math.log(Math.max(0.01, middle(load[g]) / middle(load[0]))) }
  const read = (v: ArrayLike<number>) => ({ mean: [0, ...Array.from({ length: G - 1 }, (_, g) => v[g])], sd: [1, ...Array.from({ length: G - 1 }, (_, g) => Math.exp(v[G - 1 + g]))] })
  for (const eps of [1, 0.3, 0.1, 0.03, 0.01, 0.003, 0.001]) {
    const r = minimize(x, (v) => {
      const { mean, sd } = read(v)
      const g = new Float64Array(v.length)
      let value = 0
      for (let j = 0; j < J; j++) for (let a = 0; a < G; a++) for (let b = 0; b < a; b++) {
        const k = (w[a] * w[b]) / (all * all)
        const [la, lb] = [load[a][j] / sd[a], load[b][j] / sd[b]]
        const dl = la - lb
        const dn = nu[a][j] - mean[a] * la - (nu[b][j] - mean[b] * lb)
        const [ql, qn] = [dl * dl + eps, dn * dn + eps]
        value += k * (ql ** 0.25 + qn ** 0.25)
        const [pl, pn] = [k * 0.5 * dl * ql ** -0.75, k * 0.5 * dn * qn ** -0.75]
        if (a) { g[a - 1] -= pn * la; g[G - 2 + a] += -pl * la + pn * mean[a] * la }
        if (b) { g[b - 1] += pn * lb; g[G - 2 + b] += pl * lb - pn * mean[b] * lb }
      }
      return Number.isFinite(value) ? { value, g } : null
    }, 1000, 1e-9)
    if (!r) return null
    x = Float64Array.from(r.x)
  }
  return read(x)
}
/** Um fator em cada grupo, com desvio-padrão 1. */
function factorIn(columns: Float64Array[], rows: number[]): { load: number[]; nu: number[] } | null {
  const J = columns.length
  const names = columns.map((_, i) => `i${i}`)
  const { group } = moments(columns, rows)
  if (columns.some((_, j) => !(group.S[j * (J + 1)] > 0))) return null
  const d = drawSem({ indicators: names, constructs: [{ id: 'f', items: names, mode: 'A' }], paths: [], interactions: [], scheme: 'path', missing: 'casewise', maxIterations: 300, stopCriterion: 7 }, group.S, true)
  const m = withMeans(d.structure, group.mean, d.start)
  const s = maximize(m.s, [group], m.x)
  if (!s?.converged) return null
  const at = (kind: string, r: number) => { const c = m.s.cells.find((x) => x.kind === kind && x.r === r)!; return c.par < 0 ? c.value : s.x[c.par] }
  const sd = Math.sqrt(at('psi', 0))
  const load = columns.map((_, j) => at('load', j) * sd)
  if (!load.every(Number.isFinite)) return null
  // Todas para o mesmo lado, para o fator ter o mesmo sentido nos grupos.
  const sign = load.reduce((a, b) => a + b, 0) < 0 ? -1 : 1
  return { load: load.map((v) => v * sign), nu: Array.from(group.mean) }
}

export const dif = {
  total: () => 1,
  chunk: () => new Float64Array(1),
  finish(_s, data, o: Asked<DifOptions>): Dif {
    const at = o.variables.findIndex((v) => v.role === 'group')
    const items = o.variables.flatMap((v, i) => (v.role === 'items' ? [i] : []))
    if (at < 0 || items.length < 3) throw new ModelError('variables', '')
    const rows = complete(data)
    // O grupo pode vir como texto, já trocado pela posição, ou como número.
    const present = [...new Set(rows.map((r) => data[at][r]!))].sort((a, b) => a - b)
    const G = present.length
    const member = rows.map((r) => present.indexOf(data[at][r]!))
    const n = present.map((_, g) => member.filter((m) => m === g).length)
    if (G < 2 || Math.min(...n) < 10) throw new ModelError('smallGroup', '')
    const x = items.map((i) => Float64Array.from(rows, (r) => data[i][r]!))
    const y = x.map((c, j) => { const seen = [...new Set(c)].sort((a, b) => a - b); if (seen.length < 2) throw new ModelError('zeroVariance', o.variables[items[j]].name); if (seen.length > 10) throw new ModelError('levels', ''); return { k: seen.length, v: Float64Array.from(c, (v) => seen.indexOf(v)), seen } })
    const N = rows.length
    const one = new Float64Array(N).fill(1)
    const dummies = Array.from({ length: G - 1 }, (_, g) => Float64Array.from(member, (m) => (m === g + 1 ? 1 : 0)))
    const test = (j: number, out: Set<number>) => {
      // A pontuação junta as perguntas que não mudam e sempre a própria.
      const total = Float64Array.from(one, (_, i) => x.reduce((s, c, q) => s + (q === j || !out.has(q) ? c[i] : 0), 0))
      const mean = total.reduce((a, b) => a + b, 0) / N
      const sd = Math.sqrt(total.reduce((a, b) => a + (b - mean) ** 2, 0) / N) || 1
      const z = total.map((v) => (v - mean) / sd)
      const family = y[j].k === 2 ? 'logistic' as const : 'ordinal' as const
      const base = [one, z]
      const cross = dummies.map((d) => d.map((v, i) => v * z[i]))
      const [m0, m1, m2] = [base, [...base, ...dummies], [...base, ...dummies, ...cross]].map((X) => fit(family, X, y[j].v, y[j].k))
      if (!m0 || !m1 || !m2) return null
      const counts = new Float64Array(y[j].k)
      for (const v of y[j].v) counts[v]++
      const empty = counts.reduce((s, c) => s + (c ? c * Math.log(c / N) : 0), 0)
      const r2 = (l: number) => (1 - Math.exp((2 * (empty - l)) / N)) / (1 - Math.exp((2 * empty) / N))
      const [stat, df] = [Math.max(0, 2 * (m2.logLik - m0.logLik)), 2 * (G - 1)]
      return { stat, df, p: chiSquareUpper(stat, df), effect: Math.max(0, r2(m2.logLik) - r2(m0.logLik)), uniform: chiSquareUpper(Math.max(0, 2 * (m1.logLik - m0.logLik)), G - 1), nonuniform: chiSquareUpper(Math.max(0, 2 * (m2.logLik - m1.logLik)), G - 1), adjusted: leastMeans(x[j], z, member, G) }
    }
    // A pergunta que mais muda sai da pontuação, uma por vez: deixá-la contaminaria as outras.
    const out = new Set<number>()
    let results: ReturnType<typeof test>[] = []
    let corrected: number[] = []
    for (;;) {
      results = x.map((_, j) => test(j, out))
      const valid = results.flatMap((r, j) => (r ? [{ j, p: r.p }] : []))
      const h = holm(valid.map((v) => v.p))
      corrected = results.map(() => 1)
      valid.forEach((v, i) => { corrected[v.j] = h[i] })
      const next = valid.filter(({ j }) => !out.has(j) && corrected[j] < 0.05 && results[j]!.effect >= DIF_CUT).sort((a, b) => results[b.j]!.effect - results[a.j]!.effect)[0]
      // Pelo menos duas perguntas precisam sobrar para formar a pontuação.
      if (!next || x.length - out.size <= 2) break
      out.add(next.j)
    }
    const names = items.map((i) => o.variables[i].name)
    let aligned: Dif['aligned']
    if (G >= 3 && Math.min(...n) >= Math.max(30, 2 * items.length)) {
      const own = present.map((_, g) => factorIn(x, member.flatMap((m, i) => (m === g ? [i] : []))))
      if (own.every((f) => f)) {
        const a = align(own.map((f) => f!.load), own.map((f) => f!.nu), n)
        if (a) aligned = { ...a, raw: present.map((_, g) => member.reduce((s, m, i) => s + (m === g ? x.reduce((q, c) => q + c[i], 0) / x.length : 0), 0) / n[g]) }
      }
    }
    return {
      group: o.variables[at].name, groups: present.map((g, i) => ({ name: o.variables[at].levels?.[g] ?? String(g), n: n[i] })), n: N, excluded: data[0].length - N, removed: [...out].map((j) => names[j]),
      items: results.flatMap((r, j) => (r ? [{ name: names[j], ...r, holm: corrected[j], flagged: corrected[j] < 0.05 && r.effect >= DIF_CUT }] : [])),
      failed: names.filter((_, j) => !results[j]), ...(aligned ? { aligned } : {}),
    }
  },
} satisfies DataCompute<DifOptions, Dif>

/** Média de cada grupo no item, descontando a pontuação (análise de covariância). */
function leastMeans(y: Float64Array, z: Float64Array, member: number[], G: number): number[] {
  const n = new Float64Array(G); const my = new Float64Array(G); const mz = new Float64Array(G)
  member.forEach((g, i) => { n[g]++; my[g] += y[i]; mz[g] += z[i] })
  for (let g = 0; g < G; g++) { my[g] /= n[g]; mz[g] /= n[g] }
  let [a, b] = [0, 0]
  member.forEach((g, i) => { a += (z[i] - mz[g]) * (y[i] - my[g]); b += (z[i] - mz[g]) ** 2 })
  const slope = b ? a / b : 0
  return Array.from(my, (v, g) => v - slope * mz[g])
}
