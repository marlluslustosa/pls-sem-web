import { translator } from '../i18n.ts'
import { toolName } from './tool.ts'
import { fit, type Block, type Doc, type Grid, type Rich } from './blocks.ts'
import { illustrations, labels, outline, tables, upper } from './parts.ts'

type Node = Record<string, unknown>
/** Imagens já em PNG, pelo identificador da figura. */
export type Pictures = Map<string, Uint8Array>

const CM = 28.3465
const [LEFT, TOP, RIGHT, BOTTOM] = [3 * CM, 3 * CM, 2 * CM, 2 * CM]
const WIDTH = 595.28 - LEFT - RIGHT
const HEIGHT = 841.89
const INDENT = 1.5 * CM
/** Entrelinha 1,5 no texto; simples em citações, notas, resumo e referências. */
const [WIDE, SINGLE] = [1.5, 1]

let loaded: Promise<(typeof import('pdfmake'))['default']> | null = null
function engine() {
  loaded ??= (async () => {
    const font = async (name: string) => new Uint8Array(await (await fetch(new URL(`fonts/${name}.ttf`, document.baseURI))).arrayBuffer())
    const [{ default: pdfMake }, normal, bold, italics, bolditalics, mono] = await Promise.all([
      import('pdfmake'), font('Tinos-Regular'), font('Tinos-Bold'), font('Tinos-Italic'), font('Tinos-BoldItalic'), font('Cousine-Regular'),
    ])
    pdfMake.addFonts({ Tinos: { normal, bold, italics, bolditalics }, Cousine: { normal: mono, bold: mono, italics: mono, bolditalics: mono } })
    // O documento traz tudo dentro de si.
    pdfMake.setUrlAccessPolicy(() => false)
    return pdfMake
  })()
  return loaded
}

/**
 * O pdfmake trata o hífen como fim de palavra e, no texto justificado, abre um
 * espaço depois dele. O hífen que não quebra evita isso. Os dois são o mesmo
 * desenho na fonte, e `HYPHENS` faz o arquivo guardar sempre o comum: buscar e
 * copiar "PLS-SEM" continua funcionando.
 */
const solid = (s: string) => s.replace(/(?<=[\p{L}\p{N}])-(?=\p{L})/gu, '\u2011')
const HYPHENS: Node = { text: ['-', { text: '-', bold: true }, { text: '-', italics: true }, { text: '-', bold: true, italics: true }], absolutePosition: { x: -99, y: -99 } }

const spans = (r: Rich): Node[] => r.map((x) => ({ text: solid(x.text), ...(x.bold ? { bold: true } : {}), ...(x.italic ? { italics: true } : {}), ...(x.link ? { link: x.link } : {}) }))

function gridNode(g: Grid): Node {
  const padding = (k: number) => (k < 9 ? 2.5 : 4)
  const { size, widths } = fit(g, WIDTH - (g.closed ? 1 : 0), padding)
  const pad = padding(size)
  const last = g.rows.length + 2
  const source = { text: g.note ? `${g.source} ${g.note}` : g.source, alignment: 'left', fontSize: Math.min(size, 10) }
  // Tabela pequena não se divide; na grande, a fonte vem depois, fora dela.
  const small = g.rows.length <= 16
  const cell = (text: string, i: number, extra: Node = {}): Node => ({ text, alignment: g.left[i] ? 'left' : 'right', ...extra })
  const table: Node = {
    fontSize: size, lineHeight: SINGLE,
    table: {
      // O título vai no cabeçalho para acompanhar a tabela quando ela passa de página.
      headerRows: 2, keepWithHeaderRows: 1, dontBreakRows: true,
      widths: widths.map((w) => w - 2 * pad - (g.closed ? 0.5 : 0)),
      body: [
        [{ text: `${g.label} – ${g.caption}`, id: g.id, colSpan: g.head.length, alignment: 'center', fontSize: 10, border: [false, false, false, false] }, ...g.head.slice(1).map(() => ({}))],
        g.head.map((h, i) => cell(h, i, { bold: true })),
        ...g.rows.map((r, k) => r.map((c, i) => cell(c, i, g.strong?.has(`${k},${i}`) ? { bold: true } : {}))),
      ],
    },
    layout: {
      hLineWidth: (i: number) => (g.closed ? (i >= 1 && i <= last ? 0.5 : 0) : i === 1 || i === last ? 1 : i === 2 ? 0.5 : 0),
      vLineWidth: () => (g.closed ? 0.5 : 0),
      hLineColor: () => '#000000', vLineColor: () => '#000000',
      paddingLeft: () => pad, paddingRight: () => pad, paddingTop: () => 2, paddingBottom: () => 2,
    },
  }
  return { margin: [0, 8, 0, 14], lineHeight: SINGLE, stack: [table, { ...source, margin: [0, 3, 0, 0] }], ...(small ? { unbreakable: true } : {}) }
}

