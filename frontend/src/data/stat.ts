import { unzlibSync } from 'fflate'
import type { Column } from '../model/types.ts'

/** Base lida de um programa estatístico, já com os ausentes que o arquivo declara. */
export interface StatFile {
  columns: Column[]
  rows: number
  /** Códigos de ausente definidos pelo usuário no programa de origem. */
  codes: number[]
  encoding: string
}

const trim = (s: string) => s.replace(/[\0 ]+$/, '')
const decoder = (label: string): TextDecoder => {
  try {
    return new TextDecoder(label)
  } catch {
    return new TextDecoder('windows-1252')
  }
}

// ------------------------------------------------------------------------- SPSS
interface SavVariable {
  name: string
  width: number
  /** Posição do primeiro bloco de 8 bytes. */
  slot: number
  slots: number
  date: boolean
}

/** Arquivo .sav ou .zsav do SPSS (e do PSPP). */
export function readSav(bytes: Uint8Array): StatFile {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const magic = String.fromCharCode(...bytes.subarray(0, 4))
  if (magic !== '$FL2' && magic !== '$FL3') throw new Error('format')
  const little = view.getInt32(64, true) === 2 || view.getInt32(64, true) === 3
  const int = (p: number) => view.getInt32(p, little)
  const real = (p: number) => view.getFloat64(p, little)
  const compression = int(72)
  const bias = real(84)
  let latin = 'windows-1252'
  let pos = 176
  const raw: { at: number; width: number; slot: number; date: boolean; missing: number[]; range: [number, number] | null }[] = []
  let slots = 0
  const names = new Map<string, string>()
  const long = new Map<string, number>()
  let extra: Uint8Array | null = null
  let lengths: Uint8Array | null = null
  for (;;) {
    const type = int(pos)
    if (type === 2) {
      const [width, label, missing, print] = [int(pos + 4), int(pos + 8), int(pos + 12), int(pos + 16)]
      const at = pos + 24
      pos += 32
      if (label) pos += 4 + Math.ceil(int(pos) / 4) * 4
      const values = Array.from({ length: Math.abs(missing) }, (_, i) => (width === 0 ? real(pos + i * 8) : NaN))
      pos += Math.abs(missing) * 8
      // Formatos 20 a 39, menos os de dólar e afins, guardam datas em segundos desde 1582.
      const format = (print >> 16) & 255
      if (width >= 0)
        raw.push({
          at, width, slot: slots, date: [20, 22, 23, 24, 28, 29, 30, 38, 39, 41].includes(format),
          missing: missing > 0 ? values : missing === -3 ? [values[2]] : [], range: missing < 0 ? [values[0], values[1]] : null,
        })
      slots++
    } else if (type === 3) {
      const n = int(pos + 4)
      pos += 8
      for (let i = 0; i < n; i++) pos += 8 + Math.ceil((bytes[pos + 8] + 1) / 8) * 8
      if (int(pos) === 4) pos += 8 + int(pos + 4) * 4
    } else if (type === 6) pos += 8 + int(pos + 4) * 80
    else if (type === 7) {
      const [kind, size, count] = [int(pos + 4), int(pos + 8), int(pos + 12)]
      const body = bytes.subarray(pos + 16, pos + 16 + size * count)
      if (kind === 20) latin = trim(new TextDecoder('ascii').decode(body))
      if (kind === 3 && size === 4 && int(pos + 16 + 28) === 65001) latin = 'utf-8'
      if (kind === 13) extra = body
      if (kind === 14) lengths = body
      pos += 16 + size * count
    } else if (type === 999) {
      pos += 8
      break
    } else throw new Error('format')
  }
  const text = decoder(latin)
  const pairs = (b: Uint8Array) => text.decode(b).split('\t').map((s) => s.split('=')).filter((k) => k.length === 2)
  if (extra) for (const [k, v] of pairs(extra)) names.set(k.toUpperCase(), v)
  if (lengths) for (const [k, v] of pairs(lengths)) long.set(k.replace(/\0/g, '').toUpperCase(), parseInt(v))
  const variables: SavVariable[] = []
  const codes = new Set<number>()
  const rules: { missing: number[]; range: [number, number] | null }[] = []
  for (let i = 0; i < raw.length; i++) {
    const r = raw[i]
    const short = trim(text.decode(bytes.subarray(r.at, r.at + 8)))
    const width = long.get(short.toUpperCase()) ?? r.width
    // Texto com mais de 255 caracteres ocupa várias variáveis seguidas; só a primeira tem nome próprio.
    const pieces = width > 255 ? Math.ceil(width / 252) : 1
    const end = raw[i + pieces]?.slot ?? slots
    variables.push({ name: names.get(short.toUpperCase()) ?? short, width, slot: r.slot, slots: end - r.slot, date: r.date })
    rules.push(r)
    r.missing.forEach((v) => codes.add(v))
    i += pieces - 1
  }

  const bodyBytes = compression === 2 ? inflateBlocks(bytes, view, pos, little) : bytes.subarray(pos)
  const body = new DataView(bodyBytes.buffer, bodyBytes.byteOffset, bodyBytes.byteLength)
  const cells: (number | Uint8Array)[] = []
  const SPACES = new Uint8Array(8).fill(32)
  if (compression === 0) for (let p = 0; p + 8 <= bodyBytes.length; p += 8) cells.push(bodyBytes.subarray(p, p + 8))
  else {
    let p = 0
    outer: while (p + 8 <= bodyBytes.length) {
      const head = p
      p += 8
      for (let k = 0; k < 8; k++) {
        const c = bodyBytes[head + k]
        if (c === 0) continue
        if (c === 252) break outer
        if (c === 253) {
          if (p + 8 > bodyBytes.length) break outer
          cells.push(bodyBytes.subarray(p, p + 8))
          p += 8
        } else if (c === 254) cells.push(SPACES)
        else if (c === 255) cells.push(NaN)
        else cells.push(c - bias)
      }
    }
  }
  const rows = Math.floor(cells.length / slots)
  const number = (c: number | Uint8Array): number => {
    if (typeof c === 'number') return c
    const v = body.getFloat64(c.byteOffset - bodyBytes.byteOffset, little)
    // O menor número possível é o ausente do sistema.
    return v === -Number.MAX_VALUE ? NaN : v
  }
  const columns = variables.map((v, k): Column => {
    if (v.width > 0)
      return {
        name: v.name, kind: 'text',
        values: Array.from({ length: rows }, (_, r) => {
          const b = new Uint8Array(v.slots * 8)
          for (let s = 0; s < v.slots; s++) {
            const c = cells[r * slots + v.slot + s]
            if (typeof c !== 'number') b.set(c, s * 8)
          }
          return trim(text.decode(v.width > 255 ? joinPieces(b) : b)) || null
        }),
      }
    const { range } = rules[k]
    const values = Array.from({ length: rows }, (_, r) => {
      const x = number(cells[r * slots + v.slot])
      return Number.isNaN(x) || (range && x >= range[0] && x <= range[1]) ? null : x
    })
    return v.date
      ? { name: v.name, kind: 'text', values: values.map((x) => (x === null ? null : new Date((x - 12219379200) * 1000).toISOString().slice(0, 10))) }
      : { name: v.name, kind: 'number', values }
  })
  return { columns, rows, codes: [...codes].filter(Number.isFinite), encoding: 'SPSS' }
}
/** Cada pedaço de um texto longo ocupa 256 bytes e guarda 255; o último byte é só alinhamento. */
function joinPieces(b: Uint8Array): Uint8Array {
  const parts: number[] = []
  for (let i = 0; i < b.length; i += 256) parts.push(...b.subarray(i, Math.min(i + 255, b.length)))
  return Uint8Array.from(parts)
}
function inflateBlocks(bytes: Uint8Array, view: DataView, pos: number, little: boolean): Uint8Array {
  const big = (p: number) => Number(view.getBigInt64(p, little))
  const trailer = big(pos + 8)
  const n = view.getInt32(trailer + 20, little)
  const parts = Array.from({ length: n }, (_, i) => {
    const e = trailer + 24 + i * 24
    const at = big(e + 8)
    return unzlibSync(bytes.subarray(at, at + view.getInt32(e + 20, little)))
  })
  const out = new Uint8Array(parts.reduce((s, x) => s + x.length, 0))
  let p = 0
  for (const x of parts) {
    out.set(x, p)
    p += x.length
  }
  return out
}

