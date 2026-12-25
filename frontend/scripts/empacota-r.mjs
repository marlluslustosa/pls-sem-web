/**
 * Roda depois do `vite build`: põe a interface compilada dentro do pacote R
 * `plsweb` e o deixa para baixar em `dist/plsweb.tar.gz`. O R do navegador fica
 * de fora, porque quem usa o R local não precisa dele (33 MB a menos).
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)))
// PLSWEB_DIST: outra pasta compilada, para testar sem trocar a que está no ar.
const dist = process.env.PLSWEB_DIST ? resolve(process.env.PLSWEB_DIST) : join(root, 'frontend', 'dist')
if (!existsSync(join(dist, 'index.html'))) throw new Error('compile a interface antes')
const skip = new Set(['webr', 'webr-repo', 'r', 'abrir.R', 'plsweb.tar.gz', 'plsweb-versao.txt'])

const stage = mkdtempSync(join(tmpdir(), 'plsweb-'))
try {
  const pkg = join(stage, 'plsweb')
  cpSync(join(root, 'r', 'plsweb'), pkg, { recursive: true, filter: (p) => !p.startsWith(join(root, 'r', 'plsweb', 'inst', 'app')) })
  cpSync(dist, join(pkg, 'inst', 'app'), { recursive: true, filter: (p) => p === dist || !skip.has(basename(p)) || resolve(p, '..') !== dist })
  // Marca do conteúdo: `abrir.R` compara a do site com a instalada para saber se
  // precisa baixar de novo.
  const hash = createHash('sha256')
  for (const f of readdirSync(pkg, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name)).sort())
    hash.update(relative(pkg, f)).update(readFileSync(f))
  const mark = `${hash.digest('hex').slice(0, 16)}\n`
  writeFileSync(join(pkg, 'inst', 'versao'), mark)
  writeFileSync(join(dist, 'plsweb-versao.txt'), mark)
  const out = join(dist, 'plsweb.tar.gz')
  rmSync(out, { force: true })
  execFileSync('tar', ['-czf', out, '-C', stage, 'plsweb'])
  console.log(`plsweb.tar.gz: ${(statSync(out).size / 1e6).toFixed(1)} MB`)
} finally {
  rmSync(stage, { recursive: true, force: true })
}
