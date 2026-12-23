import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { expect, test as base } from '@playwright/test'

/**
 * R local de verdade: precisa do pacote plsweb instalado (dist/plsweb.tar.gz).
 * Sem ele, o teste é pulado e aparece como pulado no relatório.
 */
const installed = spawnSync('Rscript', ['-e', 'stopifnot(requireNamespace("plsweb", quietly = TRUE), nzchar(system.file("app", package = "plsweb")))']).status === 0

const test = base.extend<object, { address: string }>({
  address: [
    // O Playwright exige a desestruturação no primeiro argumento.
    // eslint-disable-next-line no-empty-pattern
    async ({}, run) => {
      let r: ChildProcess | null = null
      const address = await new Promise<string>((ok, fail) => {
        r = spawn('Rscript', ['-e', 'plsweb::abrir(navegador = FALSE, nucleos = 2)'])
        r.stderr!.on('data', (d) => {
          const m = /http:\/\/127\.0\.0\.1:\d+\/\?chave=\w+/.exec(String(d))
          if (m) ok(m[0])
        })
        r.on('exit', () => fail(new Error('o R encerrou')))
      })
      await run(address)
      r!.kill()
    },
    { scope: 'worker' },
  ],
})

test.skip(!installed, 'pacote plsweb não instalado neste R')

test('R local: conecta, calcula, faz bootstrap e roda o console', async ({ page, address }) => {
  await page.goto(address)
  expect(new URL(page.url()).search).toBe('')
  await page.locator('.cards button', { hasText: 'Influenciadores' }).click()
  await expect(page.locator('.canvas')).toContainText('R²')
  await page.getByRole('menuitem', { name: 'R', exact: true }).click()
  await page.getByRole('menuitemradio', { name: /R local/ }).click()
  await expect(page.getByText(/Conectado: R \d.*seminr 2\.\d.*2 núcleo/)).toBeVisible()
  await page.getByRole('button', { name: 'Usar o R local' }).click()
  // Recarregar mantém o projeto, a conexão e o motor escolhido.
  await page.waitForTimeout(1000)
  await page.reload()
  await expect(page.locator('.canvas')).toContainText('R²')
  await expect(page.locator('button.engine')).toContainText('R local')

  await page.getByRole('menuitem', { name: 'R', exact: true }).click()
  await page.getByRole('menuitem', { name: /Conferir com o seminr/ }).click()
  await page.getByRole('button', { name: 'Conferir', exact: true }).click()
  await expect(page.getByText(/Todos os números coincidem com o seminr/)).toBeVisible({ timeout: 30_000 })
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Escolher cálculo' }).click()
  await page.getByRole('menuitem', { name: /Bootstrapping/ }).click()
  await page.getByLabel(/Subamostras/).fill('60')
  await page.getByRole('button', { name: 'Iniciar' }).click()
  await expect(page.getByText('Bootstrapping concluído.')).toBeVisible({ timeout: 60_000 })
  await page.getByRole('button', { name: /Configuração do cálculo/ }).click()
  await expect(page.getByRole('row', { name: /^Bootstrapping/ })).toContainText('R local')

  await page.getByRole('menuitem', { name: 'R', exact: true }).click()
  await page.getByRole('menuitem', { name: /Console R/ }).click()
  await page.getByLabel('Código R').fill('nrow(dados)')
  await page.getByRole('button', { name: 'Executar' }).click()
  await expect(page.locator('.code.output')).toContainText('[1] 222')
})

test('a API recusa quem não tem a chave ou vem de outro endereço', async ({ request, address }) => {
  const url = new URL('/api/estado', address).href
  expect((await request.post(url, { data: {} })).status()).toBe(403)
  const chave = new URL(address).searchParams.get('chave')!
  expect((await request.post(url, { data: {}, headers: { 'X-Plsweb-Chave': chave, Host: 'exemplo.com' } })).status()).toBe(403)
  expect((await request.post(url, { data: {}, headers: { 'X-Plsweb-Chave': chave } })).status()).toBe(200)
})
