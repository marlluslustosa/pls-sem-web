import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { quantile } from '../core/bootstrap.ts'
import { ModelError } from '../core/model.ts'
import { innerModel } from './scores.ts'

export interface QcaOptions {
  /** Constructo que se quer explicar. */
  outcome: string
  /** Consistência e PRI mínimas de uma linha, em porcentagem. */
  consistency: number
  pri: number
  /** Casos mínimos por linha. */
  cases: number
}
/** Uma combinação: 1 presente, 0 ausente, null tanto faz. */
export interface Recipe {
  terms: (0 | 1 | null)[]
  /** Condições que ficam até na solução mais enxuta. */
  core: boolean[]
  consistency: number
  pri: number
  coverage: number
  unique: number
}
interface Solution {
  recipes: Recipe[]
  consistency: number
  coverage: number
}
export interface Qca {
  n: number
  outcome: string
  conditions: string[]
  cut: { consistency: number; pri: number; cases: number }
  /** Valores do escore para pertinência 0,95, 0,5 e 0,05. */
  anchors: Record<string, [number, number, number]>
  necessity: { id: string; present: [number, number]; absent: [number, number] }[]
  /** Linhas com casos bastantes. */
  rows: { bits: number; n: number; consistency: number; pri: number; out: boolean }[]
  observed: number
  high: Solution
  low: Solution
  /** Outras soluções enxutas empatadas. */
  tied: boolean
  /** Falso quando a busca pela menor solução foi interrompida. */
  exact: boolean
  plain?: boolean
}
export const QCA_LIMIT = 8

const min = Math.min
/** Calibração direta de Ragin: percentis 95, 50 e 5 viram pertinência 0,95, 0,5 e 0,05. */
export function calibrate(v: Float64Array): { member: Float64Array; anchors: [number, number, number] } {
  const sorted = Float64Array.from(v).sort()
  const [out, mid, full] = [0.05, 0.5, 0.95].map((q) => quantile(sorted, q))
  const slope = Math.log(0.95 / 0.05)
  const member = v.map((x) => {
    const m = 1 / (1 + Math.exp(-slope * (x < mid ? (x - mid) / (mid - out || 1e-9) : (x - mid) / (full - mid || 1e-9))))
    // Quem está exatamente em 0,5 não pertence a linha nenhuma; a convenção é somar 0,001.
    return Math.abs(m - 0.5) < 1e-9 ? 0.501 : m
  })
  return { member, anchors: [full, mid, out] }
}
/** Pertinência a uma combinação: o menor valor entre as condições. */
const inside = (X: Float64Array[], t: Recipe['terms'], n: number) =>
  Float64Array.from({ length: n }, (_, i) => t.reduce<number>((m, v, j) => (v === null ? m : min(m, v ? X[j][i] : 1 - X[j][i])), 1))
const sum = (v: Float64Array) => v.reduce((a, b) => a + b, 0)
function fitOf(x: Float64Array, y: Float64Array) {
  const both = sum(x.map((v, i) => min(v, y[i])))
  const all = sum(x.map((v, i) => min(v, y[i], 1 - y[i])))
  return { consistency: both / sum(x), pri: (both - all) / (sum(x) - all), coverage: both / sum(y), both }
}

interface Implicant {
  value: number
  /** Bits que não importam. */
  free: number
}
/** Quine-McCluskey: junta linhas que diferem em uma só condição, até não dar mais. */
export function primes(minterms: number[], k: number): Implicant[] {
  let level = new Map(minterms.map((v) => [`${v},0`, { value: v, free: 0 }]))
  const out: Implicant[] = []
  while (level.size) {
    const next = new Map<string, Implicant>()
    const used = new Set<string>()
    for (const [key, a] of level) for (let b = 0; b < k; b++) {
      const bit = 1 << b
      if (a.free & bit) continue
      const other = `${a.value ^ bit},${a.free}`
      if (!level.has(other)) continue
      used.add(key).add(other)
      const m = { value: a.value & ~bit, free: a.free | bit }
      next.set(`${m.value},${m.free}`, m)
    }
    for (const [key, a] of level) if (!used.has(key)) out.push(a)
    level = next
  }
  return out
}
const covers = (p: Implicant, m: number) => (m & ~p.free) === p.value
const literals = (p: Implicant, k: number) => { let c = k; for (let b = 0; b < k; b++) if (p.free & (1 << b)) c--; return c }

