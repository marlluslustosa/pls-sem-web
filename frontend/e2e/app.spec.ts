import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import readXlsx from 'read-excel-file/node'
import { brazilianCsv, center, drag, dragItems, example, expect, paths, seq, test, corp } from './helpers.ts'

test('exemplo do livro abre calculado e o relatório traz os valores publicados', async ({ app }) => {
  await app.getByRole('button', { name: /Abrir o exemplo do livro/ }).click()
  await expect(app.locator('.canvas')).toContainText('R² 0,295')
  await expect(app.locator('.canvas')).toContainText('R² 0,562')
  await app.locator('.calculate').getByRole('button', { name: 'Calcular', exact: true }).click()
  await expect(app.getByRole('heading', { name: 'Resumo' })).toBeVisible()
  await app.getByRole('button', { name: /Confiabilidade/ }).click()
  const comp = app.getByRole('row', { name: /^COMP/ })
  await expect(comp).toContainText('0,832')
  await expect(comp).toContainText('0,865')
  await expect(comp).toContainText('0,681')
  await expect(app.getByRole('row', { name: /^CUSA/ })).toContainText('não se aplica')
  await app.getByRole('button', { name: /Validade discriminante/ }).click()
  await expect(app.locator('.report-table').first().getByRole('row', { name: /^CUSA/ })).toContainText('0,465')
})

test('CSV brasileiro com modelo montado por arraste dá os mesmos números', async ({ app }) => {
  await app.getByRole('button', { name: /Usar meus dados/ }).click()
  await app.getByTestId('data-file').setInputFiles({ name: 'pesquisa.csv', mimeType: 'text/csv', buffer: brazilianCsv() })
  await expect(app.getByText(/Separador: ponto e vírgula. Codificação: Windows-1252. Vírgula decimal/)).toBeVisible()
  await expect(app.getByLabel('Códigos de valor ausente')).toHaveValue('-99')
  await expect(app.getByRole('columnheader', { name: 'região' })).toBeVisible()
  await app.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(app.getByRole('heading', { name: 'pesquisa' })).toBeVisible()
  await app.getByRole('button', { name: 'Ir para o modelo' }).click()

  for (const [name, items, x, y] of [
    ['COMP', seq('comp_', 3), 260, 160], ['LIKE', seq('like_', 3), 260, 460], ['CUSA', ['cusa'], 480, 300], ['CUSL', seq('cusl_', 3), 700, 300],
  ] as const) {
    await dragItems(app, [...items], x, y)
    await expect(app.getByRole('dialog').getByLabel('Nome')).toHaveValue(name)
    await app.getByRole('button', { name: 'Criar', exact: true }).click()
    await expect(app.getByRole('dialog')).toBeHidden()
  }
  await app.keyboard.press('c')
  await drag(app, await center(app, 'COMP'), await center(app, 'CUSA'))
  await drag(app, await center(app, 'LIKE'), await center(app, 'CUSA'))
  await drag(app, await center(app, 'CUSA'), await center(app, 'CUSL'))
  await app.getByRole('tab', { name: /Hipóteses/ }).click()
  await expect(paths(app)).toHaveCount(3)
  for (const h of ['comp -> cusl', 'H5: LIKE → CUSL']) {
    await app.getByLabel('Escreva uma hipótese').fill(h)
    await app.keyboard.press('Enter')
  }
  await expect(paths(app)).toHaveText(['0,162', '0,424', '0,504', '0,009', '0,342'])
  await expect(app.locator('.canvas')).toContainText('R² 0,562')

  await app.getByLabel('Escreva uma hipótese').fill('CUSL -> COMP')
  await app.keyboard.press('Enter')
  await expect(app.getByText(/criaria um ciclo/)).toBeVisible()
  await expect(paths(app)).toHaveCount(5)
})

