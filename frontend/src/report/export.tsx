import { record } from '../audit/record.ts'
import { diagramLabels } from '../editor/labels.ts'
import { constructScores } from '../core/estimate.ts'
import { translator, useLangStore } from '../i18n.ts'
import { toEngine } from '../model/toEngine.ts'
import { validate } from '../model/validate.ts'
import { currentResults, type Results } from '../state/analysis.ts'
import { dataReport } from '../stats/index.ts'
import { currentModel, useProject } from '../state/project.ts'
import { currentScreen, useUi } from '../state/ui.ts'
import { download, safeName } from '../ui/files.ts'
import { buildReport } from './build.ts'
import { reportFacts } from './facts.ts'
import { figureSvg, sectionFigures, toPng } from './figure.tsx'
import { rScript } from './rcode.ts'
import { escapeHtml, tableHtml } from './render.ts'
import type { Section } from './types.ts'

function context() {
  const { lang } = useLangStore.getState()
  const t = translator(lang)
  const project = useProject.getState().project!
  const model = currentModel()!
  const results = currentResults()
  const name = safeName(`${project.name} - ${model.name}`)
  const sections = [
    ...(project.dataset && results.input && results.estimate
      ? buildReport({ model, facts: reportFacts(model, project.dataset, results.input), settings: project.settings, results, lang }).sections : []),
    ...dataReport(project.dataRuns ?? [], project.dataset, t).sections,
  ]
  const ui = useUi.getState()
  const figure = () => figureSvg(model, diagramLabels(results, { edge: ui.edgeLabel, node: ui.nodeLabel, item: ui.itemLabel }, lang), results.input)
  return { lang, t, project, model, results, name, sections, figure, toast: ui.toast }
}

/**
 * O projeto inteiro em um só arquivo JSON. O bloco `derived` traz o código R e o
 * desenho já prontos, para quem abrir o arquivo sem a ferramenta; ao importar,
 * ele é ignorado e refeito a partir do modelo.
 */
export function exportProject(): void {
  if (!useProject.getState().project) return
  // Antes de ler: o próprio arquivo registra que foi exportado.
  record({ kind: 'file', what: 'project', name: `${safeName(useProject.getState().project!.name)}.plsweb` })
  const project = useProject.getState().project!
  const { lang } = useLangStore.getState()
  const t = translator(lang)
  const results = currentResults()
  const ui = useUi.getState()
  const none: Results = { input: null, estimate: null, bootstrap: null, prediction: null, staleBootstrap: false, stalePrediction: false, failure: null }
  const derived = project.models.map((model) => {
    const valid = !!project.dataset && validate(model, project.dataset, (pt) => pt, project.settings).every((i) => i.level !== 'error')
    const input = valid ? toEngine(model, project.dataset!, project.settings) : null
    const active = model.id === project.activeModel
    const labels = diagramLabels(active ? results : none, { edge: ui.edgeLabel, node: ui.nodeLabel, item: ui.itemLabel }, lang)
    return {
      model: model.name,
      script: input ? rScript(input, { modelName: model.name, bootstrap: active ? results.bootstrap : null, prediction: active ? results.prediction : null, analyses: active ? results.analyses : undefined }, t) : null,
      svg: model.constructs.length ? figureSvg(model, labels, input).svg : null,
    }
  })
  download(`${safeName(project.name)}.plsweb`, JSON.stringify({ ...project, screen: currentScreen(), derived }), 'application/json')
  ui.toast(t('Projeto completo salvo na pasta de downloads. Use Importar para continuar em outro computador.', 'Whole project saved to the downloads folder. Use Import to continue on another computer.'), 'ok')
}

/** Nome de aba válido no Excel: até 31 caracteres, sem símbolos reservados e sem repetição. */
function sheetName(s: string, used: Set<string>): string {
  const base = s.replace(/[\\/?*[\]:]/g, ' ').replace(/ +/g, ' ').slice(0, 31).trim()
  let name = base
  for (let i = 2; used.has(name.toLowerCase()); i++) name = `${base.slice(0, 28)} ${i}`
  used.add(name.toLowerCase())
  return name
}

