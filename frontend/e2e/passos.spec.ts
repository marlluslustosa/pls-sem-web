import { copyFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { strFromU8, unzipSync } from 'fflate'
import type { Page } from '@playwright/test'
import { example, expect, test } from './helpers.ts'

const go = (app: Page, name: string) => app.getByRole('list', { name: 'Passos' }).getByRole('button', { name }).click()
const calc = async (app: Page, item: RegExp) => {
  await app.getByRole('button', { name: 'Escolher cálculo' }).click()
  await app.getByRole('menuitem', { name: item }).click()
}
const openSteps = async (app: Page) => {
  await app.getByRole('button', { name: 'Exportar', exact: true }).click()
  await app.getByRole('menuitem', { name: /Passos da execução/ }).click()
}
const save = async (app: Page, kind: 'PDF' | 'ODT') => {
  const [d] = await Promise.all([app.waitForEvent('download', { timeout: 50_000 }), app.getByRole('button', { name: `Baixar ${kind}` }).click()])
  // Para conferir o documento com os olhos: PLSWEB_SAIDA=pasta.
  if (process.env.PLSWEB_SAIDA) copyFileSync(await d.path(), `${process.env.PLSWEB_SAIDA}/${d.suggestedFilename()}`)
  return { name: d.suggestedFilename(), bytes: await readFile(await d.path()) }
}
const textOf = (xml: string) => xml.replace(/<text:(p|h|table-cell)[ >]/g, '\n$&').replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, c) => String.fromCharCode(Number(c)))

