import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { simulation, sizesFor } from '../src/analyses/simulation.ts'
import { simulationSection } from '../src/analyses/simulation.report.ts'
import type { EngineSpec } from '../src/contract/engine.ts'

const load = (f: string) => JSON.parse(readFileSync(new URL(`./golden/${f}.json`, import.meta.url), 'utf8'))
const g = load('_simulacao')
const x = (a: number, n: number) => Array.from({ length: n }, (_, i) => `x${a + i}`)
const spec: EngineSpec = {
  indicators: x(1, 10), interactions: [], scheme: 'path', missing: 'casewise', maxIterations: 300, stopCriterion: 7,
  constructs: [{ id: 'c1', mode: 'A', items: x(1, 3) }, { id: 'c2', mode: 'A', items: x(4, 3) }, { id: 'c3', mode: 'A', items: x(7, 1) }, { id: 'c4', mode: 'A', items: x(8, 3) }],
  paths: [['c1', 'c3'], ['c2', 'c3'], ['c1', 'c4'], ['c2', 'c4'], ['c3', 'c4']],
}

describe('simulação de Monte Carlo, contra a mesma simulação com o seminr', () => {
  it.each([['cheia', 100], ['fraca', 75]] as const)('%s: valores da população, poder, média e cobertura', { timeout: 120_000 }, (name, strength) => {
    const o = { samples: 300, seed: 123, strength, extra: 150 }
    const r = simulation.finish(spec, g.dados, o, simulation.chunk(spec, g.dados, o, 1, o.samples))
    const k = r.sizes.indexOf(150)
    const e = g[name]
    r.paths.forEach((p, j) => {
      expect(Math.abs(p.value - e.valor[j]), `valor ${j}`).toBeLessThan(1e-5)
      // Sorteios diferentes: quatro erros-padrão da diferença entre as duas proporções.
      const near = (a: number, b: number, what: string) => { const m = (a + b) / 2; expect(Math.abs(a - b), `${what} ${j}: ${a} ${b}`).toBeLessThan(4 * Math.sqrt((2 * Math.max(m * (1 - m), 0.004)) / 300)) }
      near(p.at[k].power, e.poder[j], 'poder')
      near(p.at[k].coverage, e.cobertura[j], 'cobertura')
      expect(Math.abs(p.at[k].mean - e.media[j]), `média ${j}`).toBeLessThan(0.025)
    })
    if (strength < 100) r.paths.forEach((p, j) => expect(Math.abs(p.value - 0.75 * g.cheia.valor[j])).toBeLessThan(0.02))
  })
  it('o relatório sai limpo nos dois idiomas e diz quantas pessoas planejar', () => {
    const o = { samples: 40, seed: 3, strength: 100, extra: 0 }
    const r = simulation.finish(spec, g.dados, o, simulation.chunk(spec, g.dados, o, 1, 40))
    for (const k of [0, 1]) {
      const s = simulationSection(r, (...v: [string, string]) => v[k], (id) => id.toUpperCase())
      expect(JSON.stringify(s)).not.toMatch(/undefined|NaN|Infinity/)
      expect(s.advice[0]).toMatch(k ? /plan for about \d+ people|Not even with/ : /planeje cerca de \d+ pessoas|Nem com/)
    }
  })
  it('dividir em blocos dá o mesmo resultado', () => {
    const o = { samples: 6, seed: 5, strength: 100, extra: 0 }
    expect([...simulation.chunk(spec, g.dados, o, 1, 2), ...simulation.chunk(spec, g.dados, o, 3, 6)]).toEqual([...simulation.chunk(spec, g.dados, o, 1, 6)])
  })
  it('os tamanhos incluem o dos dados e vão até onde o caminho fraco deve aparecer', () => {
    const s = sizesFor(344, [0.42, 0.12, 0.01], 20)
    expect(s).toContain(344)
    expect(s.at(-1)).toBeGreaterThan(544)
    expect(sizesFor(40, [0.3], 20)[0]).toBeGreaterThanOrEqual(20)
    expect(sizesFor(5000, [0.3], 20)).toContain(5000)
  })
  it('moderação, ordem superior e PLSc rodam com a força cheia', { timeout: 60_000 }, () => {
    for (const s of [{ ...spec, consistent: true as const }, { ...spec, interactions: [{ id: 'i9', iv: 'c1', moderator: 'c2' }], paths: [...spec.paths, ['i9', 'c4'] as [string, string]] }]) {
      const o = { samples: 12, seed: 5, strength: 60, extra: 0 }
      const r = simulation.finish(s as EngineSpec, g.dados, o, simulation.chunk(s as EngineSpec, g.dados, o, 1, 12))
      expect(r.strength).toBe(100)
      expect(r.paths.every((p) => p.at.every((a) => Number.isFinite(a.power)))).toBe(true)
    }
  })
})