test('montar a partir dos dados, desfazer, refazer e recarregar', async ({ app }) => {
  await app.getByRole('button', { name: /Usar meus dados/ }).click()
  await app.getByTestId('data-file').setInputFiles({ name: 'dados.csv', mimeType: 'text/csv', buffer: brazilianCsv() })
  await app.getByRole('button', { name: 'Importar', exact: true }).click()
  await app.getByRole('button', { name: 'Ir para o modelo' }).click()
  await app.getByRole('button', { name: 'Montar a partir dos dados' }).click()
  await app.getByRole('button', { name: /^Criar \d+ constructo/ }).click()
  const nodes = app.locator('.react-flow__node')
  const total = await nodes.count()
  expect(total).toBeGreaterThan(5)
  await app.keyboard.press('Control+z')
  await expect(nodes).toHaveCount(0)
  await app.keyboard.press('Control+y')
  await expect(nodes).toHaveCount(total)
  await app.getByRole('button', { name: 'Organizar' }).click()
  await app.waitForTimeout(900)
  await app.reload()
  await expect(nodes).toHaveCount(total)
  await expect(app.getByText('dados', { exact: true }).first()).toBeVisible()
})

test('editar sem pausa e recarregar na hora não perde o trabalho', async ({ app }) => {
  await example(app, 'modelo simples')
  await app.locator('.react-flow__node', { hasText: 'COMP' }).first().click()
  const name = app.getByLabel('Nome', { exact: true })
  // Menos de meio segundo entre mudanças, por mais de dois segundos.
  for (let i = 1; i <= 12; i++) {
    await name.fill(`EDIT${i}`)
    await name.press('Enter')
    await app.waitForTimeout(180)
  }
  await app.reload()
  await expect(app.locator('.canvas')).toContainText('EDIT12')
})

test('excluir, renomear, inverter e desfazer atualizam os números', async ({ app }) => {
  await example(app, 'modelo simples')
  const c = await center(app, 'LIKE')
  await app.mouse.click(c.x, c.y, { button: 'right' })
  await app.getByRole('menuitem', { name: /Tornar formativo/ }).click()
  await expect(app.locator('.canvas')).not.toContainText('R² 0,295')
  await app.keyboard.press('Control+z')
  await expect(app.locator('.canvas')).toContainText('R² 0,295')
  await app.mouse.dblclick(c.x, c.y)
  await app.getByLabel('Nome', { exact: true }).fill('Satisfação "A" * <b>')
  await app.keyboard.press('Enter')
  await expect(app.locator('.canvas')).toContainText('Satisfação "A" * <b>')
  await expect(app.locator('.canvas')).toContainText('R² 0,562')
  await app.mouse.click(c.x, c.y)
  await app.keyboard.press('Delete')
  await expect(app.locator('.react-flow__node')).toHaveCount(3)
  await app.keyboard.press('Control+z')
  await expect(app.locator('.react-flow__node')).toHaveCount(4)
  await expect(app.locator('.canvas')).toContainText('R² 0,562')
})

test('bootstrap: balão de tempo, valores do livro e aviso de desatualizado', async ({ app }) => {
  await example(app, 'modelo estendido')
  await app.getByRole('button', { name: 'Escolher cálculo' }).click()
  await app.getByRole('menuitem', { name: /Bootstrapping/ }).click()
  await expect(app.getByText(/Neste computador: cerca de/)).toBeVisible({ timeout: 20_000 })
  const promised = await app.locator('.balloon b').innerText()
  const t0 = Date.now()
  await app.getByRole('button', { name: 'Iniciar' }).click()
  await expect(app.getByRole('heading', { name: 'Significância dos caminhos' })).toBeVisible({ timeout: 50_000 })
  console.log(`10.000 subamostras: ${((Date.now() - t0) / 1000).toFixed(1)} s; balão: ${promised}`)
  await app.getByRole('button', { name: /Significância de pesos e cargas/ }).click()
  const cells = app.getByRole('row', { name: /^qual_6 \(QUAL\)/ }).first().getByRole('cell')
  const t = Number((await cells.nth(3).innerText()).replace(',', '.'))
  expect(Math.abs(t / 6.146 - 1)).toBeLessThan(0.05)
  await expect(cells.nth(0)).toHaveText('0,398')

  await app.getByRole('navigation', { name: 'Telas do projeto' }).getByRole('button', { name: 'Modelo' }).click()
  await app.getByRole('tab', { name: /Hipóteses/ }).click()
  await expect(app.getByText('não suportada').first()).toBeVisible()
  await app.getByRole('button', { name: 'Excluir H1', exact: true }).click()
  await expect(app.getByText('não suportada')).toHaveCount(0)
  await app.getByRole('button', { name: 'Relatório' }).click()
  await expect(app.getByRole('button', { name: 'Recalcular Bootstrapping' })).toBeVisible()
  await app.keyboard.press('Control+z')
  await expect(app.getByRole('row', { name: /^qual_6 \(QUAL\)/ }).first()).toBeVisible()
})

