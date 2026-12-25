import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { EngineSpec } from '../src/contract/engine.ts'
import { estimate } from '../src/core/estimate.ts'
import { fitSem } from '../src/core/sem.ts'
import { parseCsv } from '../src/data/import.ts'
import { casesFrom, readMatrix } from '../src/data/matrix.ts'

const g = JSON.parse(readFileSync(new URL('./golden/_cbsem.json', import.meta.url), 'utf8')) as { data: number[][] }
const names = Array.from({ length: 13 }, (_, i) => `x${i + 1}`)
const n = g.data[0].length
const mean = g.data.map((v) => v.reduce((a, b) => a + b, 0) / n)
const cov = g.data.map((a, i) => g.data.map((b, j) => a.reduce((s, v, r) => s + (v - mean[i]) * (b[r] - mean[j]), 0) / (n - 1)))
const cor = cov.map((r, i) => r.map((v, j) => v / Math.sqrt(cov[i][i] * cov[j][j])))
const read = (text: string) => readMatrix(parseCsv(new TextEncoder().encode(text)))
const A = (id: string, a: number, k: number) => ({ id, mode: 'A' as const, items: names.slice(a, a + k) })
const spec: EngineSpec = {
  indicators: names, interactions: [], scheme: 'path', missing: 'mean', maxIterations: 300, stopCriterion: 7,
  constructs: [A('c1', 0, 3), A('c2', 3, 3), A('c3', 6, 1), A('c4', 7, 3), A('c5', 10, 3)], paths: [['c1', 'c3'], ['c2', 'c3'], ['c5', 'c3'], ['c1', 'c4'], ['c2', 'c4'], ['c3', 'c4']],
}

describe('matriz no lugar dos dados', () => {
  it('reconhece a matriz inteira, um triângulo, vírgula decimal e as linhas de média, desvio-padrão e n', () => {
    const head = `;${names.join(';')}\n`
    const lower = head + cor.map((r, i) => [names[i], ...r.map((v, j) => (j <= i ? String(v).replace('.', ',') : ''))].join(';')).join('\n')
    const m = read(`${lower}\nMédia;${mean.join(';')}\nDP;${cov.map((r, i) => Math.sqrt(r[i])).join(';')}\nN;${n}\n`)!
    expect([m.kind, m.n, m.impossible]).toEqual(['correlation', n, false])
    cov.flat().forEach((v, i) => expect(m.S[i]).toBeCloseTo(v, 9))
    expect(read(cov.map((r, i) => (i ? '' : `${names.join(',')}\n`) + r.join(',')).join('\n'))!.kind).toBe('covariance')
  })
  it('tabela de artigo: raiz da AVE na diagonal, HTMT em cima, diagonal vazia', () => {
    const ave = [0.85, 0.81, 0.9]
    const r = [[1, 0.5, 0.4], [0.5, 1, 0.3], [0.4, 0.3, 1]]
    const csv = (cell: (i: number, j: number) => string | number, extra = '') => `;a;b;c\n${r.map((_, i) => [names[i] && 'abc'[i], ...r.map((_x, j) => cell(i, j))].join(';')).join('\n')}${extra}`
    const fornell = csv((i, j) => (i === j ? ave[i] : j < i ? r[i][j] : ''))
    const m = read(fornell)!
    expect([m.kind, m.unsure, m.upper]).toEqual(['correlation', true, false])
    expect([...m.S]).toEqual(r.flat())
    const other = readMatrix(parseCsv(new TextEncoder().encode(fornell)), 'covariance')!
    expect([other.kind, other.S[0]]).toEqual(['covariance', 0.85])
    // O desvio-padrão informado tira a dúvida.
    const small = read(csv((i, j) => (i === j ? ave[i] : r[i][j]), `\nDP;${ave.map(Math.sqrt).join(';')}`))!
    expect([small.kind, small.unsure]).toEqual(['covariance', false])
    const htmt = read(csv((i, j) => (i === j ? ave[i] : j < i ? r[i][j] : r[i][j] + 0.1)))!
    expect([htmt.upper, [...htmt.S]]).toEqual([true, r.flat()])
    const blank = read(csv((i, j) => (j < i ? r[i][j] : '')))!
    expect([blank.kind, [...blank.S]]).toEqual(['correlation', r.flat()])
  })
  it('não confunde dados comuns com matriz e aponta a impossível', () => {
    expect(read('a,b\n1,2\n3,4')).toBeNull()
    expect(read('a,b,c\n1,2,3\n3,4,5\n5,6,1\n2,2,2')).toBeNull()
    expect(read(',a,b,c\na,1,.9,-.9\nb,.9,1,.9\nc,-.9,.9,1')!.impossible).toBe(true)
  })
  it('PLS-SEM e CB-SEM saem iguais aos dos dados originais', () => {
    const m = read(cov.map((r, i) => (i ? '' : `${names.join(',')}\n`) + r.join(',')).join('\n'))!
    const data = casesFrom(m, n).map((c) => c.values as number[])
    const [a, b] = [estimate(spec, g.data), estimate(spec, data)]
    a.paths.flat().forEach((v, i) => { const w = b.paths.flat()[i]; if (v === null) expect(w).toBeNull(); else expect(w).toBeCloseTo(v, 7) })
    a.loadings.forEach((v, i) => expect(b.loadings[i]).toBeCloseTo(v!, 7))
    const [f, h] = [fitSem(spec, g.data), fitSem(spec, data)]
    expect(h.fit.chi2).toBeCloseTo(f.fit.chi2, 5)
    f.coefficients.forEach((c, i) => expect(h.coefficients[i].standard).toBeCloseTo(c.standard, 6))
  })
})
