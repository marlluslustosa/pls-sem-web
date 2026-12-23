import { formatNumber, formatP, type Lang, type T } from '../i18n.ts'
import type { Cell, Status, Table } from './types.ts'

export function cellText(c: Cell, lang: Lang): string {
  if (c.v === null) return '–'
  if (typeof c.v === 'string') return c.v
  return c.p ? formatP(c.v, lang) : formatNumber(c.v, lang, c.digits ?? 3)
}
export function statusText(s: Status, t: T): string {
  return s === 'ok' ? t('atende', 'met') : s === 'warn' ? t('atenção', 'attention') : t('não atende', 'not met')
}
export const statusIcon: Record<Status, string> = { ok: '✓', warn: '!', bad: '✕' }

/** Coluna com algum texto longo fica inteira à esquerda; as demais, à direita. */
export const isTextColumn = (tb: Table, i: number) =>
  tb.rows.some((r) => typeof r.cells[i]?.v === 'string' && (r.cells[i].v as string).length > 12)

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** Tabela em HTML com estilo embutido: cola formatada no Word e no Google Docs. */
export function tableHtml(tb: Table, lang: Lang, t: T, withStatus: boolean): string {
  const rule = '1px solid #1c2b33'
  const th = (s: string, left: boolean) => `<th style="border-top:${rule};border-bottom:${rule};padding:4px 8px;text-align:${left ? 'left' : 'right'};font-weight:600">${escapeHtml(s)}</th>`
  const last = tb.rows.length - 1
  const rows = tb.rows.map((r, i) => {
    const end = i === last ? `border-bottom:${rule};` : ''
    const cells = r.cells.map((c, k) => {
      const text = escapeHtml(cellText(c, lang))
      const mark = withStatus && c.status && c.tag !== ' ' ? ` <small class="${c.status}">${statusIcon[c.status]} ${escapeHtml(c.tag ?? statusText(c.status, t))}</small>` : ''
      return `<td style="${end}padding:3px 8px;text-align:${isTextColumn(tb, k) ? 'left' : 'right'}">${c.strong ? `<b>${text}</b>` : text}${mark}</td>`
    })
    return `<tr><td style="${end}padding:3px 8px;text-align:left">${escapeHtml(r.head)}</td>${cells.join('')}</tr>`
  })
  const caption = tb.title ? `<caption style="text-align:left;font-weight:600;padding:4px 0">${escapeHtml(tb.title)}</caption>` : ''
  return `<table style="border-collapse:collapse;font-size:10.5pt">${caption}<thead><tr>${th(tb.corner, true)}${tb.columns.map((c, k) => th(c, isTextColumn(tb, k))).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`
}

export async function copyTable(tb: Table, lang: Lang, t: T): Promise<void> {
  const plain = [[tb.corner, ...tb.columns], ...tb.rows.map((r) => [r.head, ...r.cells.map((c) => cellText(c, lang))])].map((r) => r.join('\t')).join('\n')
  const html = tableHtml(tb, lang, t, false)
  if (typeof ClipboardItem === 'undefined') return navigator.clipboard.writeText(plain)
  await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([plain], { type: 'text/plain' }), 'text/html': new Blob([html], { type: 'text/html' }) })])
}