// ------------------------------------------------------------------------ Stata
/** Arquivo .dta do Stata: versões 8 a 12 (113 a 115) e 13 em diante (117 a 119). */
export function readDta(bytes: Uint8Array): StatFile {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const modern = bytes[0] === 0x3c
  const release = modern ? Number(new TextDecoder('ascii').decode(bytes.subarray(28, 31))) : bytes[0]
  if (![113, 114, 115, 117, 118, 119].includes(release)) throw new Error('format')
  // Até a versão 12 não há codificação declarada: vale UTF-8 quando os bytes permitem.
  const [strict, latin] = [new TextDecoder('utf-8', { fatal: true }), decoder('windows-1252')]
  const text = {
    decode(b: Uint8Array): string {
      try {
        return strict.decode(b)
      } catch {
        return latin.decode(b)
      }
    },
  }
  const string = (p: number, n: number) => {
    const b = bytes.subarray(p, p + n)
    const end = b.indexOf(0)
    return text.decode(end < 0 ? b : b.subarray(0, end))
  }
  let little: boolean
  let vars: number
  let rows: number
  let data: number
  const types: number[] = []
  const names: string[] = []
  const formats: string[] = []
  let strls = 0
  if (modern) {
    little = new TextDecoder('ascii').decode(bytes.subarray(52, 55)) === 'LSF'
    let p = 70
    vars = release === 119 ? view.getInt32(p, little) : view.getUint16(p, little)
    p += (release === 119 ? 4 : 2) + 7
    rows = release >= 118 ? Number(view.getBigUint64(p, little)) : view.getUint32(p, little)
    // O mapa traz 14 posições de 8 bytes; seu lugar depende do tamanho do rótulo.
    const map = find(bytes, '<map>', p) + 5
    const offset = (k: number) => Number(view.getBigUint64(map + k * 8, little))
    const [t, n, f] = [offset(2) + 16, offset(3) + 10, offset(5) + 9]
    const [nameSize, formatSize] = release >= 118 ? [129, 57] : [33, 49]
    for (let i = 0; i < vars; i++) {
      types.push(view.getUint16(t + i * 2, little))
      names.push(string(n + i * nameSize, nameSize))
      formats.push(string(f + i * formatSize, formatSize))
    }
    data = offset(9) + 6
    strls = offset(10) + 7
  } else {
    little = bytes[1] === 2
    vars = view.getUint16(4, little)
    rows = view.getInt32(6, little)
    let p = 109
    for (let i = 0; i < vars; i++) {
      const c = bytes[p + i]
      types.push(c > 244 ? { 251: 65530, 252: 65529, 253: 65528, 254: 65527, 255: 65526 }[c]! : c)
    }
    p += vars
    for (let i = 0; i < vars; i++) names.push(string(p + i * 33, 33))
    p += vars * 33 + 2 * (vars + 1)
    const formatSize = release === 113 ? 12 : 49
    for (let i = 0; i < vars; i++) formats.push(string(p + i * formatSize, formatSize))
    p += vars * (formatSize + 33 + 81)
    for (;;) {
      const [kind, size] = [bytes[p], view.getInt32(p + 1, little)]
      p += 5 + size
      if (kind === 0 && size === 0) break
    }
    data = p
  }
  const size = (t: number) => (t <= 2045 ? t : { 65530: 1, 65529: 2, 65528: 4, 65527: 4, 65526: 8, 32768: 8 }[t]!)
  const width = types.reduce((s, t) => s + size(t), 0)
  // Acima destes valores ficam os 27 ausentes do Stata (. e .a até .z).
  const read = (t: number, p: number): number | null => {
    if (t === 65530) return view.getInt8(p) > 100 ? null : view.getInt8(p)
    if (t === 65529) return view.getInt16(p, little) > 32740 ? null : view.getInt16(p, little)
    if (t === 65528) return view.getInt32(p, little) > 2147483620 ? null : view.getInt32(p, little)
    if (t === 65527) {
      const v = view.getFloat32(p, little)
      // O float guarda poucas casas: 0,1 volta como 0,1, e não como 0,10000000149.
      return v > 1.7014117e38 ? null : Number(v.toPrecision(7))
    }
    const v = view.getFloat64(p, little)
    return v >= 8.98846567431158e307 ? null : v
  }
  const blobs = strls ? readStrls(bytes, view, strls, little, release, text) : new Map<string, string>()
  let start = data
  const columns = names.map((name, j): Column => {
    const t = types[j]
    const at = start
    start += size(t)
    if (t <= 2045) return { name, kind: 'text', values: Array.from({ length: rows }, (_, r) => string(at + r * width, t) || null) }
    if (t === 32768)
      return { name, kind: 'text', values: Array.from({ length: rows }, (_, r) => {
        const p = at + r * width
        const [v, o] = release >= 118 ? [view.getUint16(p, little), little ? view.getUint32(p + 2, true) + view.getUint16(p + 6, true) * 2 ** 32 : Number(view.getBigUint64(p, false) & 0xffffffffffffn)] : [view.getUint32(p, little), view.getUint32(p + 4, little)]
        return blobs.get(`${v},${o}`) ?? null
      }) }
    const values = Array.from({ length: rows }, (_, r) => read(t, at + r * width))
    // Datas contam dias (%td) ou milissegundos (%tc) desde 1960.
    const day = /^%-?t?d/.test(formats[j]) ? 86400000 : /^%-?t[cC]/.test(formats[j]) ? 1 : 0
    return day ? { name, kind: 'text', values: values.map((x) => (x === null ? null : new Date(x * day - 315619200000).toISOString().slice(0, 10))) } : { name, kind: 'number', values }
  })
  return { columns, rows, codes: [], encoding: 'Stata' }
}
function find(bytes: Uint8Array, tag: string, from: number): number {
  const t = new TextEncoder().encode(tag)
  for (let p = from; p < bytes.length; p++) if (t.every((c, i) => bytes[p + i] === c)) return p
  throw new Error('format')
}
/** Textos longos do Stata 13 em diante, guardados depois dos dados. */
function readStrls(bytes: Uint8Array, view: DataView, start: number, little: boolean, release: number, text: Pick<TextDecoder, 'decode'>): Map<string, string> {
  const out = new Map<string, string>()
  let p = start
  while (bytes[p] === 0x47 && bytes[p + 1] === 0x53 && bytes[p + 2] === 0x4f) {
    const v = view.getUint32(p + 3, little)
    const wide = release >= 118
    const o = wide ? Number(view.getBigUint64(p + 7, little)) : view.getUint32(p + 7, little)
    const q = p + (wide ? 15 : 11)
    const n = view.getUint32(q + 1, little)
    const b = bytes.subarray(q + 5, q + 5 + n)
    out.set(`${v},${o}`, text.decode(b[n - 1] === 0 ? b.subarray(0, n - 1) : b))
    p = q + 5 + n
  }
  return out
}
