import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { writeWorker } from './scripts/sem-internet.mjs'
import { defineConfig } from 'vitest/config'

// Caminhos relativos: a mesma compilação serve na raiz de um site, em uma
// subpasta (GitHub Pages) e dentro do pacote R.
export default defineConfig({
  base: './',
  // Página única sem rotas: arquivo que falta responde 404, e não o index.html.
  appType: 'mpa',
  plugins: [react(), {
    name: 'sem-internet', apply: 'build',
    writeBundle: { order: 'post', sequential: true, handler: (o) => writeWorker(resolve(o.dir!)) },
  }],
  worker: { format: 'es' },
  build: { reportCompressedSize: false, target: 'es2022', chunkSizeWarningLimit: 2000 },
  // O bootstrap de 10.000 subamostras passa dos 5 s padrão em máquina ocupada.
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60_000 },
})