test('cancelar o bootstrap devolve a tela', async ({ app }) => {
  await example(app, 'modelo estendido')
  await app.getByRole('button', { name: 'Escolher cálculo' }).click()
  await app.getByRole('menuitem', { name: /Bootstrapping/ }).click()
  await app.getByLabel(/Subamostras/).fill('50000')
  await app.getByRole('button', { name: 'Iniciar' }).click()
  await app.locator('.job').getByRole('button', { name: 'Cancelar' }).click()
  await expect(app.getByText('Cálculo cancelado.')).toBeVisible()
  await expect(app.locator('.calculate').getByRole('button', { name: 'Calcular', exact: true })).toBeEnabled()
})

test('moderação desenhada do moderador até a seta', async ({ app }) => {
  await example(app, 'Influenciadores')
  const edge = app.locator('.react-flow__edge-moderation')
  await expect(edge).toContainText('0,047')
  await edge.locator('polygon').click({ force: true })
  await app.keyboard.press('Delete')
  await expect(edge).toHaveCount(0)
  await app.keyboard.press('c')
  const [a, b] = [await center(app, 'PQ'), await center(app, 'PI')]
  await drag(app, await center(app, 'PIC'), { x: a.x + (b.x - a.x) * 0.5, y: a.y + (b.y - a.y) * 0.5 })
  await expect(edge).toHaveCount(1)
  await expect(edge).toContainText('0,047')
  await app.getByRole('button', { name: 'Relatório' }).click()
  await app.getByRole('button', { name: 'Moderação' }).click()
  await expect(app.getByRole('row', { name: /PQ × PIC → PI/ })).toContainText('0,047')
  await expect(app.locator('.chart svg[role=img]')).toBeVisible()
})

test('PLSpredict', async ({ app }) => {
  await example(app, 'modelo simples')
  await app.getByRole('button', { name: 'Escolher cálculo' }).click()
  await app.getByRole('menuitem', { name: /PLSpredict/ }).click()
  await app.getByRole('button', { name: 'Iniciar' }).click()
  await expect(app.getByRole('heading', { name: 'PLSpredict' })).toBeVisible({ timeout: 40_000 })
  await expect(app.getByRole('row', { name: /^cusl_2/ })).toContainText('0,4')
})

test('exportações', async ({ app }) => {
  await example(app, 'modelo simples')
  const save = async (item: RegExp) => {
    await app.getByRole('button', { name: 'Exportar', exact: true }).click()
    const [d] = await Promise.all([app.waitForEvent('download'), app.getByRole('menuitem', { name: item }).click()])
    return { name: d.suggestedFilename(), path: await d.path() }
  }
  const xlsx = await save(/Excel/)
  expect(xlsx.name).toBe('Reputação corporativa - Simples.xlsx')
  const sheets = await readXlsx(xlsx.path)
  const rel = sheets.find((s) => s.sheet.startsWith('Confiabilidade'))!.data
  const comp = rel.find((r) => r[0] === 'COMP')!
  expect(comp[2]).toBeCloseTo(0.832, 3)
  const html = await readFile((await save(/HTML/)).path, 'utf8')
  expect(html).toContain('0,562')
  expect(html).toContain('<svg')
  expect(await readFile((await save(/SVG/)).path, 'utf8')).toContain('R² 0,295')
  const png = await readFile((await save(/PNG/)).path)
  expect(png.subarray(1, 4).toString()).toBe('PNG')
  expect(png.length).toBeGreaterThan(30_000)
  const csv = await readFile((await save(/Escores/)).path, 'utf8')
  expect(csv.split('\r\n')).toHaveLength(345)
})