/** Uma sessão de verdade: calcula, corrige, desfaz, renomeia, cancela, exclui e recalcula. */
test('passos da execução guardam cada momento como ele foi', async ({ app }) => {
  test.setTimeout(150_000)
  await example(app, 'modelo simples')
  await go(app, 'Dados')
  await app.getByRole('tab', { name: 'Casos' }).click()
  await app.getByRole('button', { name: /^cusa, caso 1:/ }).click()
  await app.locator('td.cell input').fill('7')
  await app.locator('td.cell input').press('Enter')
  await app.locator('td.cell input').press('Escape')
  await app.getByRole('button', { name: /^cusa, caso 2:/ }).click()
  await app.locator('td.cell input').fill('1')
  await app.locator('td.cell input').press('Enter')
  await app.locator('td.cell input').press('Escape')
  await app.keyboard.press('Control+z')
  await go(app, 'Modelo')
  await app.locator('.calculate').getByRole('button', { name: 'Calcular', exact: true }).click()
  await app.getByRole('button', { name: /Confiabilidade/ }).click()
  await app.getByRole('button', { name: /Validade discriminante/ }).click()
  await app.getByRole('button', { name: 'Coeficientes de caminho' }).click()
  const before = await app.locator('.report-table').first().innerText()
  // Renomeia depois de calcular: o passo antigo precisa continuar com o nome antigo.
  await go(app, 'Modelo')
  await app.locator('.react-flow__node', { hasText: 'LIKE' }).first().click()
  await app.getByLabel('Nome', { exact: true }).fill('SIMPATIA')
  await app.keyboard.press('Enter')
  await calc(app, /Bootstrapping/)
  await app.getByLabel(/Subamostras/).fill('500')
  await app.getByRole('button', { name: 'Iniciar' }).click()
  await expect(app.getByRole('heading', { name: 'Significância dos caminhos' })).toBeVisible({ timeout: 40_000 })
  await app.getByRole('button', { name: 'Mediação' }).click()
  await calcFromMenu(app, /Bootstrapping/)
  await app.getByLabel(/Subamostras/).fill('50000')
  await app.getByRole('button', { name: 'Iniciar' }).click()
  await app.locator('.job').getByRole('button', { name: 'Cancelar' }).click()
  await go(app, 'Modelo')
  await app.getByRole('tab', { name: /Hipóteses/ }).click()
  await app.getByLabel('Escreva uma hipótese').fill('CUSL -> COMP')
  await app.keyboard.press('Enter')
  await app.getByRole('button', { name: 'Excluir H2', exact: true }).click()
  await app.locator('.calculate').getByRole('button', { name: 'Calcular', exact: true }).click()
  await app.getByRole('button', { name: 'Coeficientes de caminho' }).click()
  const after = await app.locator('.report-table').first().innerText()
  expect(after).not.toBe(before)

  if (process.env.PLSWEB_SAIDA) {
    await app.getByRole('button', { name: 'Exportar', exact: true }).click()
    const [d] = await Promise.all([app.waitForEvent('download'), app.getByRole('menuitem', { name: /Projeto completo/ }).click()])
    copyFileSync(await d.path(), `${process.env.PLSWEB_SAIDA}/sessao.plsweb`)
  }
  await openSteps(app)
  const dialog = app.getByRole('dialog')
  await dialog.getByLabel('Instituição').fill('Universidade Federal do Exemplo')
  await dialog.getByLabel('Autoria').fill('Maria do Exemplo')
  await dialog.getByLabel('Cidade').fill('Fortaleza')
  await expect(dialog.getByRole('row', { name: /Correção de valores/ })).toBeVisible()
  await dialog.getByRole('tab', { name: /Registro completo/ }).click()
  await expect(dialog.getByText('Ligação CUSL → COMP recusada pela ferramenta: criaria um ciclo')).toBeVisible()
  await expect(dialog.getByText(/Maria do Exemplo/)).toHaveCount(0)

  const odt = await save(app, 'ODT')
  expect(odt.name).toBe('Reputação corporativa - passos da execução.odt')
  expect(odt.bytes.subarray(30, 77).toString()).toBe('mimetypeapplication/vnd.oasis.opendocument.text')
  const files = unzipSync(odt.bytes)
  const text = textOf(strFromU8(files['content.xml']))
  expect(strFromU8(files['meta.xml'])).toContain('<dc:creator>Maria do Exemplo</dc:creator>')
  for (const s of [
    'UNIVERSIDADE FEDERAL DO EXEMPLO', 'RESUMO', 'SUMÁRIO', '1 INTRODUÇÃO', 'Correção de valores da base', 'Exame da confiabilidade e da validade convergente', 'Cálculo interrompido',
    'Revisão do modelo', '5 COMO CITAR ESTA FERRAMENTA', 'LUSTOSA, Marllus. PLS-SEM Web', 'REFERÊNCIAS', 'APÊNDICE A – REGISTRO CRONOLÓGICO COMPLETO', 'estimate_pls(',
    'Bootstrapping: cancelado antes do fim', 'desfazer', 'Clique em “Bootstrapping…',
  ]) expect(text, s).toContain(s)
  // Ordem da sessão, e não a da literatura.
  const at = (s: string) => text.lastIndexOf(s)
  expect(text.indexOf('REFERÊNCIAS', text.indexOf('5 COMO CITAR', text.indexOf('4 CONSIDERAÇÕES', 5000)))).toBeGreaterThan(0)
  expect(at('caminho COMP → CUSL excluído')).toBeGreaterThan(at('constructo LIKE renomeado para SIMPATIA'))
  // As tabelas de cada cálculo trazem os nomes e os números daquele momento.
  const rows = (t: string) => t.split('\n').flatMap((l) => l.trim().split(/\s+/)).filter((v) => /^−?\d,\d{3}$/.test(v))
  for (const v of [...rows(before), ...rows(after)]) expect(text).toContain(v)
  expect(text).toMatch(/Coeficientes de caminho[\s\S]*LIKE[\s\S]*Coeficientes de caminho[\s\S]*SIMPATIA/)

  const pdf = await save(app, 'PDF')
  expect(pdf.name).toBe('Reputação corporativa - passos da execução.pdf')
  expect(pdf.bytes.subarray(0, 5).toString()).toBe('%PDF-')
  expect(pdf.bytes.length).toBeGreaterThan(60_000)
})

test('editar durante o bootstrapping não tira o cálculo do registro', async ({ app }) => {
  await example(app, 'modelo simples')
  await calc(app, /Bootstrapping/)
  await app.getByLabel(/Subamostras/).fill('12000')
  await app.getByRole('button', { name: 'Iniciar' }).click()
  await expect(app.locator('.job')).toBeVisible()
  await app.locator('.react-flow__node', { hasText: 'LIKE' }).first().click()
  await app.keyboard.press('Delete')
  await expect(app.locator('.react-flow__node')).toHaveCount(3)
  await expect(app.locator('.job')).toBeVisible()
  await expect(app.locator('.job')).toHaveCount(0, { timeout: 50_000 })
  await openSteps(app)
  await expect(app.getByRole('dialog').getByRole('row', { name: /Bootstrapping.*12\.000 subamostras/ })).toBeVisible()
  const text = textOf(strFromU8(unzipSync((await save(app, 'ODT')).bytes)['content.xml']))
  expect(text).toMatch(/terminou o bootstrapping do modelo “Simples”[^\n]*LIKE\u00a0→ CUSA/)
  expect(text).toContain('esses números não valem para a versão final')
})

/** No Relatório, o cálculo sai pelo menu. */
async function calcFromMenu(app: Page, item: RegExp) {
  await app.getByRole('menuitem', { name: 'Calcular' }).click()
  await app.getByRole('menuitem', { name: item }).click()
}
