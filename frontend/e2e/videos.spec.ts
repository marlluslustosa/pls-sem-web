import { readFileSync } from 'node:fs'
import type { Page, Route } from '@playwright/test'
import { expect, test } from './helpers.ts'

const HOST = 'https://videos-pls-sem.marllus.com/**'
const clip = readFileSync(new URL('./fixtures/video.webm', import.meta.url))

/** Responde por partes, como o servidor dos vídeos; sem isso o navegador não deixa avançar. */
function serve(r: Route) {
  const from = Number(/bytes=(\d+)/.exec(r.request().headers().range ?? '')?.[1] ?? 0)
  return r.fulfill({
    status: 206, contentType: 'video/webm', body: clip.subarray(from),
    headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${from}-${clip.length - 1}/${clip.length}` },
  })
}

async function play(page: Page) {
  await expect(page.locator('.cards')).toBeVisible()
  await page.keyboard.press('F1')
  await page.getByRole('button', { name: 'Visão geral da ferramenta' }).click()
}

// `app` acusa qualquer pedido a outro site: o player não pode buscar nada fora, nem ao fechar.
test('vídeo da ajuda toca no player da ferramenta e volta de onde parou', async ({ app }) => {
  const asked: string[] = []
  await app.route(HOST, (r) => {
    asked.push(new URL(r.request().url()).pathname)
    return serve(r)
  })
  const video = app.locator('.plyr video')
  const now = () => video.evaluate((v: HTMLVideoElement) => v.currentTime)

  await play(app)
  await expect.poll(now).toBeGreaterThan(0.5)
  expect(asked).toContain('/pt/start.mp4')
  await expect(app.locator('iframe')).toHaveCount(0)

  await app.keyboard.press('k')
  await expect(app.locator('.plyr--paused')).toBeVisible()
  await app.getByRole('button', { name: 'Configurações' }).click()
  await app.getByRole('menuitem', { name: /Velocidade/ }).click()
  await app.getByRole('menuitemradio', { name: '1.5×' }).click()
  expect(await video.evaluate((v: HTMLVideoElement) => v.playbackRate)).toBe(1.5)

  await video.evaluate((v: HTMLVideoElement) => { v.currentTime = 9 })
  await expect.poll(() => app.evaluate(() => localStorage.getItem('plsweb.video.pt.start'))).toBe('9')
  await app.getByRole('button', { name: 'Fechar' }).click()
  await expect(app.locator('video')).toHaveCount(0)

  await play(app)
  await expect.poll(now).toBeGreaterThan(9)
})

test('vídeo fora do ar avisa e deixa tentar de novo', async ({ page }) => {
  let down = true
  await page.route(HOST, (r) => (down ? r.abort() : serve(r)))
  await page.goto('./')
  await play(page)
  await expect(page.getByRole('alert')).toContainText('Não foi possível carregar o vídeo')
  down = false
  await page.getByRole('button', { name: 'Visão geral da ferramenta' }).click()
  await expect(page.locator('.plyr--playing')).toBeVisible()
})
