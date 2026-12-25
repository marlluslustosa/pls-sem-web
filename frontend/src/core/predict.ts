import type { EngineData, EngineSpec, Prediction, Technique } from '../contract/engine.ts'
import { studentTwoTailed } from './distributions.ts'
import { estimateOriginal } from './estimate.ts'
import { regressSkippingAliased } from './linalg.ts'
import { ModelError, prepare, type Structure } from './model.ts'
import { cutFolds, RRandom } from './rng.ts'
import { Estimator, scoreOf, standardize } from './solver.ts'

export interface PredictOptions {
  folds: number
  reps: number
  seed: number
  technique: Technique
}

function topological(s: Structure): number[] {
  const left = s.antecedents.map((a) => a.length)
  const queue = left.flatMap((v, k) => (v === 0 ? [k] : []))
  const out: number[] = []
  while (queue.length) {
    const k = queue.shift()!
    out.push(k)
    for (const j of s.successors[k]) if (--left[j] === 0) queue.push(j)
  }
  return out
}

/** Teste t pareado entre as perdas, por constructo e no modelo inteiro (Sharma et al., 2023). */
function cvpat(losses: Float64Array[], ids: string[]): NonNullable<Prediction['cvpat']> {
  const q = ids.length
  const n = losses[0].length / q
  const row = (construct: string | null, pick: (v: Float64Array, i: number) => number) => {
    const mean = losses.map((v) => { let s = 0; for (let i = 0; i < n; i++) s += pick(v, i) / n; return s })
    const test = (other: number) => {
      const gap = mean[0] - mean[other]
      let ss = 0
      for (let i = 0; i < n; i++) ss += (pick(losses[0], i) - pick(losses[other], i) - gap) ** 2
      const t = gap / Math.sqrt(ss / (n - 1) / n)
      return Number.isFinite(t) ? { t, p: studentTwoTailed(t, n - 1) } : { t: null, p: null }
    }
    const [a, b] = [test(1), test(2)]
    return { construct, pls: mean[0], lm: mean[1], mean: mean[2], tLm: a.t, pLm: a.p, tMean: b.t, pMean: b.p }
  }
  const all = (v: Float64Array, i: number) => { let s = 0; for (let k = 0; k < q; k++) s += v[i * q + k] / q; return s }
  return [...ids.map((id, k) => row(id, (v, i) => v[i * q + k])), ...(q > 1 ? [row(null, all)] : [])]
}

/**
 * PLSpredict por validação cruzada. Difere do seminr 2.5.0 em dois pontos,
 * ambos defeitos do pacote:
 *  - cada repetição sorteia uma nova divisão (lá, `reps` repete a mesma);
 *  - o termo de interação entra na escala em que o coeficiente foi estimado.
 * Com uma repetição e sem moderação, os números são idênticos.
 */
