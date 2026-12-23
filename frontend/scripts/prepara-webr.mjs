// Copia para public/ o que o R no navegador precisa: runtime do webR, os pacotes
// seminr e jsonlite e o motor.R. Assim tudo é servido junto com a aplicação, em
// versões fixas, e funciona sem acesso a outros sites.
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pub = join(root, 'public')
const version = JSON.parse(readFileSync(join(root, 'node_modules/webr/package.json'), 'utf8')).version
const mark = join(pub, 'webr/.versao')

const packages = [
  { name: 'seminr', version: '2.5.0', sha: '2cb8d06d6d787146042c9d31d28006d916815cd3ba756dab3c603b96143163ea' },
  { name: 'jsonlite', version: '2.0.0', sha: '35df0622339690661adc69521caab76a7b54e3a2f39b4b0d53832d2be3ccd5ea' },
]

if (!existsSync(mark) || readFileSync(mark, 'utf8') !== version) {
  const skip = /(\/(repl|tests)(\/|$))|\.(map|cjs|mjs)$|\.d\.ts$|\/dist\/webR(\/|$)|help\.data\.gz|\/usr\/share\/(gdal|proj)\.|doc\.data\.gz/
  rmSync(join(pub, 'webr'), { recursive: true, force: true })
  cpSync(join(root, 'node_modules/webr/dist'), join(pub, 'webr'), {
    recursive: true,
    filter: (src) => !skip.test(src),
  })
  writeFileSync(mark, version)
}

const repo = join(pub, 'webr-repo/bin/emscripten/contrib/4.6')
mkdirSync(repo, { recursive: true })
for (const p of packages) {
  const file = `${p.name}_${p.version}.tgz`
  const bytes = readFileSync(join(root, 'vendor/r-wasm', file))
  const sha = createHash('sha256').update(bytes).digest('hex')
  if (sha !== p.sha) throw new Error(`${file}: conteúdo diferente do esperado (${sha})`)
  writeFileSync(join(repo, file), bytes)
}
// O R procura PACKAGES.rds, .gz e só então o texto. Com os três não há pedido que
// falhe. O .rds vem pronto; LEIAME.md mostra como refazê-lo ao trocar de versão.
const index = packages.map((p) => `Package: ${p.name}\nVersion: ${p.version}\n`).join('\n')
writeFileSync(join(repo, 'PACKAGES'), index)
writeFileSync(join(repo, 'PACKAGES.gz'), gzipSync(index))
cpSync(join(root, 'vendor/r-wasm/PACKAGES.rds'), join(repo, 'PACKAGES.rds'))

mkdirSync(join(pub, 'r'), { recursive: true })
cpSync(join(root, '../r/plsweb/inst/motor/motor.R'), join(pub, 'r/motor.R'))
// Script que o R do usuário lê pelo endereço da página. Vai em ASCII, porque
// versões antigas do R no Windows não supõem UTF-8.
writeFileSync(join(pub, 'abrir.R'), readFileSync(join(root, '../r/abrir.R'), 'utf8')
  .replace(/[\u0080-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`))
// O texto da licença acompanha a página publicada e o pacote R.
cpSync(join(root, '../LICENSE'), join(pub, 'LICENSE.txt'))
console.log(`webR ${version}, ${packages.map((p) => `${p.name} ${p.version}`).join(', ')} e motor.R prontos em public/`)