export async function exportWorkbook(): Promise<void> {
  const { sections, name, t, toast } = context()
  if (!sections.length) return
  const { default: write } = await import('write-excel-file/browser')
  const used = new Set<string>()
  const sheets = sections.map((s) => {
    const width = Math.max(1, ...s.tables.map((x) => x.columns.length + 1))
    const text = (v: string, bold = false) => ({ value: v, type: String, ...(bold ? { fontWeight: 'bold' as const } : {}) })
    const data = [
      [text(s.title, true)], [text(s.lead)], [],
      ...(s.text ?? []).flatMap((x) => [[text(x.title, true)], ...x.text.map((r) => [text(r.map((i) => i.text).join(''))]), []]),
      ...s.tables.flatMap((tb) => [
        ...(tb.title ? [[text(tb.title, true)]] : []),
        [text(tb.corner, true), ...tb.columns.map((c) => ({ ...text(c, true), wrap: true }))],
        ...tb.rows.map((r) => [
          text(r.head),
          ...r.cells.map((c) =>
            c.v === null ? null
            : typeof c.v === 'string' ? text(c.v, c.strong)
            : { value: c.v, type: Number, format: c.digits === 0 ? '0' : c.digits === 2 ? '0.00' : '0.000', ...(c.strong ? { fontWeight: 'bold' as const } : {}) },
          ),
        ]),
        ...(tb.note ? [[text(tb.note)]] : []), [],
      ]),
      ...s.criteria.filter((c) => !c.other).map((c) => [text(`${c.text} ${c.source}`)]),
      ...(s.criteria.some((c) => c.other) ? [[text(t('Limites de outras fontes', 'Cutoffs from other sources'), true)]] : []),
      ...s.criteria.filter((c) => c.other).map((c) => [text(`${c.text} ${c.source}`)]),
      ...s.advice.map((a) => [text(a)]),
    ]
    return { sheet: sheetName(s.title, used), data, columns: [{ width: 34 }, ...Array.from({ length: width }, () => ({ width: 16 }))] }
  })
  record({ kind: 'file', what: 'xlsx', name: `${name}.xlsx` })
  download(`${name}.xlsx`, await write(sheets).toBlob())
  toast(t('Relatório salvo em Excel na pasta de downloads.', 'Report saved as Excel to the downloads folder.'), 'ok')
}

export async function exportWord(): Promise<void> {
  const { sections, name, lang, t, model, project, figure, toast } = context()
  if (!sections.length) return
  const { toDocx } = await import('./word.ts')
  const f = model.constructs.length ? figure() : null
  try {
    const png = f && new Uint8Array(await (await toPng(f)).arrayBuffer())
    const figures = new Map(await Promise.all(sections.map(async (s) =>
      [s.id, await Promise.all(sectionFigures(s, lang).map(async (g) => ({ title: g.title, width: g.width, height: g.height, png: new Uint8Array(await (await toPng(g)).arrayBuffer()) })))] as const)))
    const file = toDocx({
      title: model.name, subtitle: `${project.name}. ${new Date().toLocaleDateString(lang === 'pt' ? 'pt-BR' : 'en-US')}`, author: project.cover?.author ?? '',
      sections, figure: f && png ? { png, width: f.width, height: f.height } : undefined, figures, lang, t,
    })
    record({ kind: 'file', what: 'docx', name: `${name}.docx` })
    download(`${name}.docx`, new Blob([file as Uint8Array<ArrayBuffer>], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }))
    toast(t('Relatório salvo em Word na pasta de downloads.', 'Report saved as Word to the downloads folder.'), 'ok')
  } catch {
    toast(t('Não foi possível gerar o Word. Use o HTML, que também abre no Word.', 'The Word file could not be generated. Use the HTML, which also opens in Word.'), 'error')
  }
}

export async function exportOther(kind: 'tex' | 'csv' | 'json'): Promise<void> {
  const { sections, name, lang, t, model, toast } = context()
  if (!sections.length) return
  const { toLatex, toCsvZip, toJson } = await import('./formats.ts')
  const file = kind === 'csv' ? `${name} - ${t('tabelas', 'tables')}.zip` : `${name}.${kind}`
  record({ kind: 'file', what: kind, name: file })
  if (kind === 'csv') download(file, new Blob([toCsvZip(sections, lang) as Uint8Array<ArrayBuffer>], { type: 'application/zip' }))
  else download(file, kind === 'tex' ? toLatex(sections, model.name, lang) : toJson(sections, model.name, t), kind === 'json' ? 'application/json' : 'application/x-tex;charset=utf-8')
  toast(t('Arquivo salvo na pasta de downloads.', 'File saved to the downloads folder.'), 'ok')
}