/** Passos da busca exata; acima disso, vale a melhor solução encontrada até ali. */
const BUDGET = 60_000

/** Menor conjunto de implicantes que cobre todas as linhas; no empate, o de menos condições. */
export function cover(list: Implicant[], rows: number[], k: number): { chosen: Implicant[]; tied: boolean; exact: boolean } {
  if (!rows.length) return { chosen: [], tied: false, exact: true }
  const all = (1n << BigInt(rows.length)) - 1n
  const size = (v: bigint) => { let c = 0; for (; v; v &= v - 1n) c++; return c }
  const found = list.map((p) => ({ p, at: rows.reduce((m, r, i) => (covers(p, r) ? m | (1n << BigInt(i)) : m), 0n), cost: literals(p, k) })).filter((x) => x.at)
  // Quem cobre o mesmo ou menos, com mais condições, nunca entra na melhor solução.
  const columns = found.filter((x) => !found.some((y) => y.cost < x.cost && (x.at & ~y.at) === 0n))
    .map((x) => ({ ...x, n: size(x.at) })).sort((a, b) => b.n - a.n || a.cost - b.cost)
  const options = rows.map((_, i) => columns.filter((x) => x.at & (1n << BigInt(i))))
  const order = rows.map((_, i) => i).sort((a, b) => options[a].length - options[b].length)
  const greedy: typeof columns = []
  for (let left = all; left;) {
    const pick = columns.reduce((a, b) => (size(b.at & left) > size(a.at & left) ? b : a))
    greedy.push(pick)
    left &= ~pick.at
  }
  let best = greedy
  let cost = Infinity
  let steps = 0
  const same = new Set<string>()
  const search = (left: bigint, chosen: typeof columns, spent: number, limit: number) => {
    if (++steps > BUDGET || spent > cost) return
    if (!left) {
      if (spent < cost) { cost = spent; best = chosen; same.clear() }
      same.add(chosen.map((x) => `${x.p.value},${x.p.free}`).sort().join(' '))
      return
    }
    if (chosen.length + Math.ceil(size(left) / columns[0].n) > limit) return
    const row = order.find((i) => left & (1n << BigInt(i)))!
    for (const x of options[row]) search(left & ~x.at, [...chosen, x], spent + x.cost, limit)
  }
  for (let limit = 1; limit <= greedy.length && cost === Infinity && steps <= BUDGET; limit++) search(all, [], 0, limit)
  return { chosen: best.map((x) => x.p), tied: same.size > 1, exact: steps <= BUDGET }
}

/** O que cada constructo tem de condições, para oferecer só os que servem. */
export const outcomesOf = (spec: EngineSpec): string[] => {
  const terms = new Set(spec.interactions.map((i) => i.id))
  return [...new Set(spec.paths.map(([, b]) => b))].filter((b) => { const n = spec.paths.filter(([a, y]) => y === b && !terms.has(a)).length; return n >= 2 && n <= QCA_LIMIT })
}

function setup(spec: EngineSpec, data: EngineData, o: QcaOptions) {
  const terms = new Set(spec.interactions.map((i) => i.id))
  const conditions = spec.paths.filter(([a, b]) => b === o.outcome && !terms.has(a)).map(([a]) => a)
  if (conditions.length < 2 || conditions.length > QCA_LIMIT) throw new ModelError('group', 'número de condições fora do limite')
  const { score, n } = innerModel({ ...spec, interactions: [], paths: spec.paths.filter(([a]) => !terms.has(a)) }, data)
  const fuzzy = new Map([...conditions, o.outcome].map((id) => [id, calibrate(score.get(id)!)]))
  return { conditions, n, fuzzy }
}

