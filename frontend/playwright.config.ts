import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

// Usa o Chromium do sistema quando houver; senão, o que o Playwright instala.
const system = ['/usr/bin/chromium', '/usr/bin/google-chrome'].find((p) => existsSync(p))
const port = 5181
// PLSWEB_URL aponta os testes para um servidor já aberto, sem compilar antes.
const external = process.env.PLSWEB_URL

const viewport = { width: 1440, height: 860 }
const chrome = {
  ...devices['Desktop Chrome'], viewport,
  permissions: ['clipboard-read', 'clipboard-write'],
  launchOptions: system ? { executablePath: system } : {},
}

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: true,
  workers: 2,
  reporter: 'list',
  use: {
    baseURL: external ?? `http://127.0.0.1:${port}/`,
    locale: 'pt-BR',
  },
  projects: [
    { name: 'app', testIgnore: /(webr|local)\.spec/, use: chrome },
    { name: 'local', testMatch: /local\.spec/, use: chrome },
    // R dentro do navegador: um minuto só para abrir.
    { name: 'webr', testMatch: /webr\.spec/, timeout: 300_000, use: chrome },
    // Exigem `npx playwright install firefox webkit`.
    { name: 'firefox', testIgnore: /(webr|local)\.spec/, use: { ...devices['Desktop Firefox'], viewport } },
    { name: 'webr-firefox', testMatch: /webr\.spec/, timeout: 300_000, use: { ...devices['Desktop Firefox'], viewport } },
    { name: 'webkit', testIgnore: /(webr|local)\.spec/, use: { ...devices['Desktop Safari'], viewport } },
  ],
  webServer: external ? undefined : { command: `npx vite preview --host 127.0.0.1 --port ${port} --strictPort`, port, reuseExistingServer: false },
})