export function predict(
  spec: EngineSpec,
  data: EngineData,
  { folds, reps, seed, technique }: PredictOptions,
  onProgress?: (done: number, total: number) => void,
  /** Perda do PLS por caso (linhas) e constructo (colunas), para comparar modelos. */
  onLosses?: (constructs: string[], losses: Float64Array) => void,
): Prediction {
  // O PLS consistente corrige parâmetros, não escores: a predição usa o PLS comum.
  const m = prepare({ ...spec, consistent: undefined, correlations: undefined }, data)
  const { n, p, measured, interactions } = m
  const { c, items, antecedents } = m.full
  if (n < folds * 2) throw new ModelError('tooFewRows', 'poucas linhas para o número de grupos')
  const whole = estimateOriginal(m)
  const wide = p + interactions.length
  // A regressão linear parte sempre de indicadores observados: no lugar dos escores
  // das dimensões entram os indicadores delas, em colunas próprias de D.
  const raw = new Map((m.lower?.scores ?? []).map((s) => [s.column, m.lower!.m.full.items[s.construct]]))
  const extra = new Map([...raw.values()].flatMap((I) => Array.from(I)).map((j, k) => [j, wide + k]))
  const W = wide + extra.size
  const observed = (I: ArrayLike<number>) => Array.from(I).flatMap((i) => (raw.has(i) ? Array.from(raw.get(i)!, (j) => extra.get(j)!) : [i]))

  // Como no seminr, a validação cruzada parte dos dados já completados pela média.
  const D = new Float64Array(n * W)
  const X = new Float64Array(n * p)
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < p; j++) {
      const v = m.X[i * p + j]
      X[i * p + j] = D[i * W + j] = v === v ? v : whole.data.mean[j]
    }
    for (let j = p; j < wide; j++) D[i * W + j] = whole.data.Z[i * wide + j] * whole.data.sd[j] + whole.data.mean[j]
  }
  const XL = m.lower ? Float64Array.from(m.lower.m.X, (v, i) => (v === v ? v : whole.lower!.data.mean[i % m.lower!.m.p])) : null
  if (XL) for (let i = 0; i < n; i++) for (const [j, at] of extra) D[i * W + at] = XL[i * m.lower!.m.p + j]
  const actual = items.map((I) => Float64Array.from({ length: n }, (_, i) => scoreOf(whole.data.Z, i * wide, I, whole.full.weights)))

  const endogenous = Array.from({ length: c }, (_, k) => k).filter((k) => antecedents[k].length)
  const targets = endogenous.flatMap((k) => Array.from(items[k]))
  const slot = new Map(targets.map((i, q) => [i, q]))
  const exogenousItems = Array.from({ length: c }, (_, k) => k)
    .filter((k) => !antecedents[k].length)
    .flatMap((k) => observed(items[k]))
  const order = topological(m.full)

  const pls = new Float64Array(n * targets.length)
  const lm = new Float64Array(n * targets.length)
  const naive = new Float64Array(n * targets.length)
  const scores = new Float64Array(n * c)
  const naiveScores = new Float64Array(n * c)

  // Perda por caso e constructo, para o CVPAT; só conta quem tem indicadores observados.
  const judged = endogenous.filter((k) => k < measured && !Array.from(items[k]).some((i) => raw.has(i)))
  const losses = [0, 1, 2].map(() => new Float64Array(n * judged.length))

  const est = new Estimator(m)
  const rng = new RRandom(seed)
  const fold = cutFolds(n, folds)
  for (let rep = 0; rep < reps; rep++) {
    const perm = rng.permutation(n)
    for (let f = 0; f < folds; f++) {
      const train = perm.filter((_, i) => fold[i] !== f)
      const test = perm.filter((_, i) => fold[i] === f)
      if (!est.run(train, X, XL)) throw new ModelError('singular', 'um dos grupos de treino não tem solução')
      const paths = est.full.paths()
      if (!paths) throw new ModelError('singular', 'um dos grupos de treino não tem solução')
      const { mean, sd } = est.data
      // Escores das dimensões com os pesos do treino, para não vazar informação do teste.
      if (m.lower && XL) {
        const { full, data: low } = est.lower!
        const q = m.lower.m.p
        const row = new Float64Array(q)
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < q; j++) row[j] = (XL[i * q + j] - low.mean[j]) / low.sd[j]
          for (const { column, construct } of m.lower.scores) X[i * p + column] = D[i * W + column] = scoreOf(row, 0, m.lower.m.full.items[construct], full.weights)
        }
      }
      const lmTrain = interactions.length || extra.size ? standardize(D, W, train) : est.data
      if (!lmTrain) throw new ModelError('zeroVariance', 'indicador constante em um grupo de treino')
      const lmFits = endogenous.map((k) => {
        const xs = technique === 'direct' ? Array.from(antecedents[k]).flatMap((a) => observed(items[a])) : exogenousItems
        return { xs, coefficients: regressSkippingAliased(lmTrain.S, W, xs, items[k]) }
      })
      const meanScore = endogenous.map((k) => train.reduce((t, r) => t + actual[k][r], 0) / train.length)
      const z = new Float64Array(wide)
      const zl = new Float64Array(W)
      const s = new Float64Array(c)
      for (const row of test) {
        for (let j = 0; j < p; j++) z[j] = (X[row * p + j] - mean[j]) / sd[j]
        interactions.forEach((it, q) => {
          const product =
            scoreOf(z, 0, m.first.items[it.iv], est.first.weights) *
            scoreOf(z, 0, m.first.items[it.moderator], est.first.weights)
          z[p + q] = (product - mean[p + q]) / sd[p + q]
        })
        for (let j = 0; j < W; j++) zl[j] = (D[row * W + j] - lmTrain.mean[j]) / lmTrain.sd[j]
        for (let k = 0; k < c; k++) s[k] = scoreOf(z, 0, items[k], est.full.weights)
        const source = Float64Array.from(s)
        for (const k of order) {
          if (!antecedents[k].length) continue
          let v = 0
          for (const a of antecedents[k]) v += paths[a * c + k] * (technique === 'direct' ? source[a] : s[a])
          s[k] = v
        }
        endogenous.forEach((k, e) => {
          scores[row * c + k] += s[k]
          naiveScores[row * c + k] += meanScore[e]
          const { xs, coefficients } = lmFits[e]
          const place = judged.indexOf(k)
          items[k].forEach((i, q) => {
            const at = row * targets.length + slot.get(i)!
            const predicted = s[k] * est.full.loading(i) * sd[i] + mean[i]
            pls[at] += predicted
            let v = 0
            for (let x = 0; x < xs.length; x++) v += coefficients[q][x] * zl[xs[x]]
            const linear = v * lmTrain.sd[i] + lmTrain.mean[i]
            lm[at] += linear
            naive[at] += lmTrain.mean[i]
            if (place >= 0) [predicted, linear, lmTrain.mean[i]].forEach((g, w) => (losses[w][row * judged.length + place] += (X[row * p + i] - g) ** 2 / items[k].length / reps))
          })
        })
      }
      onProgress?.(rep * folds + f + 1, reps * folds)
    }
  }

  onLosses?.(judged.map((k) => m.ids[k]), losses[0])
  const metrics = (value: (row: number) => number, predicted: (row: number) => number, base: (row: number) => number) => {
    let ss = 0
    let abs = 0
    let ref = 0
    for (let i = 0; i < n; i++) {
      const e = value(i) - predicted(i) / reps
      ss += e * e
      abs += Math.abs(e)
      ref += (value(i) - base(i) / reps) ** 2
    }
    return { rmse: Math.sqrt(ss / n), mae: abs / n, q2: 1 - ss / ref }
  }
  const usedIds = spec.constructs.flatMap((x) => x.items)
  const T = targets.length
  return {
    engine: 'core',
    folds,
    reps,
    technique,
    seed,
    items: targets
      // Termos de interação e dimensões não são indicadores observados.
      .filter((i) => i < p && !m.lower?.scores.some((s) => s.column === i))
      .map((i) => {
        const q = slot.get(i)!
        const value = (r: number) => X[r * p + i]
        const base = (r: number) => naive[r * T + q]
        const a = metrics(value, (r) => pls[r * T + q], base)
        const b = metrics(value, (r) => lm[r * T + q], base)
        return {
          indicator: usedIds[i],
          construct: m.ids[m.full.own[i]],
          q2: a.q2,
          plsRmse: a.rmse,
          plsMae: a.mae,
          lmRmse: b.rmse,
          lmMae: b.mae,
        }
      }),
    constructs: endogenous
      .filter((k) => k < measured)
      .map((k) => {
        const a = metrics((r) => actual[k][r], (r) => scores[r * c + k], (r) => naiveScores[r * c + k])
        return { construct: m.ids[k], q2: a.q2, rmse: a.rmse, mae: a.mae }
      }),
    cvpat: judged.length ? cvpat(losses, judged.map((k) => m.ids[k])) : undefined,
  }
}