/** fsQCA sobre os escores: que combinações de condições bastam para o resultado (Ragin, 2008). */
export const qca = {
  total: (_: QcaOptions) => 1,
  chunk: () => new Float64Array(1),
  finish(spec: EngineSpec, data: EngineData, o: QcaOptions): Qca {
    const { conditions, n, fuzzy } = setup(spec, data, o)
    const k = conditions.length
    const X = conditions.map((id) => fuzzy.get(id)!.member)
    const Y = fuzzy.get(o.outcome)!.member
    const Yn = Y.map((v) => 1 - v)
    const bitsOf = (i: number) => X.reduce((b, x, j) => b | (x[i] > 0.5 ? 1 << j : 0), 0)
    const count = new Map<number, number>()
    for (let i = 0; i < n; i++) { const b = bitsOf(i); count.set(b, (count.get(b) ?? 0) + 1) }
    const termsOf = (p: Implicant): Recipe['terms'] => conditions.map((_, j) => (p.free & (1 << j) ? null : p.value & (1 << j) ? 1 : 0))
    let tied = false
    let exact = true
    const solve = (y: Float64Array): { rows: Qca['rows']; solution: Solution } => {
      const rows = [...count].filter(([, c]) => c >= o.cases).map(([bits, c]) => {
        const f = fitOf(inside(X, termsOf({ value: bits, free: 0 }), n), y)
        return { bits, n: c, consistency: f.consistency, pri: f.pri, out: f.consistency >= o.consistency / 100 && f.pri >= o.pri / 100 }
      }).sort((a, b) => Number(b.out) - Number(a.out) || b.consistency - a.consistency)
      const yes = rows.filter((r) => r.out).map((r) => r.bits)
      const no = new Set(rows.filter((r) => !r.out).map((r) => r.bits))
      const rest = Array.from({ length: 2 ** k }, (_, b) => b).filter((b) => !yes.includes(b) && !no.has(b))
      const full = cover(primes(yes, k), yes, k)
      const lean = cover(primes([...yes, ...rest], k), yes, k)
      tied ||= full.tied || lean.tied
      exact &&= full.exact && lean.exact
      const members = full.chosen.map((p) => inside(X, termsOf(p), n))
      const union = (skip = -1) => Float64Array.from({ length: n }, (_, i) => members.reduce((m, x, q) => (q === skip ? m : Math.max(m, x[i])), 0))
      const total = full.chosen.length ? fitOf(union(), y) : null
      const recipes = full.chosen.map((p, q): Recipe => {
        const f = fitOf(members[q], y)
        // Núcleo: a condição também está em uma receita enxuta que contém esta.
        const around = lean.chosen.filter((l) => (l.free & p.free) === p.free && (p.value & ~l.free) === l.value)
        return { terms: termsOf(p), core: conditions.map((_, j) => around.some((l) => !(l.free & (1 << j)))), consistency: f.consistency, pri: f.pri, coverage: f.coverage, unique: total!.coverage - fitOf(union(q), y).both / sum(y) }
      }).sort((a, b) => b.coverage - a.coverage)
      return { rows, solution: { recipes, consistency: total?.consistency ?? 0, coverage: total?.coverage ?? 0 } }
    }
    const high = solve(Y)
    const low = solve(Yn)
    const need = (x: Float64Array): [number, number] => { const both = sum(x.map((v, i) => min(v, Y[i]))); return [both / sum(Y), both / sum(x)] }
    return {
      n, outcome: o.outcome, conditions, cut: { consistency: o.consistency / 100, pri: o.pri / 100, cases: o.cases },
      anchors: Object.fromEntries([...fuzzy].map(([id, f]) => [id, f.anchors])),
      necessity: conditions.map((id, j) => ({ id, present: need(X[j]), absent: need(X[j].map((v) => 1 - v)) })),
      rows: high.rows, observed: count.size, high: high.solution, low: low.solution, tied, exact, ...(spec.consistent ? { plain: true } : {}),
    }
  },
}
