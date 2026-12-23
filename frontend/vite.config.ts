import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Caminhos relativos: a mesma compilação serve na raiz de um site, em uma
// subpasta (GitHub Pages) e dentro do pacote R.
export default defineConfig({
  base: './',
  plugins: [react()],
  worker: { format: 'es' },
  build: { reportCompressedSize: false, target: 'es2022', chunkSizeWarningLimit: 2000 },
  test: { include: ['tests/**/*.test.ts'] },
})
