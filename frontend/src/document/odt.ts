import { translator } from '../i18n.ts'
import { toolName } from './tool.ts'
import { strToU8, zipSync, type Zippable } from 'fflate'
import { fit, letter, type Block, type Doc, type Grid, type Rich } from './blocks.ts'
import { illustrations, labels, outline, tables, upper, type Listed } from './parts.ts'
import type { Pictures } from './pdf.ts'

const WIDTH = 16 // cm entre as margens
const PT = 2.54 / 72
const NS = Object.entries({
  office: 'office', style: 'style', text: 'text', table: 'table', draw: 'drawing', meta: 'meta', number: 'datastyle',
}).map(([k, v]) => `xmlns:${k}="urn:oasis:names:tc:opendocument:xmlns:${v}:1.0"`).join(' ')
  + ' xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0"'
  + ' xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:dc="http://purl.org/dc/elements/1.1/"'

/** Sem caracteres de controle, que o XML não aceita. */
const esc = (s: string) =>
  // eslint-disable-next-line no-control-regex
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
/** Espaços seguidos, tabulações e quebras de linha têm elementos próprios. */
const chars = (s: string) =>
  esc(s).replace(/^ | {2,}/g, (m) => `<text:s text:c="${m.length}"/>`).replace(/\t/g, '<text:tab/>').replace(/\r?\n/g, '<text:line-break/>')
/** Elos com a cor do texto, sem sublinhado. */
const LINK = 'xlink:type="simple" text:style-name="Elo" text:visited-style-name="Elo"'
const rich = (r: Rich) =>
  r.map((x) => {
    const inner = x.bold || x.italic ? `<text:span text:style-name="${x.bold ? (x.italic ? 'T_BI' : 'T_B') : 'T_I'}">${chars(x.text)}</text:span>` : chars(x.text)
    return x.link ? `<text:a ${LINK} xlink:href="${esc(x.link)}">${inner}</text:a>` : inner
  }).join('')
const p = (style: string, inner: string) => `<text:p text:style-name="${style}">${inner}</text:p>`
const mark = (id: string, inner: string) => `<text:bookmark-start text:name="${id}"/>${inner}<text:bookmark-end text:name="${id}"/>`
const cm = (v: number) => `${v.toFixed(3)}cm`

const para = (o: { align?: string; line?: string; top?: number; bottom?: number; left?: number; indent?: number; keep?: boolean; page?: boolean; tabs?: string }) =>
  `<style:paragraph-properties fo:text-align="${o.align ?? 'start'}" fo:line-height="${o.line ?? '100%'}" fo:margin-top="${cm(o.top ?? 0)}" fo:margin-bottom="${cm(o.bottom ?? 0)}" fo:margin-left="${cm(o.left ?? 0)}" fo:margin-right="0cm" fo:text-indent="${cm(o.indent ?? 0)}" style:auto-text-indent="false"${o.keep ? ' fo:keep-with-next="always"' : ''}${o.page ? ' fo:break-before="page"' : ''} fo:orphans="2" fo:widows="2">${o.tabs ?? ''}</style:paragraph-properties>`
const face = (size: number, extra = '') => `<style:text-properties fo:font-size="${size}pt" style:font-size-asian="${size}pt" style:font-size-complex="${size}pt"${extra}/>`
const BOLD = ' fo:font-weight="bold" style:font-weight-asian="bold" style:font-weight-complex="bold"'
const style = (name: string, body: string, attrs = '') => `<style:style style:name="${name.replaceAll(' ', '_20_')}" style:display-name="${name}" style:family="paragraph" style:parent-style-name="Standard"${attrs}>${body}</style:style>`
const DOTS = `<style:tab-stops><style:tab-stop style:position="${WIDTH}cm" style:type="right" style:leader-style="dotted" style:leader-text="."/></style:tab-stops>`