function sectionHtml(s: Section, lang: 'pt' | 'en'): string {
  const t = translator(lang)
  const criteria = (list: Section['criteria'], title: string) =>
    list.length ? `${title ? `<h3>${title}</h3>` : ''}<ul>${list.map((c) => `<li>${escapeHtml(c.text)} <i>${escapeHtml(c.source)}</i></li>`).join('')}</ul>` : ''
  return `<section><h2>${escapeHtml(s.title)}</h2><p>${escapeHtml(s.lead)}</p>${(s.text ?? []).map((x) => `<h3>${escapeHtml(x.title)}</h3>${x.text.map((r) => `<p>${escapeHtml(r.map((i) => i.text).join(''))}</p>`).join('')}`).join('')}${s.tables
    .map((tb) => `<div class="t">${tableHtml(tb, lang, t, true)}${tb.note ? `<p class="n">${escapeHtml(tb.note)}</p>` : ''}</div>`).join('')}${sectionFigures(s, lang).map((g) => `<h3>${escapeHtml(g.title)}</h3>${g.svg}`).join('')}${
    criteria(s.criteria.filter((c) => !c.other), '')}${criteria(s.criteria.filter((c) => c.other), t('Limites de outras fontes', 'Cutoffs from other sources'))}${
    s.advice.length ? `<h3>${t('O que fazer', 'What to do')}</h3><ul>${s.advice.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>` : ''}</section>`
}

export function exportHtml(): void {
  const { sections, name, lang, t, model, project, figure, toast } = context()
  if (!sections.length) return
  const html = `<!doctype html><html lang="${lang === 'pt' ? 'pt-BR' : 'en'}"><meta charset="utf-8"><title>${escapeHtml(name)}</title><style>
body{font:15px/1.5 "Segoe UI",Arial,sans-serif;color:#1c2b33;max-width:1100px;margin:40px auto;padding:0 24px}h1{font-size:26px}h2{font-size:20px;margin-top:44px;border-top:1px solid #d5dcdf;padding-top:20px}
.t{overflow-x:auto;margin:14px 0 22px}.n{color:#55646c;font-size:13px}svg{max-width:100%;height:auto}small.ok{color:#22684a}small.warn{color:#8a5a00}small.bad{color:#a02c22}li{margin:4px 0}</style>
<h1>${escapeHtml(model.name)}</h1><p>${escapeHtml(project.name)}. ${new Date().toLocaleDateString(lang === 'pt' ? 'pt-BR' : 'en-US')}</p>${model.constructs.length ? figure().svg : ''}${sections.map((s) => sectionHtml(s, lang)).join('')}</html>`
  record({ kind: 'file', what: 'html', name: `${name}.html` })
  download(`${name}.html`, html, 'text/html;charset=utf-8')
  toast(t('Relatório salvo em HTML na pasta de downloads.', 'Report saved as HTML to the downloads folder.'), 'ok')
}

export function exportFigure(kind: 'svg' | 'png'): void {
  const { name, figure, t, toast } = context()
  const f = figure()
  record({ kind: 'file', what: kind, name: `${name}.${kind}` })
  const done = () => toast(t('Figura salva na pasta de downloads.', 'Figure saved to the downloads folder.'), 'ok')
  if (kind === 'svg') {
    download(`${name}.svg`, f.svg, 'image/svg+xml;charset=utf-8')
    done()
  } else
    void toPng(f).then(
      (b) => {
        download(`${name}.png`, b)
        done()
      },
      () => toast(t('Não foi possível gerar o PNG. Use o SVG.', 'The PNG could not be generated. Use the SVG.'), 'error'),
    )
}

/** Escores padronizados, no separador decimal do idioma, prontos para o Excel. */
export function exportScores(): void {
  const { results, name, lang, t, toast } = context()
  const { input } = results
  if (!input) return
  const { ids, scores } = constructScores(input.spec, input.data)
  const [sep, dec] = lang === 'pt' ? [';', ','] : [',', '.']
  const quote = (s: string) => `"${s.replaceAll('"', '""')}"`
  const lines = [
    ids.map((id) => quote(input.label[id])).join(sep),
    ...scores[0].map((_, r) => scores.map((s) => s[r].toFixed(6).replace('.', dec)).join(sep)),
  ]
  const file = `${name} - ${t('escores', 'scores')}.csv`
  record({ kind: 'file', what: 'scores', name: file })
  download(file, `\uFEFF${lines.join('\r\n')}`, 'text/csv;charset=utf-8')
  toast(t('Escores salvos em CSV na pasta de downloads.', 'Scores saved as CSV to the downloads folder.'), 'ok')
}
