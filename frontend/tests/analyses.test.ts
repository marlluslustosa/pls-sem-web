import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { computeOf } from '../src/analyses/compute.ts'
import type { ExactFit } from '../src/analyses/exactFit.ts'

const read = (n: string) => JSON.parse(readFileSync(new URL(`./golden/${n}.json`, import.meta.url), 'utf8'))
interface Reference { name: string; saturated: boolean; srmr: number[]; dUls: number[]; dG: number[] }

describe('teste de ajuste exato', () => {
  const c = computeOf('exactFit')
  for (const name of ['corp-simples', 'sorteado-01']) {
    const { spec, data } = read(name)
    const o = { samples: 600, seed: 123 }
    const r = c.finish(spec, data, o, c.chunk(spec, data, o, 1, 600)) as ExactFit
    // O sorteio é outro: a comparação com o cSEM admite a variação de Monte Carlo.
    for (const g of (read('_ajuste_exato') as Reference[]).filter((x) => x.name === name))
      it(`${name}: limites próximos aos do cSEM (${g.saturated ? 'saturado' : 'estimado'})`, () => {
        const mine = r[g.saturated ? 'saturated' : 'estimated']
        for (const k of ['srmr', 'dUls', 'dG'] as const) {
          expect(Math.abs(mine[k].hi95 / g[k][0] - 1)).toBeLessThan(k === 'dUls' ? 0.12 : 0.06)
        }
      })
  }
  it('dividir o trabalho não muda o resultado', () => {
    const { spec, data } = read('sorteado-01')
    const o = { samples: 20, seed: 5 }
    const all = c.chunk(spec, data, o, 1, 20)
    expect([...c.chunk(spec, data, o, 1, 8), ...c.chunk(spec, data, o, 9, 20)]).toEqual([...all])
  })
})