function styles(doc: Doc): string {
  const [language, country] = doc.lang === 'pt' ? ['pt', 'BR'] : ['en', 'US']
  const header = (inner: string) => `<style:header>${p('Header', inner)}</style:header>`
  // Cidade e ano ficam no rodapé: não descem de página se o título for longo.
  const place = `<style:footer>${p('Footer', chars(upper(doc.city)))}${p('Footer', chars(doc.year))}</style:footer>`
  const master = (name: string, inner: string, next = name, layout = 'folha') =>
    `<style:master-page style:name="${name}" style:page-layout-name="${layout}" style:next-style-name="${next}">${inner}</style:master-page>`
  const sheet = (name: string, footer: string) =>
    `<style:page-layout style:name="${name}"><style:page-layout-properties fo:page-width="21cm" fo:page-height="29.7cm" style:print-orientation="portrait" fo:margin-top="2cm" fo:margin-left="3cm" fo:margin-right="2cm" fo:margin-bottom="2cm"/><style:header-style><style:header-footer-properties svg:height="1cm" fo:margin-bottom="0.5cm" style:dynamic-spacing="false"/></style:header-style>${footer}</style:page-layout>`
  return `<?xml version="1.0" encoding="UTF-8"?><office:document-styles ${NS} office:version="1.3">
<office:font-face-decls><style:font-face style:name="Times New Roman" svg:font-family="'Times New Roman'" style:font-family-generic="roman" style:font-pitch="variable"/><style:font-face style:name="Courier New" svg:font-family="'Courier New'" style:font-family-generic="modern" style:font-pitch="fixed"/></office:font-face-decls>
<office:styles>
<style:default-style style:family="paragraph"><style:paragraph-properties style:tab-stop-distance="1.25cm"/><style:text-properties style:font-name="Times New Roman" fo:font-size="12pt" fo:language="${language}" fo:country="${country}"/></style:default-style>
<style:default-style style:family="table"><style:table-properties table:border-model="collapsing"/></style:default-style>
<style:style style:name="Standard" style:family="paragraph" style:class="text"/>
${style('Text body', para({ align: 'justify', line: '150%', indent: 1.5 }))}
${style('Capa', para({ align: 'center', line: '150%' }))}
${style('Natureza', para({ align: 'justify', left: 8 }))}
${style('Pre titulo', para({ align: 'center', line: '150%', bottom: 0.6, page: true }) + face(12, BOLD))}
${style('Resumo', para({ align: 'justify', bottom: 0.5 }))}
${style('Lista', para({ line: '115%', tabs: DOTS }))}
${style('Contents 1', para({ line: '125%', tabs: DOTS }) + face(12, BOLD))}
${style('Contents 2', para({ line: '125%', tabs: DOTS }))}
${style('Heading 1', para({ line: '150%', bottom: 0.5, keep: true, page: true }) + face(12, BOLD), ' style:default-outline-level="1"')}
${style('Heading 1 sem numero', para({ align: 'center', line: '150%', bottom: 0.5, keep: true, page: true }) + face(12, BOLD), ' style:default-outline-level="1"')}
${style('Heading 2', para({ line: '150%', top: 0.6, bottom: 0.5, keep: true }) + face(12, BOLD), ' style:default-outline-level="2"')}
${style('Alinea', para({ align: 'justify', line: '150%', left: 2.1, indent: -0.6, tabs: '<style:tab-stops><style:tab-stop style:position="0cm"/></style:tab-stops>' }))}
${style('Legenda', para({ align: 'center', top: 0.3, bottom: 0.1, keep: true }) + face(10))}
${style('Figura', para({ align: 'center', keep: true }))}
${style('Fonte', para({ top: 0.08, bottom: 0.5 }) + face(10))}
${style('Fonte da figura', para({ align: 'center', top: 0.08, bottom: 0.5 }) + face(10))}
${style('Codigo', para({ line: '105%' }) + '<style:text-properties style:font-name="Courier New" fo:font-size="8pt" fo:language="zxx" fo:country="none"/>')}
${style('Espaco', para({}) + face(8))}
${style('Referencia', para({ bottom: 0.45 }))}
${style('Header', para({ align: 'end' }) + face(10))}
${style('Footer', para({ align: 'center', line: '150%' }))}
<style:style style:name="Elo" style:family="text"><style:text-properties fo:color="#000000" style:use-window-font-color="true" style:text-underline-style="none"/></style:style>
</office:styles>
<office:automatic-styles>${sheet('folha', '')}${sheet('capa', '<style:footer-style><style:header-footer-properties svg:height="1.6cm" fo:margin-top="0.2cm" style:dynamic-spacing="false"/></style:footer-style>')}</office:automatic-styles>
<office:master-styles>${master('Capa', header('') + place, 'Capa', 'capa')}${master('Rosto', header('') + place, 'Pretextual', 'capa')}${master('Pretextual', header(''))}${master('Texto', header('<text:page-number text:select-page="current"/>'))}</office:master-styles></office:document-styles>`
}

