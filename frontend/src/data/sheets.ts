import { strFromU8, unzipSync } from 'fflate'
import type { Sheet } from './import.ts'

type Value = string | number | boolean | null

// -------------------------------------------------------------------------- ODS
const entity: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const plain = (s: string) =>
  s.replace(/<text:s(?: text:c="(\d+)")?\/>/g, (_, n: string) => ' '.repeat(Number(n || 1))).replace(/<[^>]+>/g, '')
    .replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, h: string, d: string, k: string) => (h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(Number(d)) : (entity[k] ?? m)))

/** Planilha do LibreOffice e do OpenOffice. */
export function readOds(bytes: Uint8Array): Sheet[] {
  const file = unzipSync(bytes, { filter: (f) => f.name === 'content.xml' })['content.xml']
  if (!file) throw new Error('format')
  const xml = strFromU8(file)
  const attr = (tag: string, name: string) => new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1]
  return [...xml.matchAll(/<table:table (?:[^>]*[^/])?>([\s\S]*?)<\/table:table>/g)].map((m) => {
    const rows: Value[][] = []
    for (const r of m[1].matchAll(/<table:table-row([^>]*?)(?:\/>|>([\s\S]*?)<\/table:table-row>)/g)) {
      const cells: Value[] = []
      for (const c of (r[2] ?? '').matchAll(/<table:(?:covered-)?table-cell([^>]*?)(?:\/>|>([\s\S]*?)<\/table:(?:covered-)?table-cell>)/g)) {
        const type = attr(c[1], 'office:value-type')
        // Comentários da célula não fazem parte do valor.
        const text = [...(c[2] ?? '').replace(/<office:annotation[\s\S]*?<\/office:annotation>/g, '').matchAll(/<text:p[^>]*>([\s\S]*?)<\/text:p>/g)].map((x) => plain(x[1])).join(' ')
        const v: Value = !type ? null
          : ['float', 'percentage', 'currency'].includes(type) ? Number(attr(c[1], 'office:value'))
          : type === 'boolean' ? attr(c[1], 'office:boolean-value') === 'true'
          : type === 'date' ? (attr(c[1], 'office:date-value') ?? text).slice(0, 10) : text
        const n = Number(attr(c[1], 'table:number-columns-repeated') ?? 1)
        // A última célula vazia costuma se repetir até o fim da planilha.
        if (v === null && n > 1000) break
        for (let k = 0; k < n; k++) cells.push(v)
      }
      while (cells.length && cells.at(-1) === null) cells.pop()
      const n = Number(attr(r[1], 'table:number-rows-repeated') ?? 1)
      if (cells.length || n < 1000) for (let k = 0; k < n; k++) rows.push([...cells])
    }
    return { name: plain(attr(m[0], 'table:name') ?? ''), rows }
  })
}

// -------------------------------------------------------------------------- XLS
/** Fluxo "Workbook" de dentro do arquivo composto da Microsoft. */
function workbookStream(bytes: Uint8Array): Uint8Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (bytes.length < 512 || view.getUint32(0, false) !== 0xd0cf11e0) throw new Error('format')
  const size = 1 << view.getUint16(30, true)
  const int = (p: number) => view.getInt32(p, true)
  const sector = (n: number) => 512 + n * size + (size > 512 ? size - 512 : 0)
  const fatSectors = Array.from({ length: 109 }, (_, i) => int(76 + i * 4)).filter((n) => n >= 0)
  for (let next = int(68), guard = 0; next >= 0 && guard < 10000; guard++) {
    const p = sector(next)
    for (let i = 0; i < size / 4 - 1; i++) if (int(p + i * 4) >= 0) fatSectors.push(int(p + i * 4))
    next = int(p + size - 4)
  }
  const fat = fatSectors.flatMap((n) => Array.from({ length: size / 4 }, (_, i) => int(sector(n) + i * 4)))
  const chain = (start: number, table: number[], unit: number, at: (n: number) => Uint8Array) => {
    const parts: Uint8Array[] = []
    for (let n = start; n >= 0 && parts.length <= table.length; n = table[n]) parts.push(at(n))
    const out = new Uint8Array(parts.length * unit)
    parts.forEach((x, i) => out.set(x, i * unit))
    return out
  }
  const big = (n: number) => bytes.subarray(sector(n), sector(n) + size)
  const folder = chain(int(48), fat, size, big)
  const f = new DataView(folder.buffer)
  const entries = Array.from({ length: folder.length / 128 }, (_, i) => {
    const p = i * 128
    const n = Math.max(0, f.getUint16(p + 64, true) - 2)
    return { name: new TextDecoder('utf-16le').decode(folder.subarray(p, p + n)), type: folder[p + 66], start: f.getInt32(p + 116, true), size: f.getUint32(p + 120, true) }
  })
  const book = entries.find((e) => e.type === 2 && /^(workbook|book)$/i.test(e.name))
  if (!book) throw new Error('format')
  if (book.size >= view.getUint32(56, true)) return chain(book.start, fat, size, big).subarray(0, book.size)
  // Fluxos pequenos ficam em setores de 64 bytes, dentro do fluxo da raiz.
  const root = chain(entries.find((e) => e.type === 5)!.start, fat, size, big)
  const mini = chain(int(60), fat, size, big)
  const m = new DataView(mini.buffer)
  const table = Array.from({ length: mini.length / 4 }, (_, i) => m.getInt32(i * 4, true))
  return chain(book.start, table, 64, (n) => root.slice(n * 64, n * 64 + 64)).subarray(0, book.size)
}

