// Escreve o sw.js com a lista do que foi compilado: é ele que abre a ferramenta
// sem internet. O R do navegador (33 MB) só é guardado se a pessoa o usar.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const worker = (files, mark) => `const SHELL = 'plsweb-${mark}'
const R = 'plsweb-r'
const FILES = ${JSON.stringify(files)}
self.addEventListener('install', (e) => e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))))
// A versão nova só assume quando as janelas da antiga fecham: ninguém perde trabalho no meio.
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('plsweb-') && k !== SHELL && k !== R).map((k) => caches.delete(k))))))
self.addEventListener('fetch', (e) => {
  const { request } = e
  const url = new URL(request.url)
  const base = new URL('./', self.registration.scope)
  if (request.method !== 'GET' || url.origin !== base.origin || !url.pathname.startsWith(base.pathname) || request.headers.has('range')) return
  const path = url.pathname.slice(base.pathname.length)
  if (request.mode === 'navigate') {
    if (path && path !== 'index.html') return
    // Com internet, sempre a página mais nova.
    e.respondWith(fetch(request).catch(async () => (await caches.match('./', { cacheName: SHELL, ignoreVary: true })) ?? Response.error()))
    return
  }
  if (/^webr(-repo)?\\//.test(path)) {
    e.respondWith(caches.open(R).then(async (c) => {
      try {
        const r = await fetch(request)
        if (r.ok) c.put(request, r.clone()).catch(() => {})
        return r
      } catch (error) {
        const kept = await c.match(request, { ignoreVary: true })
        if (kept) return kept
        throw error
      }
    }))
    return
  }
  e.respondWith(caches.match(request, { cacheName: SHELL, ignoreSearch: true, ignoreVary: true }).then((kept) => kept ?? fetch(request)))
})
`
export function writeWorker(dist) {
  const skip = /^(webr|webr-repo|r)\/|^(sw\.js|404\.html|_headers|index\.html|abrir\.R|plsweb.*|LICENSE\.txt)$/
  const files = readdirSync(dist, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => relative(dist, join(f.parentPath, f.name)).replaceAll('\\', '/')).filter((f) => !skip.test(f)).sort()
  const hash = createHash('sha256')
  for (const f of ['index.html', ...files]) hash.update(f).update(readFileSync(join(dist, f)))
  writeFileSync(join(dist, 'sw.js'), worker(['./', ...files.map((f) => `./${f}`)], hash.digest('hex').slice(0, 12)))
}
