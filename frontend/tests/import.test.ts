import { describe as group, expect, it } from 'vitest'
import { describe, guessMissingCodes, parseCodes, parseCsv, parseNumber, toTable } from '../src/data/import.ts'

const bytes = (s: string) => new TextEncoder().encode(s)

group('leitura de números', () => {
  it.each([
    ['1,5', 1.5], ['1.5', 1.5], ['1.234,56', 1234.56], ['1,234.56', 1234.56], ['-99', -99], ['−3', -3], ['1e-3', 0.001], ['.5', 0.5],
    ['12a', null], ['', null], ['1,2,3', null], ['Infinity', null], ['2024-01-01', null],
  ])('%s', (text, value) => expect(parseNumber(text)).toBe(value))
})

group('CSV', () => {
  it('separa por ponto e vírgula, com vírgula decimal, BOM e célula vazia', () => {
    const t = parseCsv(bytes('\uFEFFa;b;c\r\n1,5;x;2\r\n;y;3\r\n'))
    expect(t).toMatchObject({ rows: 2, delimiter: ';', decimalComma: true, encoding: 'UTF-8', generatedHeader: false })
    expect(t.columns).toEqual([
      { name: 'a', kind: 'number', values: [1.5, null] }, { name: 'b', kind: 'text', values: ['x', 'y'] }, { name: 'c', kind: 'number', values: [2, 3] },
    ])
  })
  it('reconhece Windows-1252', () => {
    const t = parseCsv(Uint8Array.from([0x72, 0x65, 0x67, 0x69, 0xe3, 0x6f, 0x2c, 0x78, 0x0a, 0x31, 0x2c, 0x32, 0x0a]))
    expect(t.encoding).toBe('Windows-1252')
    expect(t.columns.map((c) => c.name)).toEqual(['região', 'x'])
  })
  it('lê a instrução sep= do Excel e campos com quebra de linha', () => {
    const t = parseCsv(bytes('sep=,\n"a, b",c\n"1","2\n3"\n'))
    expect(t.columns.map((c) => c.name)).toEqual(['a, b', 'c'])
    expect(t.columns[1].values).toEqual(['2\n3'])
  })
  it('sem cabeçalho, cria V1, V2; nomes repetidos ganham sufixo', () => {
    expect(parseCsv(bytes('1,2\n3,4\n')).columns.map((c) => c.name)).toEqual(['V1', 'V2'])
    const t = parseCsv(bytes('q,q,q_2\n1,2,3\n'))
    expect(t.columns.map((c) => c.name)).toEqual(['q', 'q_2', 'q_2_2'])
    expect(t.renamed).toHaveLength(2)
  })
  it('arquivo vazio ou só com cabeçalho é erro', () => {
    expect(() => parseCsv(bytes(''))).toThrow()
    expect(() => parseCsv(bytes('a,b\n'))).toThrow()
  })
  it('uma coluna só, sem separador', () => {
    const t = parseCsv(bytes('nota\n1\n2\n'))
    expect(t.columns).toEqual([{ name: 'nota', kind: 'number', values: [1, 2] }])
  })
})

group('planilha', () => {
  it('aceita células numéricas, datas e colunas vazias', () => {
    const t = toTable([['a', null, 'd'], [1, null, new Date('2026-01-02T00:00:00Z')], [2.5, null, null]], { encoding: 'XLSX', delimiter: '' })
    expect(t.columns).toEqual([{ name: 'a', kind: 'number', values: [1, 2.5] }, { name: 'd', kind: 'text', values: ['2026-01-02', null] }])
  })
})

group('ausentes e descritivas', () => {
  it('campo de códigos vazio não apaga os zeros dos dados', () => {
    expect(parseCodes('')).toEqual([])
    expect(parseCodes('  ')).toEqual([])
    expect(parseCodes('-99; 0 -99 x -1,5')).toEqual([-99, 0, -1.5])
  })
  it('sugere −99, mas não um −9 plausível', () => {
    expect(guessMissingCodes([{ name: 'a', kind: 'number', values: [1, 7, -99] }, { name: 'b', kind: 'number', values: [-9, -3, 4] }])).toEqual([-99])
  })
  it.each([
    [[1, 2, 7, null], 'ordinal'], [[0, 1, 1], 'binary'], [[1.5, 2, 3], 'metric'], [[18, 45, 70], 'metric'],
  ])('deduz a escala de %j', (values, scale) => expect(describe({ name: 'a', kind: 'number', values }, []).scale).toBe(scale))
  it('ignora ausentes e usa curtose em excesso', () => {
    const d = describe({ name: 'a', kind: 'number', values: [1, 2, 3, 4, 5, -99, null] }, [-99])
    expect(d).toMatchObject({ valid: 5, missing: 2, mean: 3, median: 3, min: 1, max: 5, skewness: 0 })
    expect(d.sd).toBeCloseTo(Math.sqrt(2.5), 12)
    expect(d.kurtosis).toBeCloseTo(1.7 - 3, 12)
  })
})