const list = (items: Rich[], start = 1): Node => ({
  ol: items.map((x) => ({ text: spans(x), alignment: 'justify' })), type: 'lower-alpha', separator: ['', ')  '], start, markerColor: '#000000', margin: [INDENT - 12, 0, 0, 0],
})

function blockNode(b: Block, pictures: Pictures): Node {
  switch (b.kind) {
    case 'heading':
      return {
        text: b.number ? `${b.number} ${b.level === 1 ? upper(b.text) : b.text}` : upper(b.text), id: b.id, bold: true, alignment: b.number ? 'left' : 'center',
        margin: [0, b.level === 1 ? 0 : 18, 0, 14], ...(b.newPage ? { pageBreak: 'before' } : {}),
      }
    case 'p': return { text: spans(b.text), alignment: 'justify', leadingIndent: INDENT }
    // `columns` com margem perde a largura certa ao mudar de página; a lista numerada, não.
    case 'items': return list(b.items)
    case 'grid': return gridNode(b)
    case 'figure': {
      const scale = Math.min(WIDTH / b.width, 520 / b.height, 1.1)
      return {
        unbreakable: true, margin: [0, 8, 0, 14],
        stack: [
          { text: `${b.label} – ${b.caption}`, id: b.id, alignment: 'center', fontSize: 10, lineHeight: SINGLE, margin: [0, 0, 0, 4] },
          { image: pictures.get(b.id)!, width: b.width * scale, height: b.height * scale, alignment: 'center' },
          { text: b.source, alignment: 'center', fontSize: 10, lineHeight: SINGLE, margin: [0, 4, 0, 0] },
        ],
      }
    }
    case 'code': return { text: b.text, font: 'Cousine', fontSize: 8, lineHeight: 1.1, preserveLeadingSpaces: true, margin: [0, 6, 0, 12] }
    case 'ref': return { text: spans(b.text), alignment: 'left', lineHeight: SINGLE, margin: [0, 0, 0, 13] }
  }
}

/** Título fica sempre com o parágrafo que o segue; frase que anuncia alíneas, com a primeira delas. */
function bodyNodes(body: Block[], pictures: Pictures): Node[] {
  const out: Node[] = []
  for (let i = 0; i < body.length; i++) {
    const [b, next] = [body[i], body[i + 1]]
    const node = blockNode(b, pictures)
    if (b.kind === 'heading') {
      const { pageBreak, ...rest } = node
      const both = next?.kind === 'p'
      // A quebra fica no conjunto: `pageBreakBefore` não informa a página de quem já traz a sua.
      out.push({ unbreakable: true, stack: both ? [rest, blockNode(next, pictures)] : [rest], ...(pageBreak ? { pageBreak } : {}) })
      if (both) i++
    } else if (b.kind === 'p' && next?.kind === 'items' && next.items.length) {
      out.push({ unbreakable: true, stack: [node, list(next.items.slice(0, 1))] })
      if (next.items.length > 1) out.push(list(next.items.slice(1), 2))
      i++
    } else out.push(node)
  }
  return out
}

/** Linha de sumário ou de lista: texto, pontilhado e página. */
function leader(text: string, id: string, page: string, bold = false): Node {
  // O pontilhado é a borda de baixo da célula; o texto desce até ele.
  const low = { relativePosition: { x: 0, y: 4 } }
  return {
    table: {
      widths: ['auto', '*', 22],
      body: [[
        { text, bold, linkToDestination: id, border: [false, false, false, false], ...low },
        { text: '', border: [false, false, false, true] },
        { text: page, alignment: 'right', linkToDestination: id, border: [false, false, false, false], ...low },
      ]],
    },
    layout: {
      hLineWidth: () => 0.7, vLineWidth: () => 0, hLineStyle: () => ({ dash: { length: 0.8, space: 2.6 } }),
      paddingLeft: (i: number) => (i ? 4 : 0), paddingRight: () => 0, paddingTop: () => 1, paddingBottom: () => 1,
    },
    lineHeight: 1.15,
  }
}

