import { isMissing, type Column, type Dataset } from '../model/types.ts'
import type { GroupsOptions } from './groups.ts'
import type { Descriptor } from './scores.ts'

/** Uma coluna que pode separar os casos, com o tamanho de cada grupo. */
export interface Grouping {
  column: string
  groups: { name: string; n: number }[]
  /** Coluna numérica com muitos valores, dividida na mediana. */
  cut?: number
}
const valueOf = (c: Column, r: number, codes: number[]): string | number | null => {
  const v = c.values[r]
  return c.kind === 'number' ? (isMissing(v as number | null, codes) ? null : v) : ((v as string | null)?.trim() || null)
}
/** Nomes dos lados de uma divisão na mediana, iguais nos dois idiomas. */
const sides = (cut: number) => [`≤ ${cut}`, `> ${cut}`]

/** Colunas que servem para formar grupos, as mais prováveis primeiro. */
export function groupings(d: Dataset, used: Set<string>): Grouping[] {
  const out: (Grouping & { rank: number })[] = []
  for (const c of d.columns) {
    // Um indicador do modelo não separa grupos: ele já faz parte do que se compara.
    if (used.has(c.name)) continue
    const count = new Map<string | number, number>()
    for (let r = 0; r < d.rows; r++) {
      const v = valueOf(c, r, d.missingCodes)
      if (v !== null) count.set(v, (count.get(v) ?? 0) + 1)
    }
    if (count.size < 2) continue
    if (count.size <= 10) {
      const groups = [...count].sort(([a], [b]) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b)))).map(([v, n]) => ({ name: String(v), n }))
      if (groups.filter((g) => g.n >= 10).length >= 2) out.push({ column: c.name, groups, rank: c.kind === 'text' ? 0 : count.size })
    } else if (c.kind === 'number') {
      const all = [...count].flatMap(([v, n]) => Array<number>(n).fill(v as number)).sort((a, b) => a - b)
      const cut = all[Math.floor((all.length - 1) / 2)]
      const low = all.filter((v) => v <= cut).length
      const [a, b] = sides(cut)
      if (low >= 10 && all.length - low >= 10) out.push({ column: c.name, cut, groups: [{ name: a, n: low }, { name: b, n: all.length - low }], rank: 20 })
    }
  }
  return out.sort((a, b) => a.rank - b.rank).map(({ rank: _r, ...g }) => g)
}

/** Colunas com muitos grupos de várias pessoas, como turma ou loja. */
export function clusters(d: Dataset, used: Set<string>): { column: string; groups: number }[] {
  return d.columns.filter((c) => !used.has(c.name)).flatMap((c) => {
    const seen = new Set<string | number>()
    let n = 0
    for (let r = 0; r < d.rows; r++) { const v = valueOf(c, r, d.missingCodes); if (v !== null) { seen.add(v); n++ } }
    return seen.size >= 5 && seen.size <= n / 2 ? [{ column: c.name, groups: seen.size, rank: c.kind === 'text' ? 0 : 1 }] : []
  }).sort((a, b) => a.rank - b.rank).map(({ column, groups }) => ({ column, groups }))
}
/** Grupo de cada linha, de 0 em diante; nulo quando falta. */
export function clusterOf(d: Dataset, column: string): (number | null)[] {
  const c = d.columns.find((x) => x.name === column)
  const at = new Map<string | number, number>()
  return Array.from({ length: d.rows }, (_, r) => { const v = c ? valueOf(c, r, d.missingCodes) : null; if (v === null) return null; if (!at.has(v)) at.set(v, at.size); return at.get(v)! })
}

/** Grupo de cada linha: 1, 2 ou 0, para quem fica de fora. */
export function membership(d: Dataset, o: GroupsOptions): number[] {
  const c = d.columns.find((x) => x.name === o.column)
  return Array.from({ length: d.rows }, (_, r) => {
    const v = c ? valueOf(c, r, d.missingCodes) : null
    if (v === null) return 0
    if (o.cut !== undefined) return (v as number) <= o.cut ? 1 : 2
    return String(v) === o.a ? 1 : String(v) === o.b ? 2 : 0
  })
}

/** Todas as colunas que podem descrever um segmento, com o grupo de cada linha. */
export const descriptors = (d: Dataset, used: Set<string>): Descriptor[] =>
  groupings(d, used).map((g) => {
    const c = d.columns.find((x) => x.name === g.column)!
    const at = new Map(g.groups.map((x, i) => [x.name, i + 1]))
    return {
      column: g.column, names: g.groups.map((x) => x.name),
      member: Array.from({ length: d.rows }, (_, r) => {
        const v = valueOf(c, r, d.missingCodes)
        return v === null ? 0 : g.cut !== undefined ? ((v as number) <= g.cut ? 1 : 2) : (at.get(String(v)) ?? 0)
      }),
    }
  })