test('projeto completo: exporta tudo em um arquivo e importa sem apagar o que já existe', async ({ app, browser, baseURL }) => {
  await example(app, 'modelo simples')
  const importar = async (page: Page, buffer: Buffer) => {
    await page.getByRole('button', { name: 'Importar', exact: true }).click()
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('menuitem', { name: /Projeto completo/ }).click()])
    await chooser.setFiles({ name: 'x.plsweb', mimeType: 'application/json', buffer })
  }
  await app.getByRole('navigation', { name: 'Telas do projeto' }).getByRole('button', { name: 'Relatório' }).click()
  await app.getByRole('button', { name: 'Cargas externas' }).click()
  await app.getByRole('button', { name: 'Exportar', exact: true }).click()
  const [d] = await Promise.all([app.waitForEvent('download'), app.getByRole('menuitem', { name: /Projeto completo/ }).click()])
  expect(d.suggestedFilename()).toBe('Reputação corporativa.plsweb')
  const file = await readFile(await d.path())
  const json = JSON.parse(file.toString()) as { derived: { script: string; svg: string }[]; dataset: { columns: unknown[] }; models: unknown[] }
  expect(json.derived[0].script).toContain('estimate_pls(')
  expect(json.derived[0].svg).toContain('R² 0,295')
  expect(json.dataset.columns.length).toBeGreaterThan(20)

  // Outro computador: continua na mesma tela.
  const other = await (await browser.newContext({ locale: 'pt-BR' })).newPage()
  await other.goto(baseURL!)
  await importar(other, file)
  await expect(other.getByRole('heading', { name: 'Cargas externas' })).toBeVisible()
  await other.context().close()

  // Neste, o projeto mudou depois de exportado: o arquivo vira cópia.
  await app.getByRole('navigation', { name: 'Telas do projeto' }).getByRole('button', { name: 'Modelo' }).click()
  await app.locator('.react-flow__node', { hasText: 'COMP' }).first().click()
  await app.keyboard.press('Delete')
  await expect(app.locator('.react-flow__node')).toHaveCount(3)
  await importar(app, file)
  await expect(app.getByText(/importado como cópia/)).toBeVisible()
  await expect(app.getByRole('row', { name: /^comp_1/ })).toBeVisible()
  await app.getByRole('menuitem', { name: 'Arquivo' }).click()
  await app.getByRole('menuitem', { name: /Meus projetos/ }).click()
  await expect(app.getByRole('dialog').locator('.project')).toHaveCount(2)
  await app.getByRole('dialog').locator('.project').filter({ hasNotText: 'importado' }).click()
  await expect(app.locator('.react-flow__node')).toHaveCount(3)
})

test('copiar tabela', async ({ app }) => {
  await example(app, 'modelo simples')
  await app.getByRole('button', { name: 'Relatório' }).click()
  await app.getByRole('button', { name: 'Copiar tabela' }).first().click()
  await expect(app.getByText(/Tabela copiada/)).toBeVisible()
  expect(await app.evaluate(() => navigator.clipboard.readText())).toContain('CUSA\t0,295')
})