function definition(doc: Doc, pictures: Pictures, pages: Map<string, number>, note: (id: string, page: number) => void): Node {
  const l = labels(doc.lang)
  // A capa não entra na contagem: a folha de rosto é a página 1.
  const page = (id: string) => (pages.has(id) ? String(pages.get(id)! - 1) : '000')
  const at = (y: number, text: string, extra: Node = {}): Node[] => (text ? [{ text, absolutePosition: { x: LEFT, y }, alignment: 'center', ...extra }] : [])
  const pre = (title: string, nodes: Node[]): Node[] => [{ text: upper(title), bold: true, alignment: 'center', margin: [0, 0, 0, 18], pageBreak: 'before' }, ...nodes]
  const title = { text: [{ text: upper(doc.title), bold: true }, ...(doc.subtitle ? [{ text: solid(`: ${doc.subtitle}`) }] : [])], alignment: 'center' }
  const place = [...at(HEIGHT - BOTTOM - 42, upper(doc.city)), ...at(HEIGHT - BOTTOM - 21, doc.year)]
  const start = pages.get('introducao') ?? 0
  const [pictureList, tableList] = [illustrations(doc), tables(doc)]
  return {
    pageSize: 'A4', pageMargins: [LEFT, TOP, RIGHT, BOTTOM], language: doc.lang === 'pt' ? 'pt-BR' : 'en', displayTitle: true,
    info: { title: `${doc.title}: ${doc.subtitle}`, ...(doc.author ? { author: doc.author } : {}), subject: doc.nature, keywords: doc.keywords.join('; '), creator: toolName(translator(doc.lang)) },
    defaultStyle: { font: 'Tinos', fontSize: 12, lineHeight: WIDE },
    header: (n: number) => (start && n >= start ? { text: String(n - 1), alignment: 'right', fontSize: 10, margin: [LEFT, 2 * CM - 10, RIGHT, 0] } : ''),
    // Chamado para cada bloco depois do desenho: serve só para saber a página dele.
    pageBreakBefore: (node: { id?: string; startPosition: { pageNumber: number } }) => {
      if (node.id) note(node.id, node.startPosition.pageNumber)
      return false
    },
    content: [
      HYPHENS,
      ...at(TOP, upper(doc.institution)), ...at(TOP + 21, upper(doc.program)), ...at(TOP + 150, upper(doc.author)), { ...title, margin: [0, 265, 0, 0] }, ...place,
      { text: '', pageBreak: 'before' },
      ...at(TOP, upper(doc.author)), { ...title, margin: [0, 245, 0, 40] },
      { text: solid(doc.nature), margin: [8 * CM, 0, 0, 0], alignment: 'justify', lineHeight: SINGLE }, ...place,
      ...pre(l.abstract, [
        { text: spans(doc.abstract), alignment: 'justify', lineHeight: SINGLE, margin: [0, 0, 0, 14] },
        { text: [{ text: `${l.keywords}: `, bold: true }, `${doc.keywords.join('; ')}.`], lineHeight: SINGLE },
      ]),
      ...(pictureList.length ? pre(l.illustrations, pictureList.map((x) => leader(x.text, x.id, page(x.id)))) : []),
      ...(tableList.length ? pre(l.tables, tableList.map((x) => leader(x.text, x.id, page(x.id)))) : []),
      ...(doc.acronyms.length ? pre(l.acronyms, [{ layout: 'noBorders', table: { widths: [80, '*'], body: doc.acronyms.map(([k, v]) => [k, v]) } }]) : []),
      ...pre(l.contents, outline(doc).map((x) => leader(x.text, x.id, page(x.id), x.level === 1))),
      ...bodyNodes(doc.body, pictures),
    ],
  }
}

/** Página física de cada título, tabela e figura. A capa é a 1. */
export async function layout(doc: Doc, pictures: Pictures): Promise<Map<string, number>> {
  const pdfMake = await engine()
  const pages = new Map<string, number>()
  await pdfMake.createPdf(definition(doc, pictures, new Map(), (id, n) => pages.set(id, n))).getStream()
  return pages
}

export async function toPdf(doc: Doc, pictures: Pictures): Promise<Blob> {
  const pdfMake = await engine()
  const pages = await layout(doc, pictures)
  return pdfMake.createPdf(definition(doc, pictures, pages, () => {})).getBlob()
}
