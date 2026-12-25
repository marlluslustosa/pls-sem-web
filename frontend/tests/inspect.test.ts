import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { emMoments, predictMissing } from '../src/core/em.ts'
import { allData } from '../src/stats/columns.ts'
import { inspectScript, inspectSection } from '../src/stats/inspect.report.ts'
import { inspect } from '../src/stats/inspect.ts'

const g = JSON.parse(readFileSync(new URL('./golden/_exame.json', import.meta.url), 'utf8'))
const names = Object.keys(g.data)
const data = names.map((k) => g.data[k] as (number | null)[])
const run = (d: (number | null)[][], own = names) => inspect.finish(null as never, d, { roles: { columns: own }, variables: own.map((name) => ({ name, role: 'columns' })) })
const near = (a: number, b: number, e = 1e-6, what = '') => expect(Math.abs(a - b) / Math.max(1, Math.abs(b)), `${what} ${a} ${b}`).toBeLessThan(e)

describe('exame dos dados', () => {
  const r = run(data)
  it('médias e covariâncias por EM, e a previsão dos ausentes', () => {
    const m = emMoments(data)!
    m.mean.forEach((v, i) => near(v, g.mu[i]))
    m.S.forEach((v, i) => near(v, g.sigma.flat()[i]))
    const filled = predictMissing(data, m)!
    const mine = data.flatMap((c, i) => c.flatMap((v, k) => (v === null && data.some((x) => x[k] !== null) ? [filled[i][k]!] : [])))
    const theirs = (g.imp as (number | null)[]).filter((v) => v !== null) as number[]
    expect(mine).toHaveLength(theirs.length)
    mine.forEach((v, i) => near(v, theirs[i], 1e-5))
  })
  it('Little, Mardia, Mahalanobis e Shapiro-Wilk iguais aos do R', () => {
    near(r.little!.stat, g.little.stat, 1e-4); expect(r.little!.df).toBe(g.little.df); near(r.little!.p, g.little.p, 1e-4)
    // O psych usa a covariância de divisor n − 1; a fórmula de Mardia (1970) usa n.
    const k = r.whole, f = k / (k - 1)
    near(r.mardia!.skewness, g.mardia.b1 * f ** 3); near(r.mardia!.skewStat, g.mardia.skew * f ** 3); near(r.mardia!.kurtosis, g.mardia.b2 * f ** 2)
    const D = new Map((g.linhas as number[]).map((l, i) => [l, g.D[i] as number]))
    expect(r.far!.length).toBeGreaterThan(0)
    for (const x of r.far!) near(x.distance, D.get(x.row)!)
    r.columns.forEach((c, i) => { near(c.w!, g.w[i]); near(c.p!, g.pw[i]) })
  })
  it('o texto sai inteiro nos dois idiomas, e o script R roda com os mesmos números', () => {
    for (const t of [(pt: string) => pt, (_: string, en: string) => en]) expect(JSON.stringify(inspectSection(r, t))).not.toMatch(/undefined|NaN/)
    const dir = mkdtempSync(join(tmpdir(), 'plsweb-r-'))
    try {
      writeFileSync(join(dir, 'd.csv'), allData({ revision: 'r', name: 'd', rows: r.n, missingCodes: [], columns: names.map((name, i) => ({ name, kind: 'number', values: data[i] })) }))
      writeFileSync(join(dir, 'm.R'), `todos <- read.csv("d.csv", check.names = FALSE, na.strings = "")\n${inspectScript(r, (pt) => pt, 'todos')}\ncat("M:", format(c(n * assimetria / 6, curtose), digits = 12), "\\n")`)
      const out = spawnSync('Rscript', ['m.R'], { cwd: dir, encoding: 'utf8' })
      expect(out.status, out.stderr).toBe(0)
      const [a, b] = /^M: (.*)$/m.exec(out.stdout)![1].trim().split(/\s+/).map(Number)
      near(a, r.mardia!.skewStat); near(b, r.mardia!.kurtosis)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
  it('acusa quem marcou a mesma resposta em tudo e vive sem ausentes', () => {
    const z = run([[1, 3, 5, 2, 4, 6, 1], [2, 3, 4, 2, 5, 6, 3], [1, 3, 4, 3, 4, 5, 2], [2, 3, 5, 1, 5, 6, 1]], ['a', 'b', 'c', 'd'])
    expect([z.flat, z.little, z.whole]).toEqual([[2], undefined, 7])
  })
})
