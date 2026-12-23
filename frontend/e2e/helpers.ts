import { readFileSync } from 'node:fs'
import { expect, test as base, type Page } from '@playwright/test'

/** Falha se a página gerar erro ou pedir qualquer coisa fora do próprio endereço. */
export const test = base.extend<{ app: Page }>({
  app: async ({ page, baseURL }, run) => {
    const problems: string[] = []
    page.on('pageerror', (e) => problems.push(`erro: ${e.message}`))
    // Recarregar interrompe o que estava baixando, e o Firefox avisa como se fosse erro.
    page.on('console', (m) => m.type() === 'error' && !/NS_BINDING_ABORTED|status=2152398850/.test(m.text()) && problems.push(`console: ${m.text()}`))
    await page.route('**/*', (r) => {
      const url = r.request().url()
      if (url.startsWith(baseURL!) || url.startsWith('blob:') || url.startsWith('data:')) return r.continue()
      problems.push(`rede externa: ${url}`)
      return r.abort()
    })
    await page.goto('./')
    await run(page)
    expect(problems).toEqual([])
  },
})
export { expect }

export const example = async (page: Page, title: string) => {
  await page.locator('.cards button', { hasText: title }).click()
  await expect(page.locator('.canvas')).toContainText('R²')
}
export const paths = (page: Page) => page.locator('.hypotheses code')

/** Arrasta os indicadores escolhidos na lista até um ponto da tela de desenho. */
export async function dragItems(page: Page, items: string[], x: number, y: number) {
  await page.locator(`[data-item="${items[0]}"]`).click()
  if (items.length > 1) await page.locator(`[data-item="${items.at(-1)}"]`).click({ modifiers: ['Shift'] })
  await page.locator(`[data-item="${items[0]}"]`).dragTo(page.locator('.canvas'), { targetPosition: { x, y } })
}

/** Centro da elipse de um constructo, em pixels da página. */
export async function center(page: Page, name: string) {
  const box = await page.locator('.react-flow__node', { hasText: name }).locator('ellipse').last().boundingBox()
  return { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 }
}
export async function drag(page: Page, a: { x: number; y: number }, b: { x: number; y: number }) {
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 5 })
  await page.mouse.move(b.x, b.y, { steps: 5 })
  await page.mouse.up()
}

export const seq = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i + 1}`)

export const corp = JSON.parse(readFileSync(new URL('../public/examples/corp_rep_data.json', import.meta.url), 'utf8')) as {
  columns: { name: string; values: (number | null)[] }[]
}
/** O mesmo arquivo do livro como o Excel brasileiro salva: ponto e vírgula, vírgula decimal e Windows-1252. */
export function brazilianCsv(rename: (n: string) => string = (n) => n): Buffer {
  const rows = corp.columns[0].values.map((_, r) =>
    [...corp.columns.map((c) => { const v = c.values[r]; return v === null ? '' : v === -99 ? '-99' : v.toFixed(1).replace('.', ',') }), 'São Paulo'].join(';'))
  return Buffer.from([[...corp.columns.map((c) => rename(c.name)), 'região'].join(';'), ...rows].join('\r\n'), 'latin1')
}
