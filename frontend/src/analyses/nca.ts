import type { EngineData, EngineSpec } from '../contract/engine.ts'
import { estimateOriginal } from '../core/estimate.ts'
import { ModelError, prepare } from '../core/model.ts'
import { RRandom } from '../core/rng.ts'
import { scoreOf } from '../core/solver.ts'

export interface NcaOptions {
  samples: number
  seed: number
}
/** Níveis do resultado, em % da faixa observada, para os quais se informa o mínimo exigido. */
export const LEVELS = Array.from({ length: 11 }, (_, i) => i * 10)

interface Effect {
  d: number | null
  p: number | null
  /** Mínimo da condição em cada nível de `LEVELS`; nulo se não for necessária, `Infinity` não entra em JSON e vira −1. */
  minimum: (number | null)[]
}
export interface Nca {
  samples: number
  seed: number
  pairs: {
    from: string
    to: string
    /** Há uma seta de um para o outro, e não só um caminho indireto. */
    direct: boolean
    ce: Effect
    cr: Effect
    /** Reta CR-FDH, em % das faixas observadas. */
    line: [intercept: number, slope: number] | null
    /** Quantos casos ficam acima da reta. */
    above: number
    /** Cantos da escada CE-FDH: posição em % e linhas dos dados, a partir de 1. */
    peers: { x: number; y: number; rows: number[] }[]
  }[]
  /** Escores em % da faixa observada, uma amostra de até 400 casos, para o gráfico. */
  points: Record<string, number[]>
}
/** O mínimo exigido passa do maior valor observado. */
export const BEYOND = -1

/** Uma condição já ordenada: os casos de cada valor de X ficam juntos. */
class Condition {
  readonly order: Int32Array
  /** Valores distintos de X, de 0 a 1, e onde começa cada um em `order`. */
  readonly x: Float64Array
  readonly start: Int32Array
  private top: Float64Array
  /** Quantos casos dividem o canto; a reta passa por todos eles, como no pacote NCA. */
  private lead: Int32Array

  constructor(x: Float64Array) {
    this.order = Int32Array.from({ length: x.length }, (_, i) => i).sort((a, b) => x[a] - x[b])
    const at: number[] = []
    this.order.forEach((i, k) => { if (!k || x[i] !== x[this.order[k - 1]]) at.push(k) })
    this.start = Int32Array.from([...at, x.length])
    this.x = Float64Array.from(at, (k) => x[this.order[k]])
    this.top = new Float64Array(at.length)
    this.lead = new Int32Array(at.length)
  }

  /** Maior Y visto até cada valor de X e os cantos em que ele sobe. */
  peers(y: Float64Array): number[] {
    let best = -Infinity
    const corners: number[] = []
    for (let g = 0; g < this.x.length; g++) {
      let [max, count] = [-Infinity, 0]
      for (let k = this.start[g]; k < this.start[g + 1]; k++) {
        const v = y[this.order[k]]
        if (v > max) [max, count] = [v, 1]
        else if (v === max) count++
      }
      if (max > best) {
        best = max
        corners.push(g)
        this.lead[g] = count
      }
      this.top[g] = best
    }
    return corners
  }

  /** Tamanho do efeito pelos dois tetos (Dul, 2016), com X e Y entre 0 e 1. */
  effects(y: Float64Array): { ce: number; cr: number; line: [number, number] | null; corners: { x: number; y: number; w: number }[] } {
    const corners = this.peers(y).map((g) => ({ x: this.x[g], y: this.top[g], w: this.lead[g] }))
    let ce = 0
    for (let k = 0; k < corners.length; k++) ce += ((corners[k + 1]?.x ?? 1) - corners[k].x) * (1 - corners[k].y)
    if (corners.length < 2) return { ce, cr: 0, line: null, corners }
    const sum = (f: (c: { x: number; y: number }) => number) => corners.reduce((s, c) => s + c.w * f(c), 0)
    const total = sum(() => 1)
    const [mx, my] = [sum((c) => c.x) / total, sum((c) => c.y) / total]
    const slope = sum((c) => (c.x - mx) * (c.y - my)) / sum((c) => (c.x - mx) ** 2)
    const line: [number, number] = [my - slope * mx, slope]
    return { ce, cr: above(line), line, corners }
  }
}

/** Área da caixa unitária acima da reta crescente a + b·x, com a reta cortada nas bordas. */
function above([a, b]: [number, number]): number {
  const [left, right] = [Math.min(1, Math.max(0, -a / b)), Math.min(1, Math.max(0, (1 - a) / b))]
  // Antes de `left` a reta está abaixo da caixa: tudo conta. Depois de `right`, nada.
  return left + (1 - a) * (right - left) - (b / 2) * (right ** 2 - left ** 2)
}

