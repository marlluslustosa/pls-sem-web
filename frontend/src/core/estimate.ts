import type { EngineData, EngineSpec, Estimate } from '../contract/engine.ts'
import { submatrix, vifs } from './linalg.ts'
import { ModelError, prepare, type Prepared } from './model.ts'
import { Estimator, htmt, totalEffects } from './solver.ts'

export const CORE_VERSION = '1.0'

type Num = number | null
const clean = (v: number): Num => (Number.isFinite(v) ? v : null)

export function identity(n: number): Int32Array {
  return Int32Array.from({ length: n }, (_, i) => i)
}

/** Estima a amostra original ou explica por que não foi possível. */
export function estimateOriginal(m: Prepared): Estimator {
  const est = new Estimator(m)
  if (!est.run(identity(m.n))) {
    if (!est.data) throw new ModelError('zeroVariance', 'indicador sem variância')
    throw new ModelError('singular', 'matriz singular: há indicadores ou constructos redundantes')
  }
  return est
}

/** Modelo sem um caminho, descartando os constructos que ficarem isolados. */
function specWithout(spec: EngineSpec, from: string, to: string): EngineSpec {
  const paths = spec.paths.filter(([a, b]) => !(a === from && b === to))
  const linked = new Set(paths.flat())
  return {
    ...spec,
    paths,
    missing: 'mean',
    constructs: spec.constructs.filter((c) => linked.has(c.id)),
    interactions: spec.interactions.filter((i) => linked.has(i.id)),
  }
}

/** f² como no seminr: reestima o modelo inteiro sem o caminho e compara o R². */
function fSquared(spec: EngineSpec, m: Prepared, r2: Num[]): Num[][] {
  const { c, antecedents } = m.full
  // Mesmas linhas da estimação principal, mesmo com exclusão de casos.
  const position = new Map(spec.constructs.flatMap((x) => x.items).map((id, j) => [id, j]))
  const rows: EngineData = spec.indicators.map((id) => {
    const j = position.get(id)
    return Array.from({ length: m.n }, (_, i) => (j === undefined || Number.isNaN(m.X[i * m.p + j]) ? null : m.X[i * m.p + j]))
  })
  const out: Num[][] = Array.from({ length: c }, () => Array<Num>(c).fill(null))
  for (let to = 0; to < c; to++) {
    // O efeito principal não pode sair enquanto a interação que o usa estiver no modelo.
    const locked = new Set(
      m.interactions.filter((i) => antecedents[to].includes(i.index)).flatMap((i) => [i.iv, i.moderator]),
    )
    for (const from of antecedents[to]) {
      const full = r2[to]
      if (locked.has(from) || full === null) continue
      let reduced = 0
      if (antecedents[to].length > 1) {
        const reducedSpec = specWithout(spec, m.ids[from], m.ids[to])
        const rm = prepare(reducedSpec, rows)
        const est = new Estimator(rm)
        const paths = est.run(identity(rm.n)) ? est.full.paths() : null
        if (!paths) continue
        reduced = est.full.r2(rm.ids.indexOf(m.ids[to]), paths)
      }
      out[from][to] = clean((full - reduced) / (1 - full))
    }
  }
  return out
}

