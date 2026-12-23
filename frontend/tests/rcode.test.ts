import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { estimate } from '../src/core/estimate.ts'
import { defaultSettings, type Dataset, type Model } from '../src/model/types.ts'
import { toEngine } from '../src/model/toEngine.ts'
import { rData, rScript, safeNames } from '../src/report/rcode.ts'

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
  it.skipIf(!hasR)('roda com Rscript e repete os números da tela', { timeout: 60_000 }, () => {
    const input = toEngine(model, dataset, defaultSettings)
    const e = estimate(input.spec, input.data)
    const dir = mkdtempSync(join(tmpdir(), 'plsweb-r-'))
    try {
      // O bootstrap do script é o mesmo código já conferido; aqui basta a estimação.
      const script = rScript(input, { modelName: model.name, bootstrap: null }, (pt) => pt)
      const [body] = script.split('# Bootstrapping')
      writeFileSync(join(dir, 'dados.csv'), rData(input))
      writeFileSync(join(dir, 'modelo.R'), `${body}\ncat("\\nR2:", format(modelo$rSquared["Rsq", ], digits = 12), "\\nB:", format(as.vector(modelo$path_coef[, "PI"]), digits = 12), "\\n")`)
      const r = spawnSync('Rscript', ['modelo.R'], { cwd: dir, encoding: 'utf8' })
      expect(r.status, r.stderr).toBe(0)
      const line = (k: string) => new RegExp(`^${k}: (.*)$`, 'm').exec(r.stdout)![1].trim().split(/\s+/).map(Number)
      const r2 = e.r2.filter((v): v is number => v !== null)
      expect(line('R2')).toHaveLength(r2.length)
      for (const v of r2) expect(Math.min(...line('R2').map((w) => Math.abs(w - v)))).toBeLessThan(1e-7)
      const pi = e.ids.indexOf(input.constructId.p)
      for (const row of e.paths) if (row[pi] !== null) expect(Math.min(...line('B').map((w) => Math.abs(w - row[pi]!)))).toBeLessThan(1e-7)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