function reachable(spec: EngineSpec): { from: string; to: string; direct: boolean }[] {
  const measured = new Set(spec.constructs.map((c) => c.id))
  const paths = spec.paths.filter(([a]) => measured.has(a))
  const out: { from: string; to: string; direct: boolean }[] = []
  for (const { id: to } of spec.constructs) {
    const seen = new Set<string>()
    const open = [to]
    while (open.length) {
      const k = open.pop()!
      for (const [a, b] of paths) if (b === k && !seen.has(a)) {
        seen.add(a)
        open.push(a)
      }
    }
    const list = [...seen].map((from) => ({ from, to, direct: paths.some(([a, b]) => a === from && b === to) }))
    out.push(...list.sort((a, b) => Number(b.direct) - Number(a.direct)))
  }
  return out
}

/** Escores dos constructos, levados à faixa de 0 a 1, e os pares a testar. */
function setup(spec: EngineSpec, data: EngineData) {
  const m = prepare(spec, data)
  const est = estimateOriginal(m)
  const { Z, width } = est.data
  const scores = new Map(spec.constructs.map((c, k) => {
    const v = Float64Array.from({ length: m.n }, (_, i) => scoreOf(Z, i * width, m.full.items[k], est.full.weights))
    const [lo, hi] = [v.reduce((a, b) => Math.min(a, b)), v.reduce((a, b) => Math.max(a, b))]
    if (!(hi > lo)) throw new ModelError('zeroVariance', 'constructo sem variância')
    return [c.id, v.map((x) => (x - lo) / (hi - lo))]
  }))
  const pairs = reachable(spec)
  const conditions = new Map([...new Set(pairs.map((p) => p.from))].map((id) => [id, new Condition(scores.get(id)!)]))
  return { n: m.n, scores, pairs, conditions }
}

const minimum = (corners: { x: number; y: number }[]) => LEVELS.map((l) => {
  const c = corners.find((k) => k.y >= l / 100 - 1e-10)!
  return c.x > 1e-10 ? 100 * c.x : null
})
const onLine = (line: [number, number] | null) => LEVELS.map((l) => {
  const x = line ? (l / 100 - line[0]) / line[1] : 0
  return x <= 1e-10 ? null : x > 1 + 1e-10 ? BEYOND : 100 * x
})

/**
 * Análise de condição necessária sobre os escores dos constructos. Cada linha é uma
 * permutação do resultado, com os dois efeitos de todos os pares.
 */
export const nca = {
  total: (o: NcaOptions) => o.samples,
  chunk(spec: EngineSpec, data: EngineData, o: NcaOptions, from: number, to: number): Float64Array {
    const { n, scores, pairs, conditions } = setup(spec, data)
    const width = pairs.length * 2
    const out = new Float64Array((to - from + 1) * width)
    const rng = new RRandom(0)
    const y = new Float64Array(n)
    for (let i = from; i <= to; i++) {
      rng.seed(o.seed + i)
      const order = rng.permutation(n)
      pairs.forEach((p, k) => {
        const own = scores.get(p.to)!
        for (let r = 0; r < n; r++) y[r] = own[order[r]]
        const e = conditions.get(p.from)!.effects(y)
        out[(i - from) * width + 2 * k] = e.ce
        out[(i - from) * width + 2 * k + 1] = e.cr
      })
    }
    return out
  },
  finish(spec: EngineSpec, data: EngineData, o: NcaOptions, rows: Float64Array): Nca {
    const { n, scores, pairs, conditions } = setup(spec, data)
    const width = pairs.length * 2
    const total = rows.length / width
    const used = new Set([...spec.constructs, ...(spec.dimensions ?? [])].flatMap((c) => c.items))
    const cols = spec.indicators.flatMap((id, j) => (used.has(id) ? [data[j]] : []))
    // Linha dos dados de cada caso usado, para mostrar quem define o teto.
    const lines = Array.from(data[0], (_, r) => r).filter((r) => spec.missing === 'mean' || cols.every((c) => c[r] !== null))
    const tail = (k: number, observed: number) => {
      let count = 0
      for (let i = 0; i < total; i++) if (rows[i * width + k] >= observed - 1e-12) count++
      return (count + 1) / (total + 1)
    }
    const step = Math.ceil(n / 400)
    return {
      samples: total, seed: o.seed,
      pairs: pairs.map((p, k) => {
        const [x, y] = [scores.get(p.from)!, scores.get(p.to)!]
        const e = conditions.get(p.from)!.effects(y)
        return {
          ...p,
          ce: { d: e.ce, p: tail(2 * k, e.ce), minimum: minimum(e.corners) },
          cr: { d: e.cr, p: tail(2 * k + 1, e.cr), minimum: onLine(e.line) },
          line: e.line && [100 * e.line[0], e.line[1]],
          above: e.line ? x.reduce((s, v, i) => s + (y[i] > e.line![0] + e.line![1] * v + 1e-10 ? 1 : 0), 0) : 0,
          peers: e.corners.map((c) => ({ x: 100 * c.x, y: 100 * c.y, rows: lines.flatMap((r, i) => (x[i] === c.x && y[i] === c.y ? [r + 1] : [])) })),
        }
      }),
      points: Object.fromEntries([...scores].map(([id, v]) => [id, Array.from({ length: Math.ceil(n / step) }, (_, i) => Math.round(1000 * v[i * step]) / 10)])),
    }
  },
}