test('tutorial guiado do começo ao fim', async ({ app }) => {
  await app.getByRole('button', { name: 'Tutorial', exact: true }).click()
  const card = app.getByRole('complementary', { name: 'Tutorial guiado' })
  await card.getByRole('button', { name: 'Continuar' }).click()
  await expect(card).toContainText('Crie COMP')
  await app.getByRole('searchbox').fill('comp')
  await dragItems(app, seq('comp_', 3), 200, 160)
  await app.getByRole('button', { name: 'Criar', exact: true }).click()
  await expect(card).toContainText('Crie os outros de uma vez')
  await app.locator('.canvas').click({ button: 'right', position: { x: 500, y: 100 } })
  await app.getByRole('menuitem', { name: /Montar a partir dos dados/ }).click()
  for (const box of await app.getByRole('dialog').getByRole('checkbox').all()) {
    const keep = /Usar (LIKE|CUSA|CUSL)$/.test((await box.getAttribute('aria-label'))!)
    await box.setChecked(keep)
  }
  await app.getByRole('button', { name: /^Criar 3 constructo/ }).click()
  await expect(card).toContainText('Ligue COMP a CUSA')
  await app.getByRole('tab', { name: /Hipóteses/ }).click()
  for (const h of ['COMP -> CUSA', 'LIKE -> CUSA', 'COMP -> CUSL', 'LIKE -> CUSL', 'CUSA -> CUSL']) {
    await app.getByLabel('Escreva uma hipótese').fill(h)
    await app.keyboard.press('Enter')
  }
  await expect(card).toContainText('Calcule')
  await expect(app.locator('.canvas')).toContainText('R² 0,562')
  await app.locator('.calculate').getByRole('button', { name: 'Calcular', exact: true }).click()
  await expect(card).toContainText('Leia os critérios')
  await card.getByRole('button', { name: 'Continuar' }).click()
  await app.getByRole('button', { name: /Significância dos caminhos/ }).click()
  await app.getByRole('button', { name: 'Rodar Bootstrapping' }).click()
  await app.getByLabel(/Subamostras/).fill('1000')
  await app.getByRole('button', { name: 'Iniciar' }).click()
  await expect(card).toContainText('Pronto', { timeout: 30_000 })
  await card.getByRole('button', { name: 'Concluir' }).click()
  await expect(card).toBeHidden()
})