export function toOdt(doc: Doc, pictures: Pictures, pages: Map<string, number>): Blob {
  const l = labels(doc.lang)
  const auto: string[] = []
  const files: Zippable = {}
  // A capa é a página 0; a folha de rosto, a 1. O programa refaz estes números ao abrir.
  const page = (id: string) => `<text:bookmark-ref text:reference-format="page" text:ref-name="${id}">${(pages.get(id) ?? 1) - 1}</text:bookmark-ref>`
  const line = (style: string, x: Listed) => p(style, `<text:a ${LINK} xlink:href="#${x.id}">${chars(x.text)}<text:tab/>${page(x.id)}</text:a>`)

  /** Primeiro parágrafo de uma parte: troca a folha-mestra, que decide se há número de página. */
  const opening = (name: string, parent: string, master: string, extra = '') =>
    auto.push(`<style:style style:name="${name}" style:family="paragraph" style:parent-style-name="${parent}" style:master-page-name="${master}"><style:paragraph-properties${extra}/></style:style>`)
  auto.push('<style:style style:name="P_anuncio" style:family="paragraph" style:parent-style-name="Text_20_body"><style:paragraph-properties fo:keep-with-next="always"/></style:style>')
  opening('P_capa', 'Capa', 'Capa', ' style:page-number="0"')
  opening('P_rosto', 'Capa', 'Rosto')
  opening('P_intro', 'Heading_20_1', 'Texto', ' fo:break-before="auto"')

  let serial = 0
  function grid(g: Grid): string {
    const k = ++serial
    const padding = (n: number) => (n < 9 ? 0.07 : 0.12)
    const { size, widths } = fit(g, WIDTH / PT, (n) => padding(n) / PT)
    const pad = padding(size)
    auto.push(`<style:style style:name="G${k}" style:family="table"><style:table-properties style:width="${WIDTH}cm" table:align="margins" table:border-model="collapsing" ${g.rows.length <= 16 ? ' fo:keep-with-next="always" style:may-break-between-rows="false"' : ''}/></style:style>`)
    widths.forEach((w, i) => auto.push(`<style:style style:name="G${k}.${i}" style:family="table-column"><style:table-column-properties style:column-width="${cm(w * PT)}"/></style:style>`))
    const box = (name: string, borders: string) => auto.push(`<style:style style:name="G${k}${name}" style:family="table-cell"><style:table-cell-properties fo:padding="${pad}cm" ${borders}/></style:style>`)
    const side = (top: string, bottom: string) => `fo:border-left="none" fo:border-right="none" fo:border-top="${top}" fo:border-bottom="${bottom}"`
    if (g.closed) ['h', 'c', 'z'].forEach((n) => box(n, 'fo:border="0.5pt solid #000000"'))
    else {
      box('h', side('1pt solid #000000', '0.5pt solid #000000'))
      box('c', side('none', 'none'))
      box('z', side('none', '1pt solid #000000'))
    }
    for (const [n, align, bold] of [['l', 'start', false], ['r', 'end', false], ['L', 'start', true], ['R', 'end', true]] as const)
      auto.push(`<style:style style:name="G${k}${n}" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:text-align="${align}"/><style:text-properties fo:font-size="${size}pt"${bold ? BOLD : ''}/></style:style>`)
    const cell = (box: string, i: number, text: string, bold: boolean) =>
      `<table:table-cell table:style-name="G${k}${box}" office:value-type="string">${p(`G${k}${g.left[i] ? (bold ? 'L' : 'l') : bold ? 'R' : 'r'}`, chars(text))}</table:table-cell>`
    const row = (cells: string) => `<table:table-row table:style-name="Linha">${cells}</table:table-row>`
    return p('Legenda', mark(g.id, chars(`${g.label} – ${g.caption}`)))
      + `<table:table table:name="${g.id}" table:style-name="G${k}">${widths.map((_, i) => `<table:table-column table:style-name="G${k}.${i}"/>`).join('')}`
      + `<table:table-header-rows>${row(g.head.map((h, i) => cell('h', i, h, true)).join(''))}</table:table-header-rows>`
      + g.rows.map((r, a) => row(r.map((c, i) => cell(a === g.rows.length - 1 ? 'z' : 'c', i, c, !!g.strong?.has(`${a},${i}`))).join(''))).join('')
      + `</table:table>${p('Fonte', chars(g.note ? `${g.source} ${g.note}` : g.source))}`
  }
  auto.push('<style:style style:name="Linha" style:family="table-row"><style:table-row-properties fo:keep-together="always"/></style:style>')

  function block(b: Block, i: number): string {
    switch (b.kind) {
      case 'heading': {
        const name = b.id === 'introducao' ? 'P_intro' : b.level === 2 ? 'Heading_20_2' : b.number ? 'Heading_20_1' : 'Heading_20_1_20_sem_20_numero'
        const text = b.level === 1 ? upper(b.text) : b.text
        return `<text:h text:style-name="${name}" text:outline-level="${b.level}">${mark(b.id, chars(b.number ? `${b.number} ${text}` : text))}</text:h>`
      }
      case 'p': return p(doc.body[i + 1]?.kind === 'items' ? 'P_anuncio' : 'Text_20_body', rich(b.text))
      case 'items': return b.items.map((x, i) => p('Alinea', `${letter(i)})<text:tab/>${rich(x)}`)).join('')
      case 'grid': return grid(b)
      case 'figure': {
        const scale = Math.min(WIDTH / b.width, 18.5 / b.height, 0.0388)
        const name = `Pictures/${b.id}.png`
        files[name] = [pictures.get(b.id)!, { level: 0 }]
        return p('Legenda', mark(b.id, chars(`${b.label} – ${b.caption}`)))
          + p('Figura', `<draw:frame draw:name="${b.id}" draw:style-name="Imagem" text:anchor-type="as-char" svg:width="${cm(b.width * scale)}" svg:height="${cm(b.height * scale)}"><draw:image xlink:href="${name}" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/><svg:desc>${esc(b.caption)}</svg:desc></draw:frame>`)
          + p('Fonte_20_da_20_figura', chars(b.source))
      }
      case 'code': return b.text.split('\n').map((s) => p('Codigo', chars(s))).join('') + p('Espaco', '')
      case 'ref': return p('Referencia', rich(b.text))
    }
  }
  auto.push('<style:style style:name="Imagem" style:family="graphic"><style:graphic-properties style:vertical-pos="middle" style:vertical-rel="line" fo:border="none"/></style:style>')
  auto.push(`<style:style style:name="T_B" style:family="text"><style:text-properties${BOLD}/></style:style><style:style style:name="T_I" style:family="text"><style:text-properties fo:font-style="italic"/></style:style><style:style style:name="T_BI" style:family="text"><style:text-properties fo:font-style="italic"${BOLD}/></style:style>`)

  const gap = (n: number) => p('Capa', '').repeat(n)
  const title = p('Capa', `<text:span text:style-name="T_B">${chars(upper(doc.title))}</text:span>${doc.subtitle ? `: ${chars(doc.subtitle)}` : ''}`)
  const list = (title: string, items: Listed[]) => (items.length ? p('Pre_20_titulo', chars(upper(title))) + items.map((x) => line('Lista', x)).join('') : '')
  const template = (level: number) =>
    `<text:table-of-content-entry-template text:outline-level="${level}" text:style-name="Contents_20_${level}"><text:index-entry-link-start/><text:index-entry-text/><text:index-entry-tab-stop style:type="right" style:leader-char="."/><text:index-entry-page-number/><text:index-entry-link-end/></text:table-of-content-entry-template>`
  const contents = `${p('Pre_20_titulo', chars(upper(l.contents)))}<text:table-of-content text:name="Sumario" text:protected="false"><text:table-of-content-source text:outline-level="2" text:use-index-marks="false">${template(1)}${template(2)}</text:table-of-content-source><text:index-body>${outline(doc).map((x) => line(`Contents_20_${x.level}`, x)).join('')}</text:index-body></text:table-of-content>`

  const text = [
    p('P_capa', chars(upper(doc.institution))), p('Capa', chars(upper(doc.program))), gap(5), p('Capa', chars(upper(doc.author))), gap(6), title,
    p('P_rosto', chars(upper(doc.author))), gap(11), title, gap(2), p('Natureza', chars(doc.nature)),
    p('Pre_20_titulo', chars(upper(l.abstract))), p('Resumo', rich(doc.abstract)), p('Resumo', `<text:span text:style-name="T_B">${l.keywords}:</text:span> ${chars(doc.keywords.join('; '))}.`),
    list(l.illustrations, illustrations(doc)), list(l.tables, tables(doc)),
    doc.acronyms.length ? p('Pre_20_titulo', chars(upper(l.acronyms))) + doc.acronyms.map(([k, v]) => p('Sigla', `${chars(k)}<text:tab/>${chars(v)}`)).join('') : '',
    contents, ...doc.body.map(block),
  ].join('')
  auto.push(`<style:style style:name="Sigla" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:line-height="150%" fo:margin-left="3cm" fo:text-indent="-3cm"><style:tab-stops><style:tab-stop style:position="0cm"/></style:tab-stops></style:paragraph-properties></style:style>`)

  const now = new Date().toISOString().slice(0, 19)
  const manifest = ['content.xml', 'styles.xml', 'meta.xml'].map((n) => `<manifest:file-entry manifest:full-path="${n}" manifest:media-type="text/xml"/>`).join('')
    + Object.keys(files).map((n) => `<manifest:file-entry manifest:full-path="${n}" manifest:media-type="image/png"/>`).join('')
  const zip = zipSync({
    // O formato exige este arquivo em primeiro lugar e sem compressão.
    mimetype: [strToU8('application/vnd.oasis.opendocument.text'), { level: 0 }],
    'content.xml': strToU8(`<?xml version="1.0" encoding="UTF-8"?><office:document-content ${NS} office:version="1.3"><office:font-face-decls/><office:automatic-styles>${auto.join('')}</office:automatic-styles><office:body><office:text>${text}</office:text></office:body></office:document-content>`),
    'styles.xml': strToU8(styles(doc)),
    'meta.xml': strToU8(`<?xml version="1.0" encoding="UTF-8"?><office:document-meta ${NS} office:version="1.3"><office:meta><meta:generator>${toolName(translator(doc.lang))}</meta:generator><dc:title>${esc(`${doc.title}: ${doc.subtitle}`)}</dc:title><dc:description>${esc(doc.nature)}</dc:description>${doc.author ? `<meta:initial-creator>${esc(doc.author)}</meta:initial-creator><dc:creator>${esc(doc.author)}</dc:creator>` : ''}${doc.keywords.map((k) => `<meta:keyword>${esc(k)}</meta:keyword>`).join('')}<meta:creation-date>${now}</meta:creation-date><dc:date>${now}</dc:date><dc:language>${doc.lang === 'pt' ? 'pt-BR' : 'en-US'}</dc:language></office:meta></office:document-meta>`),
    'META-INF/manifest.xml': strToU8(`<?xml version="1.0" encoding="UTF-8"?><manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.3"><manifest:file-entry manifest:full-path="/" manifest:version="1.3" manifest:media-type="application/vnd.oasis.opendocument.text"/>${manifest}</manifest:manifest>`),
    ...files,
  })
  return new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/vnd.oasis.opendocument.text' })
}