export function estimate(spec: EngineSpec, data: EngineData): Estimate {
  const m = prepare(spec, data)
  const est = estimateOriginal(m)
  const { full } = est
  const { c, items, antecedents, modeB } = m.full
  const { p, measured, n } = m
  const paths = est.paths()
  const std = full.paths()
  if (!paths || !std) throw new ModelError('singular', 'antecedentes perfeitamente correlacionados')
  const grid = (f: (a: number, b: number) => Num, rows = c, cols = c): Num[][] =>
    Array.from({ length: rows }, (_, a) => Array.from({ length: cols }, (_, b) => f(a, b)))

  const r2: Num[] = Array.from({ length: c }, (_, k) => (antecedents[k].length ? clean(full.r2(k, std)) : null))
  const r2adj = r2.map((v, k) => (v === null ? null : clean(1 - ((1 - v) * (n - 1)) / (n - antecedents[k].length - 1))))
  const total = totalEffects(paths, c)

  const H = new Float64Array(measured * measured)
  htmt(est.data.S, est.data.width, items, measured, H)

  const alpha: Num[] = []
  const rhoA: Num[] = []
  const rhoC: Num[] = []
  const ave: Num[] = []
  const vifItems: Num[] = Array<Num>(p).fill(null)
  for (let k = 0; k < c; k++) {
    const I = items[k]
    const single = I.length < 2 || k >= measured
    if (k < measured) {
      const block = submatrix(est.data.S, est.data.width, I)
      vifs(block, I.length).forEach((v, q) => (vifItems[I[q]] = v))
    }
    // Consistência interna não se aplica a item único, a formativo nem a interação.
    if (single || modeB[k]) {
      alpha.push(null)
      rhoA.push(null)
      rhoC.push(null)
      ave.push(null)
      continue
    }
    const q = I.length
    let sum = 0
    let ww = 0
    let wSw = 0
    let wwNon = 0
    let sumL = 0
    let sumL2 = 0
    for (let a = 0; a < q; a++) {
      const wa = full.weights[I[a]]
      const l = full.loading(I[a])
      ww += wa * wa
      sumL += l
      sumL2 += l * l
      for (let b = 0; b < q; b++) {
        const s = est.data.S[I[a] * est.data.width + I[b]]
        sum += s
        if (a !== b) {
          const wb = full.weights[I[b]]
          wSw += wa * s * wb
          wwNon += wa * wa * wb * wb
        }
      }
    }
    alpha.push(clean((q / (q - 1)) * (1 - q / sum)))
    rhoA.push(clean((ww * ww * wSw) / wwNon))
    rhoC.push(clean(sumL ** 2 / (sumL ** 2 + (q - sumL2))))
    ave.push(clean(sumL2 / q))
  }

  const vifInner: Num[][] = grid(() => null)
  for (let k = 0; k < c; k++) {
    const ant = antecedents[k]
    if (ant.length) vifs(submatrix(full.R, c, ant), ant.length).forEach((v, q) => (vifInner[ant[q]][k] = v))
  }

  return {
    engine: 'core',
    engineVersion: CORE_VERSION,
    n,
    iterations: full.iterations,
    converged: full.converged && est.first.converged,
    ids: m.ids,
    indicators: spec.constructs.flatMap((x) => x.items),
    weights: Array.from(full.weights.subarray(0, p), clean),
    loadings: Array.from({ length: p }, (_, i) => clean(full.loading(i))),
    crossLoadings: grid((i, k) => clean(full.SW[i * c + k]), p),
    paths: grid((a, b) => (antecedents[b].includes(a) ? clean(paths[a * c + b]) : null)),
    totalEffects: grid((a, b) => (total[a * c + b] !== 0 ? clean(total[a * c + b]) : null)),
    r2,
    r2adj,
    f2: fSquared(spec, m, r2),
    alpha,
    rhoA,
    rhoC,
    ave,
    htmt: grid((a, b) => (a < b && b < measured ? clean(H[a * measured + b]) : null)),
    constructCorrelations: grid((a, b) => clean(full.R[a * c + b])),
    vifItems,
    vifInner,
  }
}

/**
 * Escores dos constructos, para exportação e gráficos. `products` traz a média e
 * o desvio-padrão do produto que forma cada termo de interação, antes de padronizar.
 */
export function constructScores(
  spec: EngineSpec,
  data: EngineData,
): { ids: string[]; scores: number[][]; products: Map<string, { mean: number; sd: number }> } {
  const m = prepare(spec, data)
  const est = estimateOriginal(m)
  const { width, Z, mean, sd } = est.data
  return {
    ids: m.ids,
    scores: m.full.items.map((I) =>
      Array.from({ length: m.n }, (_, r) => {
        let s = 0
        for (const i of I) s += est.full.weights[i] * Z[r * width + i]
        return s
      }),
    ),
    products: new Map(m.interactions.map((it, k) => [m.ids[it.index], { mean: mean[m.p + k], sd: sd[m.p + k] }])),
  }
}
