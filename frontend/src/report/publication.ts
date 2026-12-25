import { formative, ink, line, moderation, mono, muted, reflective, sans } from '../ui/palette.ts'

export interface FigureStyle {
  tone: 'color' | 'grey'
  font: 'sans' | 'serif'
}
const GREY: [string, string][] = [
  [reflective.fill, '#ffffff'], [reflective.stroke, '#000000'], [formative.fill, '#e4e4e4'], [formative.stroke, '#000000'],
  [moderation, '#444444'], [ink, '#000000'], [muted, '#333333'], [line, '#777777'],
]

/** A mesma figura, no gosto das revistas. Mexe só em cores e fontes do SVG pronto. */
export function restyle(svg: string, s: FigureStyle): string {
  let out = svg
  if (s.tone === 'grey') for (const [a, b] of GREY) out = out.replaceAll(a, b)
  if (s.font === 'serif')
    for (const f of [sans, mono]) for (const x of [f, f.replaceAll("'", '&#x27;'), f.replaceAll("'", '&quot;')]) out = out.replaceAll(x, "&#x27;Times New Roman&#x27;, Times, serif")
  return out
}

let table: Uint32Array | null = null
function crc(bytes: Uint8Array): number {
  table ??= Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
  let c = 0xffffffff
  for (const b of bytes) c = table[(c ^ b) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
/** Grava a resolução no PNG: sem ela, as revistas e o Word leem 72 ou 96 dpi. */
export function withDpi(png: Uint8Array, dpi: number): Uint8Array {
  const chunk = new Uint8Array(21)
  const v = new DataView(chunk.buffer)
  const perMetre = Math.round(dpi / 0.0254)
  v.setUint32(0, 9)
  chunk.set([0x70, 0x48, 0x59, 0x73], 4)
  v.setUint32(8, perMetre)
  v.setUint32(12, perMetre)
  chunk[16] = 1
  v.setUint32(17, crc(chunk.subarray(4, 17)))
  // Logo depois do cabeçalho, que tem sempre 33 bytes.
  const out = new Uint8Array(png.length + 21)
  out.set(png.subarray(0, 33))
  out.set(chunk, 33)
  out.set(png.subarray(33), 54)
  return out
}
