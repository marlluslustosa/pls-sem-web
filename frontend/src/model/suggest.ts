/** Prefixo comum sem numeração: `comp_1`, `comp_2` → `COMP`. */
export function suggestName(items: string[]): string {
  if (!items.length) return ''
  const prefix = items.reduce((a, b) => {
    let i = 0
    while (i < a.length && i < b.length && a[i].toLowerCase() === b[i].toLowerCase()) i++
    return a.slice(0, i)
  })
  const clean = (items.length === 1 ? items[0] : prefix).replace(/[\s_.-]*\d*[\s_.-]*$/, '')
  return clean.toUpperCase()
}

export interface Group {
  name: string
  items: string[]
}

/**
 * Agrupa colunas por prefixo seguido de número. Colunas sem número só formam
 * grupo de item único quando estão sozinhas e não são prefixo de outro bloco.
 */
export function groupByPrefix(columns: string[]): Group[] {
  const groups = new Map<string, string[]>()
  for (const c of columns) {
    const m = /^(.*?)[\s_.-]*\d+$/.exec(c)
    const key = (m && m[1] ? m[1] : c).toLowerCase()
    groups.set(key, [...(groups.get(key) ?? []), c])
  }
  return [...groups.values()].map((items) => ({ name: suggestName(items), items }))
}
