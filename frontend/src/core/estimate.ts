import type { EngineData, EngineSpec, Estimate } from '../contract/engine.ts'
import { blindfold } from './blindfold.ts'
import { eigenSymmetric, modelFit } from './fit.ts'
import { ipma, type Ipma } from './ipma.ts'
import { submatrix, vifs } from './linalg.ts'
import { lowerScores, ModelError, prepare, type Prepared } from './model.ts'
import { Estimator, htmt, rhoA, scoreOf, totalEffects } from './solver.ts'

export const CORE_VERSION = '3.0'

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
    if (est.first.inadmissible || est.full.inadmissible) throw new ModelError('inadmissible', 'ρA não positivo no PLS consistente')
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
  const used = spec.constructs.flatMap((x) => x.items)
  // Com constructo de ordem superior, os escores das dimensões ficam fixos.
  spec = { ...spec, indicators: used, dimensions: undefined }
  const position = new Map(used.map((id, j) => [id, j]))
  const rows: EngineData = used.map((id) => {
    const j = position.get(id)
    return Array.from({ length: m.n }, (_, i) => (j === undefined || Number.isNaN(m.X[i * m.p + j]) ? null : m.X[i * m.p + j]))
  })
  if (m.w) rows.push(Array.from(m.w))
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
  if (m.lower) {
    const lower = estimatePrepared(m.lower.spec, m.lower.m)
    return { ...estimatePrepared(spec, m, { m: m.lower.m, value: lower.ipma! }), lower }
  }
  return estimatePrepared(spec, m)
}

/** Correlações entre os escores, sem a correção do PLS consistente. */
function scoreCorrelations(S: Float64Array, p: number, items: Int32Array[], w: Float64Array): Float64Array {
  const c = items.length
  const out = new Float64Array(c * c)
  for (let a = 0; a < c; a++) for (let b = 0; b < c; b++) for (const i of items[a]) for (const j of items[b]) out[a * c + b] += w[i] * w[j] * S[i * p + j]
  const sd = Array.from({ length: c }, (_, k) => Math.sqrt(out[k * c + k]))
  return out.map((v, k) => v / (sd[Math.floor(k / c)] * sd[k % c]))
}

function estimatePrepared(spec: EngineSpec, m: Prepared, below?: { m: Prepared; value: Ipma }): Estimate {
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

  const H2 = new Float64Array(measured * measured)
  htmt(est.data.S, est.data.width, items, measured, H2, true)

  // O ajuste usa o modelo sem os termos de interação, que não têm indicadores próprios.
  const { first } = est
  const firstPaths = first.paths()
  const S1 = submatrix(est.data.S, est.data.width, identity(p))

  const alpha: Num[] = []
  const rho: Num[] = []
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
      rho.push(null)
      rhoC.push(null)
      ave.push(null)
      continue
    }
    const q = I.length
    let sum = 0
    let sumL = 0
    let sumL2 = 0
    for (const x of I) {
      const l = full.loading(x)
      sumL += l
      sumL2 += l * l
      for (const y of I) sum += est.data.S[x * est.data.width + y]
    }
    alpha.push(clean((q / (q - 1)) * (1 - q / sum)))
    rho.push(clean(rhoA(est.data.S, est.data.width, I, full.weights).rho))
    rhoC.push(clean(sumL ** 2 / (sumL ** 2 + (q - sumL2))))
    ave.push(clean(sumL2 / q))
  }

  const vifInner: Num[][] = grid(() => null)
  for (let k = 0; k < c; k++) {
    const ant = antecedents[k]
    if (ant.length) vifs(submatrix(full.C, c, ant), ant.length).forEach((v, q) => (vifInner[ant[q]][k] = v))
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
    crossLoadings: grid((i, k) => clean(full.cross(i, k)), p),
    paths: grid((a, b) => (antecedents[b].includes(a) ? clean(paths[a * c + b]) : null)),
    totalEffects: grid((a, b) => (total[a * c + b] !== 0 ? clean(total[a * c + b]) : null)),
    r2,
    r2adj,
    f2: fSquared(spec, m, r2),
    alpha,
    rhoA: rho,
    rhoC,
    ave,
    htmt: grid((a, b) => (a < b && b < measured ? clean(H[a * measured + b]) : null)),
    constructCorrelations: grid((a, b) => clean(full.C[a * c + b])),
    vifItems,
    vifInner,
    htmt2: grid((a, b) => (a < b && b < measured ? clean(H2[a * measured + b]) : null)),
    fit: firstPaths
      ? modelFit({
          s: first.s, S: S1, n, weights: first.weights, loadings: Float64Array.from({ length: p }, (_, i) => first.loading(i)), R: first.C, paths: firstPaths,
          r2: first.s.antecedents.flatMap((ant, k) => (ant.length ? [first.r2(k, firstPaths)] : [])),
        })
      : undefined,
    // Com moderação, a influência de um constructo depende do outro, e o mapa não se aplica.
    ipma: m.interactions.length ? undefined : ipma(m, est, total, below),
    q2: blindfold(spec, m),
    bias: { harman: clean(Math.max(...eigenSymmetric(S1, p).values) / p), vif: vifs(scoreCorrelations(S1, p, first.s.items, first.weights), measured).map((v) => (v === null ? null : clean(v))) },
  }
}

/**
 * Escores dos constructos, para exportação e gráficos. `products` traz a média e
 * o desvio-padrão do produto que forma cada termo de interação, antes de padronizar,
 * e a faixa observada do moderador.
 */
export function constructScores(
  spec: EngineSpec,
  data: EngineData,
): { ids: string[]; scores: number[][]; products: Map<string, { mean: number; sd: number; range: [number, number] }> } {
  const m = prepare(spec, data)
  const est = estimateOriginal(m)
  const { width, Z, mean, sd } = est.data
  // As dimensões dos constructos de ordem superior vêm depois, com os escores do primeiro estágio.
  const lower = m.lower && est.lower ? { ids: m.lower.scores.map((s) => m.lower!.m.ids[s.construct]), scores: lowerScores(m.lower, est.lower).map((s) => Array.from(s)) } : { ids: [], scores: [] }
  const range = (I: Int32Array): [number, number] => {
    const v = Array.from({ length: m.n }, (_, r) => scoreOf(Z, r * width, I, est.full.weights))
    return [v.reduce((a, b) => Math.min(a, b)), v.reduce((a, b) => Math.max(a, b))]
  }
  return {
    ids: [...m.ids, ...lower.ids],
    scores: [...m.full.items.map((I) =>
      Array.from({ length: m.n }, (_, r) => {
        let s = 0
        for (const i of I) s += est.full.weights[i] * Z[r * width + i]
        return s
      }),
    ), ...lower.scores],
    products: new Map(m.interactions.map((it, k) => [m.ids[it.index], { mean: mean[m.p + k], sd: sd[m.p + k], range: range(m.full.items[it.moderator]) }])),
  }
}
