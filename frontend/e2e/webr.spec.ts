import { example, expect, test } from './helpers.ts'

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
