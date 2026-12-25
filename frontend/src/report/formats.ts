import { strToU8, zipSync } from 'fflate'
import type { Lang, T } from '../i18n.ts'
import { cellText, isTextColumn } from './render.ts'
import type { Section } from './types.ts'

const TEX: Record<string, string> = {
  '\\': '\\textbackslash{}', '{': '\\{', '}': '\\}', '&': '\\&', '%': '\\%', $: '\\$', '#': '\\#', _: '\\_', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}',
  '→': '$\\rightarrow$', '×': '$\\times$', '−': '$-$', '²': '\\textsuperscript{2}', '⁻': '\\textsuperscript{$-$}', ...Object.fromEntries([...'⁰¹³⁴⁵⁶⁷⁸⁹'].map((c) => [c, `\\textsuperscript{${'⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)}}`])), ρ: '$\\rho$', β: '$\\beta$', '<': '$<$', '>': '$>$', '≤': '$\\leq$', '≥': '$\\geq$', '–': '--',
}
const tex = (s: string) => s.replace(/[\\{}&%$#_~^→×−²⁻⁰¹³⁴⁵⁶⁷⁸⁹ρβ<>≤≥–]/g, (c) => TEX[c])

/** Documento LaTeX completo, com uma tabela `booktabs` por tabela do relatório. */
export function toLatex(sections: Section[], title: string, lang: Lang): string {
  const body = sections.map((s) => [
    `\\section{${tex(s.title)}}`, tex(s.lead), '',
    ...(s.text ?? []).flatMap((x) => [`\\subsection*{${tex(x.title)}}`, ...x.text.map((r) => `${tex(r.map((i) => i.text).join(''))}\n`)]),
    ...s.tables.map((tb) => {
      const cols = `l${tb.columns.map((_, i) => (isTextColumn(tb, i) ? 'l' : 'r')).join('')}`
      const row = (c: string[]) => `    ${c.map(tex).join(' & ')} \\\\`
      return [
        '\\begin{table}[htbp]', '  \\centering', `  \\caption{${tex(tb.title && tb.title !== s.title ? `${s.title}: ${tb.title}` : s.title)}}`,
        // Tabela larga encolhe até a margem; as demais ficam no tamanho natural.
        '  \\begin{adjustbox}{max width=\\textwidth}', `  \\begin{tabular}{${cols}}`, '    \\toprule', row([tb.corner, ...tb.columns]), '    \\midrule',
        ...tb.rows.map((r) => row([r.head, ...r.cells.map((c) => cellText(c, lang))])), '    \\bottomrule', '  \\end{tabular}', '  \\end{adjustbox}',
        ...(tb.note ? [`  \\par\\smallskip\\footnotesize ${tex(tb.note)}`] : []), '\\end{table}', '',
      ].join('\n')
    }),
  ].join('\n')).join('\n\\clearpage\n')
  return `\\documentclass[12pt,a4paper]{article}
\\usepackage[T1]{fontenc}
\\usepackage[utf8]{inputenc}
\\usepackage[${lang === 'pt' ? 'brazilian' : 'english'}]{babel}
\\usepackage{booktabs,adjustbox,amsmath}
\\usepackage[margin=2.5cm]{geometry}
\\title{${tex(title)}}
\\date{}
\\begin{document}
\\maketitle
${body}
\\end{document}
`
}

/** Um CSV por tabela, em um arquivo ZIP, com o separador que o Excel do idioma espera. */
export function toCsvZip(sections: Section[], lang: Lang): Uint8Array {
  const [sep, dec] = lang === 'pt' ? [';', ','] : [',', '.']
  const text = (s: string) => `"${s.replaceAll('"', '""')}"`
  const files: Record<string, Uint8Array> = {}
  let k = 0
  for (const s of sections)
    for (const tb of s.tables) {
      const name = `${String(++k).padStart(2, '0')} ${s.title}${tb.title && tb.title !== s.title ? ` - ${tb.title}` : ''}`.replace(/[\\/:*?"<>|]+/g, ' ')
      const lines = [
        [tb.corner, ...tb.columns].map(text).join(sep),
        ...tb.rows.map((r) => [text(r.head), ...r.cells.map((c) => (c.v === null ? '' : typeof c.v === 'string' ? text(c.v) : String(c.v).replace('.', dec)))].join(sep)),
      ]
      files[`${name}.csv`] = strToU8(`\uFEFF${lines.join('\r\n')}\r\n`)
    }
  return zipSync(files)
}

/** Tabelas com os números sem arredondar, para outros programas. */
export function toJson(sections: Section[], title: string, t: T): string {
  return JSON.stringify({
    tool: t('PLS-SEM Web', 'Web PLS-SEM'), title,
    sections: sections.map((s) => ({
      id: s.id, title: s.title,
      ...(s.text ? { text: s.text.map((x) => ({ title: x.title, paragraphs: x.text.map((r) => r.map((i) => i.text).join('')) })) } : {}),
      tables: s.tables.map((tb) => ({ title: tb.title ?? s.title, columns: [tb.corner, ...tb.columns], rows: tb.rows.map((r) => [r.head, ...r.cells.map((c) => c.v)]), note: tb.note })),
    })),
  }, null, 1)
}
