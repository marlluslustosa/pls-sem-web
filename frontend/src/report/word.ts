import { strToU8, zipSync, type Zippable } from 'fflate'
import type { Lang, T } from '../i18n.ts'
import { sortRefs, references, refParts, type RefKey } from './references.ts'
import { cellText, isTextColumn, statusText } from './render.ts'
import type { Section, Table } from './types.ts'

const esc = (s: string) =>
  // eslint-disable-next-line no-control-regex
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
const run = (text: string, props = '') => `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`
const p = (inner: string, style = '', props = '') => `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${props}</w:pPr>${inner}</w:p>`
/** Largura útil da página A4, em vigésimos de ponto. */
const WIDTH = 9070

function grid(tb: Table, lang: Lang, t: T): string {
  const n = tb.columns.length + 1
  const texts = tb.columns.map((_, i) => isTextColumn(tb, i))
  const size = n > 8 ? 14 : n > 6 ? 16 : 18
  // Colunas de texto e a primeira recebem mais espaço que as de números.
  const share = [2.2, ...texts.map((x) => (x ? 1.9 : 1))]
  const total = share.reduce((a, b) => a + b, 0)
  const widths = share.map((s) => Math.floor((WIDTH * s) / total))
  const line = (side: string, sz: number) => `<w:${side} w:val="single" w:sz="${sz}" w:space="0" w:color="000000"/>`
  const cell = (i: number, text: string, bold: boolean, borders: string) =>
    `<w:tc><w:tcPr><w:tcW w:w="${widths[i]}" w:type="dxa"/>${borders ? `<w:tcBorders>${borders}</w:tcBorders>` : ''}</w:tcPr>${p(run(text, `${bold ? '<w:b/>' : ''}<w:sz w:val="${size}"/>`), 'Celula', i === 0 || texts[i - 1] ? '' : '<w:jc w:val="right"/>')}</w:tc>`
  const row = (cells: string, header = false) => `<w:tr><w:trPr><w:cantSplit/>${header ? '<w:tblHeader/>' : ''}</w:trPr>${cells}</w:tr>`
  const last = tb.rows.length - 1
  return `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="60" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${
    row([tb.corner, ...tb.columns].map((c, i) => cell(i, c, true, line('top', 8) + line('bottom', 4))).join(''), true)}${
    tb.rows.map((r, k) => row([
      cell(0, r.head, false, k === last ? line('bottom', 8) : ''),
      ...r.cells.map((c, i) => cell(i + 1, `${cellText(c, lang)}${c.status && c.status !== 'ok' && c.tag !== ' ' ? ` (${c.tag ?? statusText(c.status, t)})` : ''}`, !!c.strong, k === last ? line('bottom', 8) : '')),
    ].join(''))).join('')}</w:tbl>`
}

export interface WordInput {
  title: string
  subtitle: string
  /** Quem assina o arquivo; vazio quando a capa não foi preenchida. */
  author: string
  sections: Section[]
  /** Ausente quando não há desenho. */
  figure?: { png: Uint8Array; width: number; height: number }
  /** Gráficos de cada parte do relatório, pela chave da parte. */
  figures?: Map<string, { title: string; png: Uint8Array; width: number; height: number }[]>
  lang: Lang
  t: T
}

