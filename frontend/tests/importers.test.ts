import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { readFile, toTable } from '../src/data/import.ts'
import type { Column } from '../src/model/types.ts'

const bytes = (n: string) => readFileSync(new URL(`./files/${n}`, import.meta.url))
const expected = JSON.parse(bytes('esperado.json').toString()) as Record<string, (string | number | null)[]>
const load = async (n: string) => {
  const r = await readFile(new File([bytes(n)], n))
  return 'sheets' in r ? { columns: toTable(r.sheets[0].rows, { encoding: '', delimiter: '' }).columns, codes: [], sheets: r.sheets } : { columns: r.table.columns, codes: r.codes ?? [], sheets: [] }
}
const same = (columns: Column[], names: string[], change: (n: string, v: string | number | null) => string | number | null = (_n, v) => v) => {
  expect(columns.map((c) => c.name)).toEqual(names)
  for (const c of columns)
    c.values.forEach((v, i) => {
      const e = change(c.name, expected[c.name][i])
      const at = `${c.name}, linha ${i + 1}`
      if (typeof e === 'number') expect(v as number, at).toBeCloseTo(e, 9)
      else expect(v, at).toBe(typeof e === 'string' ? e.trimEnd() : e)
    })
}

describe('arquivos de outros programas, gravados pelo haven e pelo LibreOffice', () => {
  const all = Object.keys(expected)
  it.each(['b.sav', 'n.sav', 'z.zsav'])('SPSS: %s', async (f) => {
    const { columns, codes } = await load(f)
    // O intervalo de −3 a 0 foi declarado ausente no arquivo.
    same(columns, all, (n, v) => (n.startsWith('um_nome') && (v as number) <= 0 ? null : v))
    expect(codes).toEqual([99])
  })
  it.each(['v8.dta', 'v12.dta', 'v13.dta', 'v14.dta', 'v15.dta'])('Stata: %s', async (f) => {
    const { columns } = await load(f)
    same(columns.map((c) => (c.kind === 'text' ? { ...c, values: c.values.map((v) => v?.trimEnd() ?? null) } : c)), /v8|v12/.test(f) ? all.filter((n) => n !== 'longo') : all)
  })
  it.each(['p.xls', 'p.ods'])('planilha: %s', async (f) => {
    const { columns, sheets } = await load(f)
    expect(sheets.map((s) => s.name)).toEqual(['Dados', 'Outra'])
    same(columns, all)
  })
  it('arquivo que não é do formato dá erro, sem travar', async () => {
    for (const n of ['a.sav', 'a.dta', 'a.ods']) await expect(readFile(new File([new Uint8Array(900).fill(7)], n))).rejects.toThrow()
  })
})