/** Pasta de trabalho do Excel 97 a 2003 (BIFF8). */
export function readXls(bytes: Uint8Array): Sheet[] {
  const b = workbookStream(bytes)
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  const u16 = (p: number) => v.getUint16(p, true)
  const records: { id: number; at: number; size: number }[] = []
  for (let p = 0; p + 4 <= b.length; p += 4 + u16(p + 2)) records.push({ id: u16(p), at: p + 4, size: u16(p + 2) })
  if (records[0]?.id !== 0x809 || u16(records[0].at) !== 0x600) throw new Error('format')
  // Um arquivo com senha não pode ser lido.
  if (records.some((r) => r.id === 0x2f)) throw new Error('password')
  const wide = new TextDecoder('utf-16le')
  const chars = (p: number, n: number, two: boolean) => (two ? wide.decode(b.subarray(p, p + n * 2)) : String.fromCharCode(...b.subarray(p, p + n)))

  const strings: string[] = []
  const start = records.findIndex((r) => r.id === 0xfc)
  if (start >= 0) {
    // A tabela de textos continua em outros registros, às vezes no meio de um texto.
    const parts = [records[start]]
    for (let i = start + 1; records[i]?.id === 0x3c; i++) parts.push(records[i])
    let k = 0
    let p = parts[0].at + 8
    const end = () => parts[k].at + parts[k].size
    const step = () => {
      if (p >= end() && k < parts.length - 1) p = parts[++k].at + (p - (parts[k - 1].at + parts[k - 1].size))
    }
    const total = v.getUint32(parts[0].at + 4, true)
    for (let s = 0; s < total; s++) {
      step()
      let left = u16(p)
      const flags = b[p + 2]
      p += 3
      let two = !!(flags & 1)
      const runs = flags & 8 ? u16(p) : 0
      if (flags & 8) p += 2
      const asian = flags & 4 ? v.getUint32(p, true) : 0
      if (flags & 4) p += 4
      let text = ''
      while (left > 0) {
        if (p >= end() && k < parts.length - 1) {
          p = parts[++k].at
          two = !!(b[p++] & 1)
        }
        const n = Math.min(left, Math.floor((end() - p) / (two ? 2 : 1)))
        if (n <= 0) break
        text += chars(p, n, two)
        p += n * (two ? 2 : 1)
        left -= n
      }
      strings.push(text)
      p += runs * 4 + asian
    }
  }
  const dates = new Set<number>()
  const custom = new Map<number, boolean>()
  let xf = 0
  for (const r of records) {
    if (r.id === 0x41e) {
      const code = chars(r.at + 5, u16(r.at + 2), !!(b[r.at + 4] & 1)).replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')
      custom.set(u16(r.at), /[dy]/i.test(code))
    }
    if (r.id === 0xe0) {
      const f = u16(r.at + 2)
      if ((f >= 14 && f <= 17) || f === 22 || custom.get(f)) dates.add(xf)
      xf++
    }
  }
  const from1904 = records.some((r) => r.id === 0x22 && u16(r.at) === 1)
  const day = (x: number, style: number): Value => (dates.has(style) ? new Date(Math.round((x - (from1904 ? 24107 : 25569)) * 86400000)).toISOString().slice(0, 10) : x)
  const rk = (p: number): number => {
    const n = v.getInt32(p, true)
    let x: number
    if (n & 2) x = n >> 2
    else {
      const d = new DataView(new ArrayBuffer(8))
      d.setInt32(4, n & ~3, true)
      x = d.getFloat64(0, true)
    }
    return n & 1 ? x / 100 : x
  }
  return records.filter((r) => r.id === 0x85 && b[r.at + 5] === 0).map((s) => {
    const name = chars(s.at + 8, b[s.at + 6], !!(b[s.at + 7] & 1))
    const first = records.findIndex((r) => r.at === v.getUint32(s.at, true) + 4)
    const rows: Value[][] = []
    const put = (r: number, c: number, x: Value) => {
      while (rows.length <= r) rows.push([])
      const row = rows[r]
      while (row.length < c) row.push(null)
      row[c] = x
    }
    let waiting: [number, number] | null = null
    for (let i = first; i < records.length && records[i].id !== 0x0a; i++) {
      const { id, at, size } = records[i]
      const [r, c, style] = size >= 6 ? [u16(at), u16(at + 2), u16(at + 4)] : [0, 0, 0]
      if (id === 0xfd) put(r, c, strings[v.getUint32(at + 6, true)] ?? null)
      else if (id === 0x203) put(r, c, day(v.getFloat64(at + 6, true), style))
      else if (id === 0x27e) put(r, c, day(rk(at + 6), style))
      else if (id === 0xbd) for (let k = 0; k < (size - 6) / 6; k++) put(r, c + k, day(rk(at + 6 + k * 6), u16(at + 4 + k * 6)))
      else if (id === 0x204) put(r, c, chars(at + 9, u16(at + 6), !!(b[at + 8] & 1)))
      else if (id === 0x205) put(r, c, b[at + 7] ? null : b[at + 6] === 1)
      else if (id === 0x06) {
        // Resultado da fórmula: número, texto no registro seguinte, lógico ou erro.
        if (u16(at + 12) !== 0xffff) put(r, c, day(v.getFloat64(at + 6, true), style))
        else if (b[at + 6] === 0) waiting = [r, c]
        else put(r, c, b[at + 6] === 1 ? b[at + 8] === 1 : null)
      } else if (id === 0x207 && waiting) {
        put(...waiting, chars(at + 3, u16(at), !!(b[at + 2] & 1)))
        waiting = null
      }
    }
    return { name, rows }
  })
}
