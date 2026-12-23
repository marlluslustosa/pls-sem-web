import type { EngineData, EngineSpec, Prediction, Technique } from '../contract/engine.ts'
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
): Prediction {
  const m = prepare(spec, data)
  const { n, p, measured, interactions } = m
  const { c, items, antecedents } = m.full
  if (n < folds * 2) throw new ModelError('tooFewRows', 'poucas linhas para o número de grupos')
  const whole = estimateOriginal(m)
  const wide = p + interactions.length

  // Como no seminr, a validação cruzada parte dos dados já completados pela média.
  const D = new Float64Array(n * wide)
  const X = new Float64Array(n * p)
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < p; j++) {
      const v = m.X[i * p + j]
      X[i * p + j] = D[i * wide + j] = v === v ? v : whole.data.mean[j]
    }
    for (let j = p; j < wide; j++) D[i * wide + j] = whole.data.Z[i * wide + j] * whole.data.sd[j] + whole.data.mean[j]
  }
  const actual = items.map((I) => Float64Array.from({ length: n }, (_, i) => scoreOf(whole.data.Z, i * wide, I, whole.full.weights)))

  const endogenous = Array.from({ length: c }, (_, k) => k).filter((k) => antecedents[k].length)
  const targets = endogenous.flatMap((k) => Array.from(items[k]))
  const slot = new Map(targets.map((i, q) => [i, q]))
  const exogenousItems = Array.from({ length: c }, (_, k) => k)
    .filter((k) => !antecedents[k].length)
    .flatMap((k) => Array.from(items[k]))
  const order = topological(m.full)

  const pls = new Float64Array(n * targets.length)
  const lm = new Float64Array(n * targets.length)
  const naive = new Float64Array(n * targets.length)
  const scores = new Float64Array(n * c)
  const naiveScores = new Float64Array(n * c)

  const est = new Estimator(m)
  const rng = new RRandom(seed)
  const fold = cutFolds(n, folds)
  for (let rep = 0; rep < reps; rep++) {
    const perm = rng.permutation(n)
    for (let f = 0; f < folds; f++) {
      const train = perm.filter((_, i) => fold[i] !== f)
      const test = perm.filter((_, i) => fold[i] === f)
      if (!est.run(train, X)) throw new ModelError('singular', 'um dos grupos de treino não tem solução')
      const paths = est.full.paths()
      if (!paths) throw new ModelError('singular', 'um dos grupos de treino não tem solução')
      const { mean, sd } = est.data
      const lmTrain = interactions.length ? standardize(D, wide, train) : est.data
      if (!lmTrain) throw new ModelError('zeroVariance', 'indicador constante em um grupo de treino')
      const lmFits = endogenous.map((k) => {
        const xs = technique === 'direct' ? Array.from(antecedents[k]).flatMap((a) => Array.from(items[a])) : exogenousItems
        return { xs, coefficients: regressSkippingAliased(lmTrain.S, wide, xs, items[k]) }
      })
      const meanScore = endogenous.map((k) => train.reduce((t, r) => t + actual[k][r], 0) / train.length)
      const z = new Float64Array(wide)
      const zl = new Float64Array(wide)
      const s = new Float64Array(c)
      for (const row of test) {
        for (let j = 0; j < p; j++) z[j] = (X[row * p + j] - mean[j]) / sd[j]
        interactions.forEach((it, q) => {
          const product =
            scoreOf(z, 0, m.first.items[it.iv], est.first.weights) *
            scoreOf(z, 0, m.first.items[it.moderator], est.first.weights)
          z[p + q] = (product - mean[p + q]) / sd[p + q]
        })
        for (let j = 0; j < wide; j++) zl[j] = (D[row * wide + j] - lmTrain.mean[j]) / lmTrain.sd[j]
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
          items[k].forEach((i, q) => {
            const at = row * targets.length + slot.get(i)!
            pls[at] += s[k] * est.full.loading(i) * sd[i] + mean[i]
            let v = 0
            for (let x = 0; x < xs.length; x++) v += coefficients[q][x] * zl[xs[x]]
            lm[at] += v * lmTrain.sd[i] + lmTrain.mean[i]
            naive[at] += lmTrain.mean[i]
          })
        })
      }
      onProgress?.(rep * folds + f + 1, reps * folds)
    }
  }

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
      .filter((i) => i < p)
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
  }
}