test('arquivo XLSX entra como dados', async ({ app }) => {
  const { default: write } = await import('write-excel-file/node')
  const rows = [
    corp.columns.map((c) => ({ value: c.name, type: String })),
    ...corp.columns[0].values.map((_, r) => corp.columns.map((c) => (c.values[r] === null ? null : { value: c.values[r]!, type: Number }))),
  ]
  const buffer = await write([{ sheet: 'Coleta', data: rows }]).toBuffer()
  await app.getByRole('button', { name: /Usar meus dados/ }).click()
  await app.getByTestId('data-file').setInputFiles({ name: 'coleta.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer })
  await expect(app.getByRole('dialog')).toContainText('344')
  await app.getByRole('dialog').getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(app.getByText('cusl_1').first()).toBeVisible()
})

test('R local: arquivo para Windows e linha única para os outros', async ({ app, baseURL }) => {
  await example(app, 'modelo simples')
  await app.getByRole('menuitem', { name: 'R', exact: true }).click()
  await app.getByRole('menuitemradio', { name: /R local/ }).click()
  await app.getByRole('tab', { name: 'Windows' }).click()
  const [file] = await Promise.all([app.waitForEvent('download'), app.getByRole('button', { name: /Baixar abrir-plsweb.cmd/ }).click()])
  expect(file.suggestedFilename()).toBe('abrir-plsweb.cmd')
  expect(readFileSync(await file.path(), 'utf8')).toContain(`set "SCRIPT=${baseURL}abrir.R"`)
  await app.getByRole('tab', { name: /RStudio/ }).click()
  await expect(app.locator('.modal .code')).toHaveText(`source("${baseURL}abrir.R")`)
  // O que o R vai buscar existe neste endereço.
  for (const f of ['abrir.R', 'plsweb-versao.txt', 'plsweb.tar.gz']) expect((await app.request.get(f)).status(), f).toBe(200)
})

test('trocar o idioma troca também o nome da ferramenta', async ({ app }) => {
  await expect(app).toHaveTitle('PLS-SEM Web')
  await app.getByRole('button', { name: 'Mudar para inglês' }).click()
  await expect(app.locator('.brand')).toHaveText('Web PLS-SEM')
  await expect(app).toHaveTitle('Web PLS-SEM')
  await app.getByRole('button', { name: 'Switch to Portuguese' }).click()
  await expect(app.locator('.brand')).toHaveText('PLS-SEM Web')
})

test.describe('em inglês', () => {
  test.use({ locale: 'en-US' })
  test('nenhuma tela mostra português', async ({ app }) => {
    await expect(app).toHaveTitle('Web PLS-SEM')
    await expect(app.locator('.brand')).toHaveText('Web PLS-SEM')
    const portuguese = /PLS-SEM Web|[ãõçáéíóúâêôà]|\b(de|da|das|dos|não|para|com|uma|ou|dados|modelo|ajuda|abrir|cada|pelo|pela|mais|seta|carga|peso)\b/i
    const check = async () => {
      const text = await app.evaluate(() => [document.body.innerText, ...[...document.querySelectorAll('[title],[aria-label],[placeholder]')].map((e) => ['title', 'aria-label', 'placeholder'].map((a) => e.getAttribute(a) ?? '').join(' '))].join('\n'))
      expect(text.split('\n').filter((l) => portuguese.test(l.replace('marllus.com', '')) && !l.includes('plsweb::abrir()'))).toEqual([])
    }
    await check()
    await app.locator('.cards button', { hasText: 'influencers' }).click()
    await expect(app.locator('.canvas')).toContainText('R²')
    for (const menu of ['File', 'Edit', 'Calculate', 'R', 'Help']) {
      const bar = app.getByRole('menubar').getByRole('menuitem', { name: menu, exact: true })
      await bar.click()
      await check()
      const entries = await app.getByRole('menu').getByRole('menuitem', { name: /…$/ }).allInnerTexts()
      await app.keyboard.press('Escape')
      for (const entry of entries) {
        await bar.click()
        await app.getByRole('menu').getByRole('menuitem', { name: entry.split('\n')[0] }).click()
        await check()
        await app.keyboard.press('Escape')
      }
    }
    for (const drop of ['Import', 'Export']) {
      const button = app.getByRole('button', { name: drop, exact: true })
      await button.click()
      await check()
      const entries = await app.getByRole('menu').getByRole('menuitem').filter({ hasText: '…' }).allInnerTexts()
      await app.keyboard.press('Escape')
      for (const entry of entries) {
        await button.click()
        await app.getByRole('menu').getByRole('menuitem', { name: entry.split('\n')[0] }).click()
        await expect(app.getByRole('dialog')).toBeVisible()
        await check()
        await app.keyboard.press('Escape')
      }
    }
    await app.getByRole('navigation', { name: 'Project screens' }).getByRole('button', { name: 'Data' }).click()
    await check()
    await app.getByRole('tab', { name: 'Cases' }).click()
    await check()
    await app.getByRole('navigation', { name: 'Project screens' }).getByRole('button', { name: 'Report' }).click()
    for (const b of await app.locator('nav.sections button').all()) {
      await b.click()
      await check()
    }
  })
})

test('constructo de ordem superior: cria pelas propriedades, herda os caminhos e aparece no relatório', async ({ app }) => {
  await example(app, 'modelo simples')
  await app.getByRole('button', { name: 'Constructo', exact: true }).click()
  await app.locator('.canvas').click({ position: { x: 420, y: 90 } })
  await app.getByRole('textbox', { name: 'Nome' }).fill('REPU')
  await app.getByRole('button', { name: 'Criar', exact: true }).click()
  await app.locator('.panel.right').getByText('Mais opções').click()
  await app.getByRole('radio', { name: 'Outros constructos' }).check()
  await app.getByLabel('Adicionar dimensão').selectOption({ label: 'COMP' })
  await app.getByLabel('Adicionar dimensão').selectOption({ label: 'LIKE' })
  // Os quatro caminhos das dimensões viram dois; com CUSA → CUSL, três hipóteses.
  await app.getByRole('tab', { name: /Hipóteses/ }).click()
  await expect(paths(app)).toHaveText(['0,518', '0,537', '0,319'])
  await expect(app.locator('.canvas')).toContainText('0,930')
  await app.getByRole('navigation', { name: 'Telas do projeto' }).getByRole('button', { name: 'Relatório' }).click()
  await app.getByRole('button', { name: 'Dimensões', exact: true }).click()
  await expect(app.getByRole('row', { name: /^like_1/ })).toContainText('0,879')
  // O PLS consistente não vale aqui, e a tela explica.
  await app.getByRole('menuitem', { name: 'Calcular' }).click()
  await app.getByRole('menuitem', { name: /Opções do algoritmo/ }).click()
  await app.getByLabel('Tipo de estimação').selectOption('plsc')
  await app.getByRole('dialog').getByRole('button').last().click()
  await app.getByRole('navigation', { name: 'Telas do projeto' }).getByRole('button', { name: 'Modelo' }).click()
  await app.getByRole('tab', { name: 'Propriedades' }).click()
  await app.keyboard.press('Escape')
  await expect(app.locator('.panel.right')).toContainText('O PLS consistente não calcula constructos de ordem superior')
})

test('comparar grupos: a janela já vem preenchida e o relatório responde às duas perguntas', async ({ app }) => {
  await example(app, 'modelo simples')
  await app.getByRole('button', { name: 'Escolher cálculo' }).click()
  await app.getByRole('menuitem', { name: /Mais análises/ }).click()
  await app.getByRole('button', { name: /O modelo muda de um grupo para outro/ }).click()
  await app.getByLabel('Coluna que separa os grupos').selectOption('servicetype')
  await expect(app.getByLabel('Primeiro grupo')).toHaveValue('1')
  await app.getByLabel('Segundo grupo').selectOption('1')
  await expect(app.getByLabel('Primeiro grupo')).toHaveValue('2')
  await app.getByLabel('Primeiro grupo').selectOption('1')
  await app.locator('summary', { hasText: 'Mais opções' }).last().click()
  await app.getByLabel(/Sorteios/).fill('200')
  await app.getByRole('button', { name: 'Iniciar' }).click()
  await expect(app.getByRole('heading', { name: 'Comparação de grupos' })).toBeVisible({ timeout: 60_000 })
  await expect(app.getByRole('row', { name: /^COMP medido|^COMP .*medido do mesmo jeito/ })).toBeVisible()
  await expect(app.getByRole('row', { name: /COMP → CUSL/ }).first()).toBeVisible()
  // Recarregar mantém o resultado; mudar o modelo pede novo cálculo.
  await app.reload()
  await expect(app.getByRole('heading', { name: 'Comparação de grupos' })).toBeVisible()
})

test('NCA: parte do mapa de importância e volta a ele com a resposta', async ({ app }) => {
  await example(app, 'modelo simples')
  await app.getByRole('navigation', { name: 'Telas do projeto' }).getByRole('button', { name: 'Relatório' }).click()
  await app.getByRole('button', { name: 'Importância e desempenho' }).click()
  await expect(app.getByRole('row', { name: /LIKE.*prioridade/ })).toBeVisible()
  await app.getByRole('button', { name: 'Condições necessárias (NCA)' }).click()
  await app.getByRole('button', { name: 'Iniciar' }).click()
  await expect(app.getByRole('row', { name: /CUSA → CUSL 0,267 .*necessária, efeito médio/ })).toBeVisible({ timeout: 60_000 })
  await app.getByRole('button', { name: 'Importância e desempenho' }).click()
  await expect(app.getByRole('row', { name: /CUSA.*não: é necessário/ })).toBeVisible()
})

test('mais análises: comparar modelos, tamanho da amostra e relações em curva', async ({ app }) => {
  await example(app, 'modelo simples')
  const more = async (question: string) => {
    await app.getByRole('button', { name: 'Escolher cálculo' }).click()
    await app.getByRole('menuitem', { name: /Mais análises/ }).click()
    await app.getByRole('button', { name: question }).click()
  }
  await more('Quantos respondentes eu preciso?')
  await expect(app.getByRole('dialog').getByRole('status')).toHaveText('155 respondentes')
  await app.keyboard.press('Escape')
  await more('Qual dos meus modelos é o melhor?')
  await expect(app.getByRole('dialog')).toContainText('será comparado com: Estendido')
  await app.getByRole('button', { name: 'Iniciar' }).click()
  await expect(app.getByRole('row', { name: /Simples −261,7/ })).toBeVisible({ timeout: 60_000 })
  await app.getByRole('navigation', { name: 'Telas do projeto' }).getByRole('button', { name: 'Modelo' }).click()
  await more('Os caminhos são mesmo em linha reta?')
  await app.getByRole('button', { name: 'Iniciar' }).click()
  await expect(app.getByRole('row', { name: /LIKE → CUSL .*o efeito perde força/ })).toBeVisible({ timeout: 60_000 })
})

test('comparar modelos sem outro modelo: mostra que setas testar, exporta e reabre', async ({ app }) => {
  await example(app, 'modelo simples')
  for (const name of ['Estendido', 'Ordem superior']) {
    await app.getByRole('button', { name, exact: true }).click()
    await app.getByRole('button', { name: 'Excluir modelo' }).click()
  }
  await app.getByRole('button', { name: 'Simples', exact: true }).click()
  await app.getByRole('button', { name: 'Escolher cálculo' }).click()
  await app.getByRole('menuitem', { name: /Mais análises/ }).click()
  await app.getByRole('button', { name: 'Qual dos meus modelos é o melhor?' }).click()
  await expect(app.getByRole('dialog')).toContainText('ainda não tem outro modelo')
  await app.getByRole('button', { name: 'Iniciar' }).click()
  await expect(app.getByRole('row', { name: /Retirar COMP → CUSL 5,8/ })).toBeVisible({ timeout: 60_000 })
  await expect(app.getByRole('row', { name: 'CUSA → CUSL CUSL → CUSA' })).toBeVisible()
  await expect(app.getByRole('row', { name: /COMP → CUSA CUSA → COMP/ })).toHaveCount(0)
  for (const item of ['Excel', 'Word']) {
    const [d] = await Promise.all([app.waitForEvent('download'), app.getByRole('button', { name: item, exact: true }).click()])
    expect((await readFile(await d.path())).length).toBeGreaterThan(5000)
  }
  await app.getByRole('button', { name: 'Texto dos resultados' }).click()
  await expect(app.getByRole('heading', { name: 'Texto dos resultados' })).toBeVisible()
  await app.waitForTimeout(1500)
  await app.reload()
  await app.getByRole('navigation', { name: 'Telas do projeto' }).getByRole('button', { name: 'Relatório' }).click()
  await app.getByRole('button', { name: 'Comparar modelos' }).click()
  await expect(app.getByRole('row', { name: /Retirar COMP → CUSL 5,8/ })).toBeVisible()
})

test('mais análises da 1.3: receitas, tipo de estimação e segmentos guardados como coluna', async ({ app }) => {
  await example(app, 'modelo simples')
  const calculate = async (item: string | RegExp) => {
    await app.getByRole('menubar').getByRole('menuitem', { name: 'Calcular', exact: true }).click()
    await app.getByRole('menuitem', { name: item }).click()
  }
  await calculate(/Mais análises/)
  // O modelo simples não tem constructo formativo: a redundância não é oferecida.
  await expect(app.getByRole('button', { name: /Os itens formativos/ })).toHaveCount(0)
  await app.getByRole('button', { name: /Que combinações levam ao resultado/ }).click()
  await app.getByRole('button', { name: 'Iniciar' }).click()
  await expect(app.getByRole('heading', { name: 'Combinações que bastam (fsQCA)' })).toBeVisible({ timeout: 60_000 })
  await expect(app.getByText('2 receitas bastam para CUSL alto: LIKE alto; ou CUSA alto.')).toBeVisible()

  await calculate(/Mais análises/)
  await app.getByRole('button', { name: /Que divisão dos casos/ }).click()
  await app.getByRole('button', { name: 'Iniciar' }).click()
  await app.getByRole('button', { name: /Guardar como coluna/ }).click({ timeout: 60_000 })
  await calculate(/Mais análises/)
  await app.getByRole('button', { name: /O modelo muda de um grupo para outro/ }).click()
  await expect(app.getByLabel('Coluna que separa os grupos').locator('option', { hasText: /POS/i })).toHaveCount(1)
  await app.keyboard.press('Escape')

  await calculate(/Opções do algoritmo/)
  await app.getByLabel('Tipo de estimação').selectOption('gsca')
  await expect(app.getByLabel('Esquema de ponderação')).toHaveCount(0)
  await app.getByRole('button', { name: 'Concluir' }).click()
  await calculate(/Algoritmo PLS/)
  await app.getByRole('button', { name: /^Ajuste do modelo/ }).click()
  await app.locator('summary', { hasText: 'Outras medidas de ajuste' }).click()
  await expect(app.getByRole('row', { name: /^FIT / })).toBeVisible()
})
