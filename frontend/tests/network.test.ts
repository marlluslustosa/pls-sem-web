import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ebicGlasso, influence, pathCentrality, predictability, strength, walktrap } from '../src/core/network.ts'
import { polychoricMatrix } from '../src/core/polychoric.ts'
import { isingFit } from '../src/core/ising.ts'
import { correlations } from '../src/stats/factor.ts'
import { network, networks } from '../src/stats/network.ts'
import { ranks } from '../src/stats/ranks.ts'

const g = JSON.parse(readFileSync(new URL('./golden/_redes.json', import.meta.url), 'utf8'))
const items: string[] = g.itens
const column = (k: string, n = 1e9): number[] => g.dados[k].slice(0, n)
/** Triângulo de baixo, por colunas, como o R devolve. */
const lower = (m: Float64Array, p: number) => Array.from({ length: p }, (_, j) => Array.from({ length: p - j - 1 }, (_, k) => m[(j + k + 1) * p + j])).flat()
const all = (a: number[], b: number[], tol = 1e-6) => { expect(a.length).toBe(b.length); a.forEach((v, i) => expect(Math.abs(v - b[i]), `posição ${i}: ${v} e ${b[i]}`).toBeLessThan(tol)) }
const same = (a: number[], b: number[]) => { for (let i = 0; i < a.length; i++) for (let j = 0; j < i; j++) expect(a[i] === a[j]).toBe(b[i] === b[j]) }

describe('redes de correlações parciais, contra glasso, qgraph e igraph', () => {
  const cases: [string, number, number, boolean][] = [['tudo', 1e9, 0.5, false], ['pequena', 250, 0.5, false], ['gama0', 250, 0, false], ['spearman', 250, 0.5, true]]
  it.each(cases)('%s: ligações, penalidade, centralidade, previsão e comunidades', (key, n, gamma, order) => {
    const X = items.map((k) => { const v = column(k, n); return order ? [...ranks(v).r] : v })
    const p = items.length
    const { R } = correlations(X)
    const v = ebicGlasso(R, p, X[0].length, gamma)!
    const e = g[key]
    all(lower(v.net, p), e.arestas)
    expect(lower(v.net, p).map((x) => x !== 0)).toEqual(e.arestas.map((x: number) => x !== 0))
    all([v.lambda], [e.lambda], 1e-10); all([v.ebic], [e.ebic], 1e-4)
    all(strength(v.net, p), e.forca); all(influence(v.net, p), e.influencia)
    const path = pathCentrality(v.net, p)
    all(path.closeness, e.proximidade); all(path.betweenness, e.intermediacao)
    all(predictability(v.K, R, p), e.r2)
    const w = walktrap(v.net, p)
    all([w.modularity], [e.modularidade]); same(w.groups, e.walktrap)
  })
  it('com o limiar, somem as ligações fracas', () => {
    const { R } = correlations(items.map((k) => column(k, 250)))
    all(lower(ebicGlasso(R, 25, 250, 0, true)!.net, 25), g.limiar)
  })
  it('respostas de sim ou não: rede de Ising igual à do IsingFit', () => {
    const v = isingFit(items.slice(0, 10).map((k) => column(k, 800).map((x) => (x > 3 ? 1 : 0))), 0.25)!
    // O glmnet para com tolerância 1e-7 na verossimilhança: a terceira casa pode variar.
    all(lower(v.net, 10), g.ising.arestas, 2e-3)
    expect(lower(v.net, 10).map((x) => x !== 0)).toEqual(g.ising.arestas.map((x: number) => x !== 0))
    all(v.thresholds, g.ising.limiares, 2e-3)
  })
  it('correlação policórica', () => {
    const p = 8
    const X = items.slice(0, p).map((k) => column(k, 250))
    const { R } = correlations(X)
    polychoricMatrix(Float64Array.from({ length: 250 * p }, (_, i) => X[i % p][Math.floor(i / p)]), R, p, p, 250)
    all(lower(ebicGlasso(R, p, 250, 0.5)!.net, p), g.policorica.arestas, 1e-3)
  })
  it('precisão: a força se mantém como no bootnet, e a mesma semente repete tudo', { timeout: 120_000 }, () => {
    const names = items
    const o = { roles: { items: names }, method: 'pearson' as const, search: 'usual' as const, samples: 200, seed: 1, variables: names.map((name) => ({ name, role: 'items' })) }
    const data = names.map((k) => column(k, 250))
    const t = performance.now()
    const rows = network.chunk(null as never, data as never, o, 1, 400)
    const t2 = performance.now()
    const v = network.finish(null as never, data as never, o, rows)
    if (process.env.TEMPO) console.log('400 redes', t2 - t, 'fim', performance.now() - t2, v.cs, v.counts, v.stable)
    // O CS anda em degraus de 0,078: aceita um degrau e meio para cada lado do bootnet.
    expect(Math.abs(v.cs.strength - g.cs.strength)).toBeLessThan(0.12)
    expect(Math.abs(v.cs.edges - g.cs.edge)).toBeLessThan(0.12)
    expect([...network.chunk(null as never, data as never, o, 211, 212)]).toEqual([...rows.slice(210 * 300, 212 * 300)])
    for (const e of v.edges) expect(e.low).toBeLessThanOrEqual(e.high)
  })
  it('comparação de grupos: diferenças iguais às do NetworkComparisonTest e valores-p próximos', { timeout: 120_000 }, () => {
    const names = items.slice(0, 10)
    const side = (s: number, n: number) => (g.dados.gender as number[]).flatMap((v, i) => (v === s ? [i] : [])).slice(0, n)
    const at = [...side(1, 300), ...side(2, 350)]
    const o = { roles: { items: names, group: ['gender'] }, method: 'pearson' as const, search: 'usual' as const, samples: 400, seed: 1, variables: [...names.map((name) => ({ name, role: 'items' })), { name: 'gender', role: 'group' }] }
    const data = [...names, 'gender'].map((k) => at.map((i) => g.dados[k][i]))
    const v = networks.finish(null as never, data as never, o, networks.chunk(null as never, data as never, o, 1, 400))
    all([v.structure.value, v.overall.value, v.overall.first, v.overall.second], [g.nct.M, g.nct.S, ...g.nct.forcas], 1e-3)
    // Sorteios diferentes: compara dentro de três erros-padrão de cada lado.
    for (const [a, b] of [[v.structure.p, g.nct.pM], [v.overall.p, g.nct.pS]]) expect(Math.abs(a - b)).toBeLessThan(3 * Math.sqrt(b * (1 - b) * (1 / 400 + 1 / 500)))
  })
})
