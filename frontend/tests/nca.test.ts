import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BEYOND, nca } from '../src/analyses/nca.ts'
import { ncaSection } from '../src/analyses/nca.report.ts'
import type { EngineData, EngineSpec } from '../src/contract/engine.ts'
import { translator } from '../src/i18n.ts'

const x = (a: number, n: number) => Array.from({ length: n }, (_, i) => `x${a + i}`)
const spec: EngineSpec = {
  indicators: x(1, 10), interactions: [], scheme: 'path', missing: 'mean', maxIterations: 1000, stopCriterion: 10,
  constructs: [{ id: 'c1', mode: 'A', items: x(1, 3) }, { id: 'c2', mode: 'A', items: x(4, 3) }, { id: 'c3', mode: 'A', items: x(7, 1) }, { id: 'c4', mode: 'A', items: x(8, 3) }],
  paths: [['c1', 'c3'], ['c2', 'c3'], ['c1', 'c4'], ['c2', 'c4'], ['c3', 'c4']],
}
const file = new URL('./golden/_nca.json', import.meta.url)
interface Golden { data: EngineData; pairs: { from: string; to: string; d: number[]; p: number[]; slope: number; above: [number]; ce: (number | null)[]; cr: (number | null)[]; peers: number }[] }

describe('análise de condição necessária', () => {
  const g: Golden = JSON.parse(readFileSync(file, 'utf8'))
  const o = { samples: 4000, seed: 1 }
  const r = nca.finish(spec, g.data, o, Float64Array.from([...nca.chunk(spec, g.data, o, 1, 1500), ...nca.chunk(spec, g.data, o, 1501, 4000)]))
  it.each(g.pairs.map((p) => [`${p.from} → ${p.to}`, p] as const))('%s: igual ao pacote NCA', (_, k) => {
    const p = r.pairs.find((q) => q.from === k.from && q.to === k.to)!
    expect(p.ce.d).toBeCloseTo(k.d[0], 6)
    expect(p.cr.d).toBeCloseTo(k.d[1], 6)
    expect(p.peers.flatMap((c) => c.rows)).toHaveLength(k.peers)
    expect(p.above).toBe(k.above[0])
    expect(Math.abs(p.ce.p! - k.p[0])).toBeLessThan(0.05)
    expect(Math.abs(p.cr.p! - k.p[1])).toBeLessThan(0.05)
    // O pacote arredonda a uma casa; “NN” e “NA” chegam como nulo.
    for (const [mine, theirs] of [[p.ce.minimum, k.ce], [p.cr.minimum, k.cr]] as const)
      mine.forEach((v, i) => (v === null || v === BEYOND ? expect(theirs[i], `nível ${i}`).toBeNull() : expect(Math.abs(v - theirs[i]!), `nível ${i}`).toBeLessThan(0.0501)))
  })
  it('gera a seção sem valores quebrados', () => {
    expect(JSON.stringify(ncaSection(r, translator('pt'), (id) => id))).not.toMatch(/NaN|undefined|Infinity/)
  })
})
