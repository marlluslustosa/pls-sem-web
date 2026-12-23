import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { engineSpecSchema, estimateSchema, type EngineData, type EngineSpec, type Estimate, type Prediction } from '../src/contract/engine.ts'
import { bootstrapChunk, bootstrapOriginal, summarize } from '../src/core/bootstrap.ts'
import { studentTwoTailed } from '../src/core/distributions.ts'
import { estimate } from '../src/core/estimate.ts'
import { predict } from '../src/core/predict.ts'
import { cutFolds, RRandom } from '../src/core/rng.ts'

const dir = new URL('./golden/', import.meta.url)
const load = (f: string) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'))
interface Golden {
  name: string
  spec: EngineSpec
  data: EngineData
  estimate: Estimate
  bootstrap: { seed: number; rows: (number | null)[][] }
  predict: Prediction[]
}
const cases: Golden[] = readdirSync(dir).filter((f) => !f.startsWith('_')).map(load)

/** Compara estruturas numéricas; `null` precisa coincidir com `null`. */
function close(actual: unknown, expected: unknown, tolerance: number, where = ''): void {
  if (Array.isArray(expected)) {
    expect((actual as unknown[]).length, where).toBe(expected.length)
    expected.forEach((e, i) => close((actual as unknown[])[i], e, tolerance, `${where}[${i}]`))
  } else if (expected && typeof expected === 'object') {
    for (const [k, e] of Object.entries(expected)) close((actual as Record<string, unknown>)[k], e, tolerance, `${where}.${k}`)
  } else if (typeof expected === 'number' && typeof actual === 'number') {
    if (!(Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected))))
      expect.fail(`${where}: núcleo ${actual}, seminr ${expected}`)
  } else expect(actual, where).toBe(expected)
}

describe('gerador aleatório do R', () => {
  const r = load('_r.json')
  it('sorteia as mesmas posições que sample()', () => {
    const g = new RRandom(42)
    expect(Array.from(g.permutation(344), (v) => v + 1)).toEqual(r.perm)
    expect(Array.from(g.withReplacement(1000, new Int32Array(1000)), (v) => v + 1)).toEqual(r.boot)
    expect(Array.from(g.permutation(65), (v) => v + 1)).toEqual(r.perm2)
  })
  it('divide os grupos como cut()', () => {
    for (const { n, k, g } of r.cut) expect(Array.from(cutFolds(n, k), (v) => v + 1), `n=${n} k=${k}`).toEqual(g)
  })
  it('calcula o valor-p da t de Student', () => {
    r.t.q.forEach((q: number, i: number) => expect(studentTwoTailed(q, 49)).toBeCloseTo(r.t.p[i], 12))
  })
})

describe.each(cases)('$name: núcleo igual ao seminr', (g) => {
  it('usa um pedido válido', () => {
    engineSpecSchema.parse(g.spec)
    estimateSchema.parse(g.estimate)
  })
  it('estimação e critérios de qualidade', () => {
    const { engine: _e, engineVersion: _v, ...expected } = g.estimate
    close(estimate(g.spec, g.data), expected, 1e-7)
  })
  it('subamostras do bootstrap', () => {
    const { rows, seed } = g.bootstrap
    const { layout } = bootstrapOriginal(g.spec, g.data)
    const got = bootstrapChunk(g.spec, g.data, seed, 1, rows.length)
    rows.forEach((row, i) => close(Array.from(got.subarray(i * layout.length, (i + 1) * layout.length)), row, 1e-7, `subamostra ${i + 1}`))
  })
  it('PLSpredict', () => {
    for (const p of g.predict) {
      const { engine: _e, ...expected } = p
      close(predict(g.spec, g.data, { folds: p.folds, reps: p.reps, seed: p.seed, technique: p.technique }), expected, 1e-7)
    }
  })
})

describe('valores publicados no livro (caps. 3 a 5)', () => {
  const get = (name: string) => cases.find((c) => c.name === name)!
  it('modelo simples', () => {
    const g = get('corp-simples')
    const e = estimate(g.spec, g.data) // COMP, LIKE, CUSA, CUSL
    expect(e.r2[2]).toBeCloseTo(0.295, 3)
    expect(e.r2[3]).toBeCloseTo(0.562, 3)
    expect([e.rhoA[0], e.rhoA[3], e.rhoA[1]].map((v) => +v!.toFixed(3))).toEqual([0.832, 0.839, 0.836])
    expect([e.rhoC[0], e.rhoC[3], e.rhoC[1]].map((v) => +v!.toFixed(3))).toEqual([0.865, 0.899, 0.899])
    expect([e.ave[0], e.ave[3], e.ave[1]].map((v) => +v!.toFixed(3))).toEqual([0.681, 0.748, 0.747])
    expect(e.htmt[0][2]).toBeCloseTo(0.465, 3)
  })
  it('bootstrap do modelo estendido: t de qual_6 a menos de 5% do livro', () => {
    const g = get('corp-estendido')
    const { layout, original } = bootstrapOriginal(g.spec, g.data)
    const k = layout.findIndex((p) => p.kind === 'weight' && p.from === 'x6')
    const B = 3000
    const all = bootstrapChunk(g.spec, g.data, 123, 1, B)
    const s = summarize(Float64Array.from({ length: B }, (_, i) => all[i * layout.length + k]), original[k], 0.05, 2)
    expect(s.original).toBeCloseTo(0.398, 3)
    expect(Math.abs(s.t! - 6.146) / 6.146).toBeLessThan(0.05)
  })
})
