/**
 * Roda depois do `vite build`: põe a interface compilada dentro do pacote R
 * `plsweb` e o deixa para baixar em `dist/plsweb.tar.gz`. O R do navegador fica
 * de fora, porque quem usa o R local não precisa dele (33 MB a menos).
 */
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)))
const dist = join(root, 'frontend', 'dist')
if (!existsSync(join(dist, 'index.html'))) throw new Error('compile a interface antes')
const skip = new Set(['webr', 'webr-repo', 'r', 'plsweb.tar.gz'])

const stage = mkdtempSync(join(tmpdir(), 'plsweb-'))
try {
  const pkg = join(stage, 'plsweb')
  cpSync(join(root, 'r', 'plsweb'), pkg, { recursive: true, filter: (p) => !p.startsWith(join(root, 'r', 'plsweb', 'inst', 'app')) })
  cpSync(dist, join(pkg, 'inst', 'app'), { recursive: true, filter: (p) => p === dist || !skip.has(basename(p)) || resolve(p, '..') !== dist })
  const out = join(dist, 'plsweb.tar.gz')
  rmSync(out, { force: true })
  execFileSync('tar', ['-czf', out, '-C', stage, 'plsweb'])
  console.log(`plsweb.tar.gz: ${(statSync(out).size / 1e6).toFixed(1)} MB`)
} finally {
  rmSync(stage, { recursive: true, force: true })
}
