import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { bootstrapChunk, bootstrapOriginal, summarize } from '../src/core/bootstrap.ts'
import { estimate } from '../src/core/estimate.ts'
import { defaultSettings, type Dataset, type Model } from '../src/model/types.ts'
import { toEngine } from '../src/model/toEngine.ts'
import type { BootstrapSummary } from '../src/state/project.ts'
import { rData, rObjects, rScript, safeNames } from '../src/report/rcode.ts'

const file = JSON.parse(readFileSync(new URL('../public/examples/influencer_data.json', import.meta.url), 'utf8')) as { columns: { name: string; values: number[] }[] }
const rename = (n: string) => (n === 'pq_1' ? 'Qualidade percebida (1)' : n)
const dataset: Dataset = {
  revision: 'x', name: 'x', rows: 222, missingCodes: [],
  columns: file.columns.map((c) => ({ name: rename(c.name), kind: 'number', values: c.values })),
}
const seq = (p: string, n: number) => Array.from({ length: n }, (_, i) => rename(`${p}${i + 1}`))
const c = (id: string, name: string, mode: 'A' | 'B', items: string[]) => ({ id, name, mode, items, x: 0, y: 0, side: 'left' as const })
const model: Model = {
  id: 'm', name: 'Teste\nstop("quebrou o comentário")', notes: [],
  constructs: [c('s', 'SIC', 'B', seq('sic_', 7)), c('q', 'Satisfação "A" * x', 'A', seq('pq_', 4)), c('m', 'PIC', 'A', seq('pic_', 5)), c('p', 'PI', 'A', seq('pi_', 5)), c('w', 'wtp', 'A', ['wtp'])],
  paths: [['s', 'q'], ['s', 'p'], ['q', 'p'], ['m', 'p'], ['p', 'w']].map(([source, target], i) => ({ id: `r${i}`, source, target })),
  moderations: [{ id: 'z', path: 'r2', moderator: 'm' }],
}

describe('código R gerado', () => {
  it('gera nomes seguros e sem repetição', () => {
    expect(safeNames(['Satisfação "A"', 'satisfacao A', '1x', 'COMP'])).toEqual(['Satisfacao_A', 'satisfacao_A_2', 'v_1x', 'COMP'])
  })
  const hasR = spawnSync('Rscript', ['-e', 'library(seminr)']).status === 0
  // O script inteiro, como o usuário o baixa, nos dois idiomas.
  it.skipIf(!hasR).each([['pt', 0], ['en', 1]] as const)('roda com Rscript e repete os números da tela (%s)', { timeout: 90_000 }, (_, k) => {
    const t = (...text: [string, string]) => text[k]
    const o = rObjects(t)
    const input = toEngine(model, dataset, defaultSettings)
    const e = estimate(input.spec, input.data)
    const B = 30
    const dir = mkdtempSync(join(tmpdir(), 'plsweb-r-'))
    try {
      const script = rScript(input, { modelName: model.name, bootstrap: { samples: B, seed: 7, alpha: 0.05, tails: 2 } as BootstrapSummary }, t)
      writeFileSync(join(dir, o.dataFile), rData(input))
      writeFileSync(join(dir, o.scriptFile), `${script}
cat("\\nR2:", format(${o.model}$rSquared["Rsq", ], digits = 12), "\\n")
x <- unclass(summary(bootstrap)$bootstrapped_paths)
for (i in seq_len(nrow(x))) cat("B:", format(x[i, 1:3], digits = 12), "\\n")`)
      const r = spawnSync('Rscript', [o.scriptFile], { cwd: dir, encoding: 'utf8' })
      expect(r.status, r.stderr).toBe(0)
      const lines = (key: string) => [...r.stdout.matchAll(new RegExp(`^${key}: (.*)$`, 'gm'))].map((m) => m[1].trim().split(/\s+/).map(Number))
      const [r2] = lines('R2')
      const mine = e.r2.filter((v): v is number => v !== null)
      expect(r2).toHaveLength(mine.length)
      for (const v of mine) expect(Math.min(...r2.map((w) => Math.abs(w - v)))).toBeLessThan(1e-7)
      // Original, média e desvio-padrão de cada caminho, com a mesma semente.
      const { layout, original } = bootstrapOriginal(input.spec, input.data)
      const all = bootstrapChunk(input.spec, input.data, 7, 1, B)
      const rows = lines('B')
      const paths = layout.flatMap((p, i) => (p.kind === 'path' ? [i] : []))
      expect(rows).toHaveLength(paths.length)
      for (const i of paths) {
        const s = summarize(Float64Array.from({ length: B }, (_, b) => all[b * layout.length + i]), original[i], 0.05, 2)
        expect(Math.min(...rows.map((w) => Math.max(Math.abs(w[0] - s.original!), Math.abs(w[1] - s.mean!), Math.abs(w[2] - s.sd!))))).toBeLessThan(1e-6)
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
