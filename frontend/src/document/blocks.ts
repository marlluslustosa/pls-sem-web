/**
 * O documento como lista de blocos. O PDF e o ODT são dois desenhos desta mesma
 * lista, por isso têm sempre o mesmo conteúdo.
 */
export interface Inline {
  text: string
  italic?: boolean
  bold?: boolean
  /** Endereço aberto ao clicar. */
  link?: string
}
export type Rich = Inline[]

export type Block =
  | { kind: 'heading'; level: 1 | 2; number?: string; text: string; id: string; newPage?: boolean }
  | { kind: 'p'; text: Rich }
  /** Alíneas: a) b) c). */
  | { kind: 'items'; items: Rich[] }
  | Grid
  | Figure
  | { kind: 'code'; text: string }
  /** Referência: alinhada à esquerda, espaço simples. */
  | { kind: 'ref'; text: Rich }

export interface Figure {
  kind: 'figure'
  id: string
  label: string
  caption: string
  svg: string
  width: number
  height: number
  source: string
}

export interface Grid {
  kind: 'grid'
  id: string
  /** "Tabela 3" ou "Quadro 2". Quadro tem as laterais fechadas. */
  label: string
  closed: boolean
  caption: string
  head: string[]
  rows: string[][]
  /** Colunas alinhadas à esquerda; as demais, à direita. */
  left: boolean[]
  /** Células em negrito, como "linha,coluna". */
  strong?: Set<string>
  note?: string
  source: string
}

export interface Doc {
  lang: 'pt' | 'en'
  institution: string
  program: string
  author: string
  title: string
  subtitle: string
  city: string
  year: string
  /** Natureza do documento, na folha de rosto. */
  nature: string
  abstract: Rich
  keywords: string[]
  acronyms: [string, string][]
  body: Block[]
}

type Value = string | number | Rich
/** `_itálico_` e `**negrito**` valem só no texto fixo: um indicador chamado `comp_1` entra como está. */
export function rich(fixed: TemplateStringsArray | string[], ...values: Value[]): Rich {
  const out: Rich = []
  let [italic, bold] = [false, false]
  const add = (text: string) => {
    if (text) out.push({ text, ...(italic ? { italic } : {}), ...(bold ? { bold } : {}) })
  }
  fixed.forEach((s, i) => {
    for (const part of s.split(/(\*\*|_)/)) {
      if (part === '_') italic = !italic
      else if (part === '**') bold = !bold
      else add(part)
    }
    const v = values[i]
    if (Array.isArray(v)) out.push(...v)
    else if (v !== undefined) add(String(v))
  })
  return out
}
/** Texto pronto, sem nenhuma marcação. */
export const plain = (text: string): Rich => [{ text }]
/** Texto fixo, com marcação e sem valores do usuário. */
export const marked = (text: string): Rich => rich([text])
export const join = (parts: Rich[], sep = ' '): Rich => parts.filter((p) => p.length).flatMap((p, i) => (i ? [{ text: sep }, ...p] : p))
export const flat = (r: Rich): string => r.map((x) => x.text).join('')

/** "a, b e c". */
export function listing(items: string[], and: string): string {
  return items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} ${and} ${items.at(-1)}`
}

/** Alínea: a, b, …, z, aa, ab. */
export const letter = (i: number): string => (i < 26 ? '' : letter(Math.floor(i / 26) - 1)) + String.fromCharCode(97 + (i % 26))

/** Larguras da Times por letra, em milésimos do corpo. */
const TIMES = new Map<string, number>()
for (const [w, chars] of [
  [250, ' .,'], [278, 'ijlt/:;'], [333, 'frI()-“”'], [389, 'sJ'], [444, 'acez'], [500, 'bdghknopquvxy0123456789–_'], [556, 'FPS'], [564, '+−<>=~×'], [611, 'ELTZ'], [667, 'BCR'],
  [722, 'wADGHKNOQUVXY'], [778, 'm'], [833, '%'], [889, 'M'], [944, 'W'], [1000, '→'],
] as const) for (const c of chars) TIMES.set(c, w)
/** Largura de um texto em pontos, com corpo 1. */
const measure = (s: string) => [...s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')].reduce((w, c) => w + (TIMES.get(c) ?? 540), 0) / 1000
/** O espaço que não quebra faz parte da palavra; depois do hífen, a linha pode mudar. */
const longest = (s: string) => Math.max(0, ...s.split(/[ \n]+|(?<=\p{L}-)(?=\p{L}{4})/u).map(measure))
const BOLD = 1.08

/**
 * Corpo e larguras das colunas, em pontos, para uma tabela caber na página. A
 * maior palavra de cada coluna cabe sem quebrar; a sobra vai para quem tem mais texto.
 */
export function fit(g: Pick<Grid, 'head' | 'rows' | 'strong'>, page: number, pad: (size: number) => number): { size: number; widths: number[] } {
  const cells = (i: number, size: (s: string) => number) =>
    Math.max(size(g.head[i]) * BOLD, ...g.rows.map((r, k) => size(r[i] ?? '') * (g.strong?.has(`${k},${i}`) ? BOLD : 1)))
  const sizes = [10, 9, 8, 7]
  const need = (size: number) => g.head.map((_, i) => Math.min(page * 0.4, cells(i, longest) * size + 2 * pad(size) + 1.5))
  const size = sizes.find((k) => need(k).reduce((a, b) => a + b, 0) <= page) ?? 7
  const least = need(size)
  const want = g.head.map((_, i) => Math.max(least[i], Math.min(page * 0.55, cells(i, (s) => measure(s)) * size + 2 * pad(size) + 1.5)))
  const [low, high] = [least.reduce((a, b) => a + b, 0), want.reduce((a, b) => a + b, 0)]
  // Cabe tudo em uma linha: a folga se divide por igual. Não cabe: cada coluna cede na mesma proporção.
  const widths = high <= page
    ? want.map((w) => w + (page - high) / want.length)
    : least.map((w, i) => (low >= page ? (w * page) / low : w + ((want[i] - w) * (page - low)) / (high - low)))
  return { size, widths }
}