/** Relatório em .docx, com as mesmas seções da tela e tabelas editáveis no Word. */
export function toDocx({ title, subtitle, author, sections, figure, figures, lang, t }: WordInput): Uint8Array {
  const refs = new Set<RefKey>()
  let tables = 0
  const media: Uint8Array[] = []
  const picture = (f: { png: Uint8Array; width: number; height: number }, alt: string) => {
    const k = Math.min(5760000 / f.width, 6800000 / f.height, 9525)
    const [cx, cy] = [Math.round(f.width * k), Math.round(f.height * k)]
    const id = media.push(f.png)
    return p(`<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="${esc(t('Figura', 'Figure'))} ${id}" descr="${esc(alt)}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="figura${id}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rImg${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`, '', '<w:jc w:val="center"/>')
  }
  const drawing = figure ? picture(figure, title) : ''
  const bullet = (s: string) => p(run(s), 'Item')
  // O texto pronto vem primeiro: é o que quase todo mundo procura no Word.
  const ordered = [...sections.filter((s) => s.text), ...sections.filter((s) => !s.text)]
  const body = ordered.map((s) => {
    s.criteria.forEach((c) => c.ref && refs.add(c.ref))
    s.refs?.forEach((r) => refs.add(r))
    return [
      p(run(s.title), 'Heading1'), p(run(s.lead), 'Nota'),
      ...(s.text ?? []).flatMap((x) => [p(run(x.title), 'Heading2'), ...x.text.map((r) => p(r.map((i) => run(i.text, `${i.bold ? '<w:b/>' : ''}${i.italic ? '<w:i/>' : ''}`)).join('')))]),
      ...s.tables.flatMap((tb) => [
        p(run(`${t('Tabela', 'Table')} ${++tables} – `, '<w:b/>') + run(tb.title ? (tb.title === s.title ? tb.title : `${s.title}: ${tb.title}`) : s.title), 'Caption', '<w:keepNext/>'),
        grid(tb, lang, t), p(tb.note ? run(tb.note) : '', 'Nota'),
      ]),
      ...(figures?.get(s.id) ?? []).flatMap((g) => [p(run(`${t('Figura', 'Figure')} ${media.length} – `, '<w:b/>') + run(g.title), 'Caption', '<w:keepNext/>'), picture(g, g.title)]),
      ...(s.advice.length ? [p(run(t('O que fazer', 'What to do')), 'Heading2'), ...s.advice.map(bullet)] : []),
      ...(s.criteria.length ? [p(run(t('Critérios', 'Criteria')), 'Heading2'), ...s.criteria.map((c) => bullet(`${c.text} ${c.source}`))] : []),
    ].join('')
  }).join('')
  const list = sortRefs(refs).map((k) => p(refParts(references[k].full).map((x) => run(x.text, x.strong ? '<w:b/>' : '')).join(''), 'Referencia')).join('')
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${
    p(run(title), 'Title')}${p(run(subtitle), 'Nota')}${drawing}${body}${list ? p(run(t('Referências', 'References')), 'Heading1') + list : ''}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1418" w:right="1418" w:bottom="1418" w:left="1418" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>`
  const style = (id: string, name: string, ppr: string, rpr = '', extra = '<w:basedOn w:val="Normal"/>') =>
    `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/>${extra}<w:qFormat/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`
  const language = lang === 'pt' ? 'pt-BR' : 'en-US'
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/><w:sz w:val="24"/><w:lang w:val="${language}"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="160" w:line="300" w:lineRule="auto"/></w:pPr></w:style>${
    style('Title', 'Title', '<w:spacing w:after="80"/>', '<w:b/><w:sz w:val="34"/>')}${
    style('Heading1', 'heading 1', '<w:keepNext/><w:spacing w:before="420" w:after="100"/><w:outlineLvl w:val="0"/>', '<w:b/><w:sz w:val="28"/>')}${
    style('Heading2', 'heading 2', '<w:keepNext/><w:spacing w:before="200" w:after="80"/><w:outlineLvl w:val="1"/>', '<w:b/>')}${
    style('Caption', 'caption', '<w:keepNext/><w:spacing w:before="200" w:after="60" w:line="240" w:lineRule="auto"/>', '<w:sz w:val="20"/>')}${
    style('Celula', 'Celula', '<w:spacing w:before="20" w:after="20" w:line="240" w:lineRule="auto"/>', '<w:sz w:val="18"/>')}${
    style('Nota', 'Nota', '<w:spacing w:before="60" w:after="160" w:line="240" w:lineRule="auto"/>', '<w:sz w:val="20"/>')}${
    style('Item', 'Item', '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr><w:spacing w:after="60" w:line="264" w:lineRule="auto"/>', '<w:sz w:val="22"/>')}${
    style('Referencia', 'Referencia', '<w:spacing w:after="200" w:line="240" w:lineRule="auto"/>')}</w:styles>`
  const numbering = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="360" w:hanging="240"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>'
  const now = `${new Date().toISOString().slice(0, 19)}Z`
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  const xml = (s: string) => strToU8(s)
  const files: Zippable = {
    '[Content_Types].xml': xml('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'),
    '_rels/.rels': xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`),
    'word/_rels/document.xml.rels': xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/styles" Target="styles.xml"/>${media.map((_, i) => `<Relationship Id="rImg${i + 1}" Type="${rel}/image" Target="media/figura${i + 1}.png"/>`).join('')}<Relationship Id="rId3" Type="${rel}/numbering" Target="numbering.xml"/></Relationships>`),
    'word/document.xml': xml(document), 'word/styles.xml': xml(styles), 'word/numbering.xml': xml(numbering),
    ...Object.fromEntries(media.map((png, i) => [`word/media/figura${i + 1}.png`, [png, { level: 0 }]])),
    'docProps/core.xml': xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(title)}</dc:title>${author ? `<dc:creator>${esc(author)}</dc:creator><cp:lastModifiedBy>${esc(author)}</cp:lastModifiedBy>` : ''}<dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`),
  }
  return zipSync(files)
}
