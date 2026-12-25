import type { Page } from '@playwright/test'
import { example, expect, test } from './helpers.ts'

/** Confere a tela atual contra o seminr no navegador. */
async function check(app: Page) {
  await app.getByRole('menuitem', { name: 'R', exact: true }).click()
  await app.getByRole('menuitem', { name: /Conferir com o seminr/ }).click()
  await app.getByRole('button', { name: 'Conferir', exact: true }).click()
  await expect(app.getByText('Todos os números coincidem com o seminr 2.5.0.')).toBeVisible({ timeout: 200_000 })
  await app.keyboard.press('Escape')
}

/** Os quatro exemplos calculados em R, dentro do navegador, contra o núcleo rápido. */
test('núcleo e seminr coincidem nos quatro exemplos', async ({ app }) => {
  for (const title of ['modelo simples', 'modelo estendido', 'Influenciadores', 'ECSI']) {
    if (title !== 'modelo simples') {
      await app.getByRole('menuitem', { name: 'Arquivo' }).click()
      await app.getByRole('menuitem', { name: 'Abrir exemplo…' }).click()
    }
    await example(app, title)
    const t0 = Date.now()
    await app.getByRole('menuitem', { name: 'R', exact: true }).click()
    await app.getByRole('menuitem', { name: /Conferir com o seminr/ }).click()
    await app.getByRole('button', { name: 'Conferir', exact: true }).click()
    await expect(app.getByText('Todos os números coincidem com o seminr 2.5.0.')).toBeVisible({ timeout: 200_000 })
    console.log(`${title}: ${((Date.now() - t0) / 1000).toFixed(1)} s`)
    await app.keyboard.press('Escape')
  }
})

test('console R: dados, modelo, erro e modelo trazido do código', async ({ app }) => {
  await example(app, 'ECSI')
  await app.getByRole('menuitem', { name: 'R', exact: true }).click()
  await app.getByRole('menuitem', { name: /Console R/ }).click()
  await app.getByLabel('Código R').fill('nrow(dados)\nround(modelo$rSquared["Rsq", "Loyalty"], 3)\nstop("fim")')
  await app.getByRole('button', { name: 'Executar' }).click()
  await expect(app.locator('.code.output')).toContainText('[1] 250', { timeout: 60_000 })
  await expect(app.locator('.code.output')).toContainText('0.457')
  await expect(app.locator('.code.output')).toContainText('Erro: fim')
  await app.getByLabel('Código R').fill(`m <- estimate_pls(data = corp_rep_data,
    measurement_model = constructs(composite("COMP", multi_items("comp_", 1:3)), composite("LIKE", multi_items("like_", 1:3)), composite("CUSL", multi_items("cusl_", 1:3))),
    structural_model = relationships(paths(from = c("COMP", "LIKE"), to = "CUSL")))`)
  await app.getByRole('button', { name: 'Executar' }).click()
  await app.getByRole('button', { name: 'Trazer para a tela' }).click({ timeout: 60_000 })
  await expect(app.locator('.react-flow__node')).toHaveCount(3)
  await expect(app.locator('.canvas')).toContainText('R² 0,')
})

test('console R com a tela vazia: o código inicial trata o −99 como ausente', async ({ app }) => {
  await app.getByRole('button', { name: 'Tutorial', exact: true }).click()
  await app.getByRole('button', { name: 'Sair do tutorial' }).click()
  await app.getByRole('menuitem', { name: 'R', exact: true }).click()
  await app.getByRole('menuitem', { name: /Console R/ }).click()
  await app.getByRole('button', { name: 'Executar' }).click()
  await app.getByRole('button', { name: 'Trazer para a tela' }).click({ timeout: 60_000 })
  await expect(app.locator('.canvas')).toContainText('R² 0,386')
  // O valor da tela vem dos dados do projeto; o do R precisa ser o mesmo.
  await app.getByRole('menuitem', { name: 'R', exact: true }).click()
  await app.getByRole('menuitem', { name: /Console R/ }).click()
  const code = app.getByLabel('Código R')
  await code.fill(`${await code.inputValue()}\nround(modelo$rSquared["Rsq", "CUSL"], 3)`)
  await app.getByRole('button', { name: 'Executar' }).click()
  await expect(app.locator('.code.output')).toContainText('0.386', { timeout: 60_000 })
})

test('bootstrap pelo R do navegador dá os mesmos números do núcleo', async ({ app }) => {
  await example(app, 'modelo simples')
  const run = async () => {
    await app.getByRole('navigation', { name: 'Telas do projeto' }).getByRole('button', { name: 'Modelo' }).click()
    await app.getByRole('button', { name: 'Escolher cálculo' }).click()
    await app.getByRole('menuitem', { name: /Bootstrapping/ }).click()
    await app.getByLabel(/Subamostras/).fill('30')
    await app.getByRole('button', { name: 'Iniciar' }).click()
    await expect(app.getByText('Bootstrapping concluído.').last()).toBeVisible({ timeout: 200_000 })
    return app.locator('.report-table').first().innerText()
  }
  const core = await run()
  await app.getByRole('menuitem', { name: 'R', exact: true }).click()
  await app.getByRole('menuitemradio', { name: /R com seminr/ }).click()
  expect(await run()).toBe(core)
  await app.getByRole('button', { name: /Configuração do cálculo/ }).click()
  await expect(app.getByRole('row', { name: /^Bootstrapping/ })).toContainText('R com seminr')
})

test('ordem superior: núcleo e seminr coincidem, com as dimensões', async ({ app }) => {
  await example(app, 'modelo simples')
  await app.locator('.tree-item', { hasText: 'Ordem superior' }).click()
  await expect(app.locator('.react-flow__node', { hasText: 'REPU' })).toBeVisible()
  await check(app)
})

test('PLS consistente: núcleo e seminr coincidem', async ({ app }) => {
  await example(app, 'modelo simples')
  await app.getByRole('button', { name: 'Escolher cálculo' }).click()
  await app.getByRole('menuitem', { name: /Opções do algoritmo/ }).click()
  await app.getByLabel('Tipo de estimação').selectOption('plsc')
  await app.getByRole('button', { name: 'Concluir' }).click()
  await check(app)
})
