import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { engineSpecSchema, type EngineData, type EngineSpec, type Estimate } from '../src/contract/engine.ts'
import { bootstrapChunk, bootstrapOriginal } from '../src/core/bootstrap.ts'
import { estimate } from '../src/core/estimate.ts'
import { predict } from '../src/core/predict.ts'
import { close } from './close.ts'

type Item = [item: string, construct: string, weight: number, loading: number]
interface Case {
  name: string; spec: EngineSpec; data: EngineData; estimate: Estimate & { lower: Estimate }; rows: number[][]
  predict: { technique: 'direct' | 'earliest'; [k: string]: unknown }[]
  native: { paths: [string, string, number][]; r2: [string, number][]; higher: Item[]; lower: Item[] }
}
const all: Case[] = JSON.parse(readFileSync(new URL('./golden/_ordem.json', import.meta.url), 'utf8'))
const plain = ({ engine: _e, engineVersion: _v, iterations: _i, ...e }: Partial<Estimate> & { [k: string]: unknown }) => e

describe('constructos de ordem superior em dois estágios', () => {
  it.each(all.map((c) => [c.name, c] as const))('%s: igual a higher_composite() do seminr', (_, c) => {
    expect(engineSpecSchema.safeParse(c.spec).success).toBe(true)
    const e = estimate(c.spec, c.data)
    const at = (id: string) => e.ids.indexOf(id)
    for (const [a, b, v] of c.native.paths) close(e.paths[at(a)][at(b)], v, 1e-7, `${a} ${b}`)
    for (const [k, v] of c.native.r2) close(e.r2[at(k)], v, 1e-7, `R² ${k}`)
    for (const [x, , w, l] of c.native.higher) close([e.weights[e.indicators.indexOf(x)], e.loadings[e.indicators.indexOf(x)]], [w, l], 1e-7, x)
    for (const [x, , w, l] of c.native.lower) close([e.lower!.weights[e.lower!.indicators.indexOf(x)], e.lower!.loadings[e.lower!.indicators.indexOf(x)]], [w, l], 1e-7, x)
  })
  it.each(all.map((c) => [c.name, c] as const))('%s: estimação, bootstrap e predição iguais ao motor em R', (_, c) => {
    const e = estimate(c.spec, c.data)
    const { lower, ...top } = c.estimate
    close(e, plain(top), 1e-6)
    close(e.lower, plain(lower), 1e-6, 'lower')
    const { layout, original } = bootstrapOriginal(c.spec, c.data)
    expect(original.length).toBe(layout.length)
    const got = bootstrapChunk(c.spec, c.data, 123, 1, c.rows.length)
    c.rows.forEach((row, i) => close(Array.from(got.subarray(i * layout.length, (i + 1) * layout.length)), row, 1e-6, `subamostra ${i + 1}`))
    for (const { engine: _x, ...p } of c.predict) close(predict(c.spec, c.data, { folds: 5, reps: 1, seed: 7, technique: p.technique }), p, 1e-6, p.technique)
  })
})
