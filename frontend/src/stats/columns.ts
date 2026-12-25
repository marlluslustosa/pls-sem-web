import { isMissing, type Column, type Dataset } from '../model/types.ts'
import type { DataOptions, Variable } from './types.ts'

const text = (v: string | number | null) => (typeof v === 'string' ? v.trim() || null : v)
/** Valores de uma coluna, com os códigos de ausente e os textos em branco já trocados. */
export const valuesOf = (d: Dataset, c: Column): (number | string | null)[] =>
  c.values.map((v) => (typeof v === 'number' && isMissing(v, d.missingCodes) ? null : text(v)))
/** Valores diferentes, em ordem numérica ou alfabética. */
export const levelsOf = (d: Dataset, c: Column): string[] => {
  const seen = [...new Set(valuesOf(d, c).filter((v) => v !== null))]
  return (c.kind === 'number' ? (seen as number[]).sort((a, b) => a - b) : (seen as string[]).sort((a, b) => a.localeCompare(b))).map(String)
}

/** O pedido do cálculo: as colunas escolhidas, com as categorias trocadas pela posição na lista. */
export function gather(d: Dataset, o: DataOptions): { variables: Variable[]; data: (number | null)[][] } {
  const variables: Variable[] = []
  const data: (number | null)[][] = []
  for (const [role, names] of Object.entries(o.roles)) for (const name of names) {
    const c = d.columns.find((x) => x.name === name)
    if (!c) throw new Error(name)
    const values = valuesOf(d, c)
    if (c.kind === 'text' || o.categorical?.includes(name)) {
      const levels = levelsOf(d, c)
      const at = new Map(levels.map((v, i) => [v, i]))
      variables.push({ name, role, levels })
      data.push(values.map((v) => (v === null ? null : at.get(String(v))!)))
    } else {
      variables.push({ name, role })
      data.push(values as (number | null)[])
    }
  }
  return { variables, data }
}
/** Revisão dos dados, códigos e opções: é o que pode mudar o resultado. A ordem das opções não conta: abrir um projeto pode trocá-la. */
export const dataKey = (d: Dataset, id: string, o: DataOptions): string =>
  JSON.stringify([d.revision, d.missingCodes, id, Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)))])

// ------------------------------------------------------------------ código R
/** Nome de coluna em uma fórmula do R. */
export const tick = (name: string): string => `\`${name.replace(/\\/g, '\\\\').replace(/`/g, '\\`')}\``
export const text2r = (s: string): string => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`
export const list2r = (v: string[]): string => `c(${v.map(text2r).join(', ')})`
/** Todas as colunas em CSV, como o script as lê. */
export function allData(d: Dataset): string {
  const quote = (s: string) => `"${s.replaceAll('"', '""')}"`
  const columns = d.columns.map((c) => valuesOf(d, c))
  return [d.columns.map((c) => quote(c.name)).join(','), ...Array.from({ length: d.rows }, (_, r) => columns.map((c) => { const v = c[r]; return v === null ? '' : typeof v === 'number' ? String(v) : quote(v) }).join(','))].join('\n') + '\n'
}
