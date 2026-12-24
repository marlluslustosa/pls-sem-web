// Grava a tela no ritmo da narração pronta e junta os dois. A ferramenta precisa estar compilada e servida.
//   node gravar.mjs <número>            grava ../video/<roteiro>.mp4 e .srt
//   node gravar.mjs <número> --ensaio   percorre tudo sem esperar a voz, com uma foto por cena, e lista as falhas
//   --en                                 ferramenta, falas e cenas em inglês (../en e cenas-en)
// PLSWEB_URL: endereço da ferramenta (padrão http://127.0.0.1:5187/).
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const en = process.argv.includes('--en'), PT = (pt, ingles) => (en ? ingles : pt)
const AQUI = path.dirname(fileURLToPath(import.meta.url)), SITE_ = path.resolve(AQUI, '../../../frontend'), RAIZ = path.join(AQUI, '..', PT('', 'en'))
const { chromium } = createRequire(`${SITE_}/package.json`)('@playwright/test')
const numero = process.argv[2], ensaio = process.argv.includes('--ensaio')
const nome = fs.readdirSync(RAIZ).find((f) => f.startsWith(`0${numero}-`) && f.endsWith('.md')).slice(0, -3)
const URL_ = process.env.PLSWEB_URL ?? 'http://127.0.0.1:5187/'
const falas = JSON.parse(fs.readFileSync(`${RAIZ}/audio/${nome}/falas.json`)), dur = JSON.parse(fs.readFileSync(`${RAIZ}/audio/${nome}/duracoes.json`))
const { default: roteiro } = await import(`./cenas${PT('', '-en')}/${numero}.mjs`)
const TMP = process.env.VIDEO_TMP ?? `${RAIZ}/video/tmp`, FOTOS = `${TMP}/fotos-${numero}`, QUADROS = `${TMP}/quadros-${numero}`
for (const d of [`${RAIZ}/video`, ...(ensaio ? [FOTOS] : [QUADROS])]) { if (d !== `${RAIZ}/video`) fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }) }

const ATRASO = 300, FOLGA = 1000 // a voz entra 0,3 s depois da cena
const navegador = await chromium.launch({ executablePath: ['/usr/bin/google-chrome-stable', '/usr/bin/chromium'].find((p) => fs.existsSync(p)), args: ['--force-device-scale-factor=1.3333333', '--hide-scrollbars'] })
const contexto = await navegador.newContext({ viewport: { width: 1440, height: 810 }, locale: PT('pt-BR', 'en-US'), acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] })
await contexto.addInitScript({ path: `${AQUI}/pagina.js` })
// Mostra o botão ▶ como ficará depois de publicado, com a duração, e não “Vídeo em breve”.
await contexto.route('**/videos.json', (r) => {
  const v = JSON.parse(fs.readFileSync(`${SITE_}/public/videos.json`))
  for (const f of fs.readdirSync(`${RAIZ}/audio`, { withFileTypes: true }).filter((x) => x.isDirectory())) {
    const s = JSON.parse(fs.readFileSync(`${RAIZ}/audio/${f.name}/duracoes.json`)).reduce((a, b) => a + b + 1, 0), alvo = v[f.name.split('-')[1]]?.[PT('pt', 'en')]
    if (alvo) Object.assign(alvo, { url: 'https://youtu.be/video', duration: `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` })
  }
  return r.fulfill({ json: v })
})
const p = await contexto.newPage()
p.setDefaultTimeout(12000)
const erros = [], falhas = []
p.on('pageerror', (e) => erros.push(e.message))

const dorme = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)))
// Cortes de edição: o que acontece dentro de t.corta sai do vídeo, e o relógio da voz não anda.
let cortado = 0, cortando = false, ultimo = null
const agora = () => Date.now() - cortado
let cena = 0, inicio = 0, xy = [720, 420]
const V = (f, ...a) => p.evaluate(([f, a]) => window.__video[f](...a), [f, a])
const instante = (texto, n = 1) => {
  const { texto: t, marcas } = falas[cena]
  let i = -1
  for (let k = 0; k < n; k++) { i = t.indexOf(texto, i + 1); if (i < 0) throw new Error(`fala sem “${texto}” (${n})`) }
  return marcas.findLast((m) => m[0] <= i)[1]
}
const t = {
  p, ensaio, URL: URL_, SITE: PT('https://endereço-da-ferramenta/', 'https://address-of-the-tool/'), RAIZ, TMP,
  /** Espera a voz chegar à n-ésima ocorrência do texto (adianto em segundos). */
  ate: async (texto, n = 1, adianto = 0.35) => { const s = instante(texto, n), atraso = (agora() - inicio - ATRASO) / 1000 - s; if (!ensaio && atraso > 1.2) console.log(`   atrasado ${atraso.toFixed(1)} s em “${texto}”`); await dorme(ensaio ? 30 : inicio + ATRASO + (s - adianto) * 1000 - agora()) },
  async corta(f) {
    if (ensaio || cortando) return f()
    const de = Date.now()
    cortando = true
    try { return await f() } finally {
      await dorme(250); cortado += Date.now() - de; cortando = false
      if (ultimo) { guarda({ dados: ultimo, quando: agora() }); ultimo = null }
    }
  },
  seg: (s) => dorme(ensaio ? Math.min(s * 1000, 350) : s * 1000),
  async move(x, y) {
    // Com um menu aberto, desce antes de ir para o lado: passar sobre outro título trocaria o menu.
    if (Math.abs(x - xy[0]) > 40 && y > xy[1] + 20 && xy[1] < 45 && (await p.locator('[role=menu]').count())) await t.move(xy[0], y)
    const [x0, y0] = xy, passos = ensaio ? 3 : Math.max(8, Math.min(30, Math.hypot(x - x0, y - y0) / 22))
    for (let i = 1; i <= passos; i++) { const k = i / passos, e = k * k * (3 - 2 * k); await p.mouse.move(x0 + (x - x0) * e, y0 + (y - y0) * e); if (!ensaio) await dorme(13) }
    xy = [x, y]
  },
  async centro(alvo) {
    await alvo.waitFor()
    await alvo.evaluate((e) => { const r = window.__video.real(e); let some = false; for (let q = e.parentElement; q && q !== document.body; q = q.parentElement) if (/auto|scroll/.test(getComputedStyle(q).overflowY)) { const w = window.__video.real(q); some ||= r.h < w.h && (r.y < w.y - 1 || r.y + r.h > w.y + w.h + 1) } if (some || r.y < 60 || r.y + r.h > innerHeight - 70 || r.x < 0 || r.x + r.w > innerWidth) e.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' }) })
    await dorme(ensaio ? 500 : 350)
    const b = await alvo.boundingBox()
    return [b.x + b.width / 2, b.y + b.height / 2, b]
  },
  async clica(alvo, o = {}) { await t.limpa(); const [x, y] = await t.centro(alvo); await t.move(x, y); await dorme(ensaio ? 20 : 180); if (o.shift) await p.keyboard.down('Shift'); await p.mouse.click(x, y, { button: o.botao ?? 'left' }); if (o.shift) await p.keyboard.up('Shift') },
  /** Leva o cursor e circula. Vários alvos: circula todos. */
  async aponta(...alvos) {
    await V('limpa')
    await t.centro(alvos[0])
    const h = []
    for (const a of alvos) { h.push(await a.elementHandle()); await a.evaluate((e) => window.__video.anel(e)) }
    const b = await p.evaluate((e) => window.__video.foca(e), h)
    await t.move(b.x + Math.min(b.w + 14, 420), Math.min(b.y + b.h + 12, 790))
  },
  limpa: async () => { await V('limpa'); if (await V('abreCamera')) await dorme(600) },
  async digita(alvo, texto, o = {}) { await t.clica(alvo); await p.keyboard.press('Control+a'); if (texto) await p.keyboard.type(texto, { delay: ensaio ? 2 : 75 }); else await p.keyboard.press('Delete'); if (o.enter) { await t.seg(0.3); await p.keyboard.press('Enter') } },
  async escolhe(alvo, valor) { await t.aponta(alvo); await t.seg(0.3); await alvo.selectOption(valor) },
  async arrasta(a, b, passos = 30) { await t.limpa(); await t.move(...a); await p.mouse.down(); await dorme(120); for (let i = 1; i <= passos; i++) { const k = i / passos; await p.mouse.move(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k); await dorme(ensaio ? 4 : 28) } await dorme(ensaio ? 50 : 250); await p.mouse.up(); xy = [...b] },
  cartao: (html) => V('abre', html), revela: (n) => V('revela', n), fecha: async () => { await V('fecha'); await t.seg(0.3) }, faixa: (x) => V('aviso', x),
  // Atalhos da ferramenta
  botao: (n, o = {}) => p.getByRole('button', { name: n, ...o }),
  dialogo: () => p.getByRole('dialog'),
  aba: (n) => p.getByRole('navigation', { name: PT('Telas do projeto', 'Project screens') }).getByRole('button', { name: n }),
  passo: (n) => p.getByRole('list', { name: PT('Passos', 'Steps') }).getByRole('button', { name: n }),
  num: (s, k = 0) => p.locator('.canvas').getByText(s, { exact: true }).nth(k),
  elipse: (n) => p.locator('.react-flow__node').filter({ has: p.locator('ellipse') }).filter({ hasText: new RegExp(`${n}(\\s|R²|AVE|$)`) }).locator('ellipse').last(),
  secao: (n) => p.locator('nav.sections button').filter({ hasText: n instanceof RegExp ? n : new RegExp('^' + n) }).first(),
  tabela: (titulo) => (titulo ? p.locator('.report-table').filter({ has: p.locator('h3', { hasText: titulo }) }).first() : p.locator('.report-table').first()),
  linha: (l, tab) => t.tabela(tab).locator('tbody tr').filter({ has: p.locator('th', { hasText: new RegExp('^' + l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '( \\(|$)') }) }).first(),
  col: (c, tab) => t.tabela(tab).locator('thead th').filter({ hasText: c }).first(),
  async cel(l, c, tab) { const i = await t.col(c, tab).evaluate((e) => e.cellIndex); return t.linha(l, tab).locator('th,td').nth(i) },
  async menu(m, item) { await t.clica(p.getByRole('menuitem', { name: m, exact: true })); await t.seg(0.35); if (item) await t.clica(p.getByRole('menuitem', { name: item })) },
  async exemplo(titulo) { const c = p.locator('.cards button', { hasText: titulo }).last(); await t.clica(c); await t.pronto() },
  pronto: async (s = 'R²') => { await p.locator('.react-flow__node', { hasText: s }).first().waitFor(); await dorme(400) },
  async inicio() { await t.menu(PT('Arquivo', 'File'), PT('Início', 'Home')); await p.locator('.hero').waitFor() },
  async outroExemplo(titulo) { await t.menu(PT('Arquivo', 'File'), /Abrir exemplo|Open example/); await t.seg(0.6); await t.clica(t.dialogo().locator('.cards button', { hasText: titulo })); await t.pronto() },
  async calcular() { await t.clica(p.locator('.calculate').getByRole('button', { name: PT('Calcular', 'Calculate'), exact: true })); await p.locator('nav.sections').waitFor() },
  async bootstrap({ sub, semente, teste, espera = true } = {}) {
    await t.menu(PT('Calcular', 'Calculate'), /Bootstrapping/); await t.seg(0.5)
    if (sub) await t.digita(p.getByLabel(/Subamostras|Subsamples/), String(sub))
    if (teste) await t.escolhe(p.getByLabel(PT('Tipo de teste', 'Test type')), { label: teste })
    if (semente) await t.digita(p.getByLabel(/Semente|Random seed/), String(semente))
    await t.seg(0.5); await t.clica(t.botao(PT('Iniciar', 'Start'))); await t.seg(1); if (espera) await t.corta(() => t.feito(PT('Significância dos caminhos', 'Path significance')))
  },
  async feito(titulo) { await p.getByRole('heading', { name: titulo, exact: true, level: 1 }).waitFor({ timeout: 90000 }); await p.locator('.job').waitFor({ state: 'detached', timeout: 90000 }); await dorme(300) },
}

await p.goto(URL_); await p.locator('.hero').waitFor()
if (roteiro.prepara) await roteiro.prepara(t)
if (roteiro.cenas.length !== dur.length) throw new Error(`${roteiro.cenas.length} cenas para ${dur.length} falas`)
await V('limpa')

const quadros = []
let cdp, t0 = agora(), pendente = null, relogio
const guarda = ({ dados, quando }) => { const arquivo = `${String(quadros.length).padStart(6, '0')}.jpg`; fs.writeFileSync(`${QUADROS}/${arquivo}`, dados); quadros.push({ arquivo, quando }); pendente = null }
if (!ensaio) {
  cdp = await contexto.newCDPSession(p)
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
    if (cortando) { ultimo = Buffer.from(data, 'base64'); return }
    const q = { dados: Buffer.from(data, 'base64'), quando: metadata.timestamp * 1000 - cortado }
    if (quadros.length && q.quando < quadros.at(-1).quando) q.quando = quadros.at(-1).quando + 1
    clearTimeout(relogio)
    if (!quadros.length || q.quando - quadros.at(-1).quando >= 32) guarda(q)
    else { pendente = q; relogio = setTimeout(() => pendente && guarda(pendente), 45) } // o último de uma sequência nunca se perde
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 1920, maxHeight: 1080 })
  await dorme(400)
  t0 = agora()
}
const inicios = []
for (cena = 0; cena < dur.length; cena++) {
  inicio = agora(); inicios.push(inicio - t0)
  try { await roteiro.cenas[cena](t) } catch (e) { falhas.push(`cena ${cena + 1}: ${e.message.split('\n').slice(0, 3).join(' ')}`); if (ensaio) await p.screenshot({ path: `${FOTOS}/${String(cena + 1).padStart(2, '0')}-FALHA.png` }) }
  const gasto = (agora() - inicio) / 1000
  if (ensaio) { await dorme(250); await p.screenshot({ path: `${FOTOS}/${String(cena + 1).padStart(2, '0')}.png` }) }
  else await dorme(inicio + ATRASO + dur[cena] * 1000 + (FOLGA - 600) - agora())
  console.log(`${numero}.${cena + 1}`, ensaio ? '' : `ações ${gasto.toFixed(1)} s, voz ${dur[cena]} s${gasto > dur[cena] + 0.8 ? '  ESTOUROU' : ''}`)
}
const total = agora() - t0
if (cdp) { await cdp.send('Page.stopScreencast'); clearTimeout(relogio); if (pendente) guarda(pendente) }
await navegador.close()
console.log(numero, 'erros da página', erros, 'FALHAS', falhas)
if (ensaio) process.exit(falhas.length || erros.length ? 1 : 0)

// O quadro repetido no fim entra 0,1 s antes do limite: em cima dele, o -t o descarta e a imagem acaba antes da voz.
const lista = quadros.map((q, i) => { const a = i ? Math.max(q.quando, t0) : t0, b = i + 1 < quadros.length ? Math.max(quadros[i + 1].quando, t0) : t0 + total - 100; return `file '${q.arquivo}'\nduration ${(Math.max(0, b - a) / 1000).toFixed(4)}` })
fs.writeFileSync(`${QUADROS}/lista.txt`, `${lista.join('\n')}\nfile '${quadros.at(-1).arquivo}'\n`)
const saida = `${RAIZ}/video/${nome}.mp4`
const entradas = dur.flatMap((_, i) => ['-i', `${RAIZ}/audio/${nome}/${String(i + 1).padStart(2, '0')}.wav`])
const filtro = `${dur.map((_, i) => `[${i + 1}:a]adelay=${inicios[i] + ATRASO}:all=1[a${i}]`).join(';')};${dur.map((_, i) => `[a${i}]`).join('')}amix=inputs=${dur.length}:normalize=0,loudnorm=I=-16:TP=-1.5[a]`
const titulo = JSON.parse(fs.readFileSync(`${SITE_}/public/videos.json`))[nome.split('-')[1]][PT('pt', 'en')].title
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', `${QUADROS}/lista.txt`, ...entradas, '-filter_complex', filtro, '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-crf', '21', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-r', '30', '-c:a', 'aac', '-ar', '48000', '-b:a', '160k', '-t', String(total / 1000), '-metadata', `title=${titulo}`, '-metadata', 'artist=Marllus Lustosa', '-movflags', '+faststart', saida])
fs.rmSync(QUADROS, { recursive: true, force: true })

const hora = (s, v = ',') => `${new Date(s * 1000).toISOString().slice(11, 19)}${v}${String(Math.round((s % 1) * 1000) % 1000).padStart(3, '0')}`
let n = 0
// Frases longas viram várias legendas, com o tempo dividido pelo tamanho.
const srt = falas.flatMap((f, i) => f.legendas.flatMap(([a, b, texto]) => {
  const partes = [[]]
  for (const w of texto.split(/\s+/)) { if ([...partes.at(-1), w].join(' ').length > 84) partes.push([]); partes.at(-1).push(w) }
  const pedacos = partes.map((x) => x.join(' ')), soma = pedacos.join('').length
  let de = (inicios[i] + ATRASO) / 1000 + a
  return pedacos.map((x) => { const ate = de + ((b - a) * x.length) / soma, s = `${++n}\n${hora(de)} --> ${hora(ate)}\n${x}\n`; de = ate; return s })
})).join('\n')
fs.writeFileSync(saida.replace('.mp4', '.srt'), srt)
const titulos = [...fs.readFileSync(`${RAIZ}/${nome}.md`, 'utf8').matchAll(/^### (?:Cena|Scene) \d+\. (.*?)(?: · .*)?$/gm)].map((m) => m[1])
fs.writeFileSync(saida.replace('.mp4', '.capitulos.txt'), titulos.map((x, i) => `${Math.floor(inicios[i] / 60000)}:${String(Math.floor(inicios[i] / 1000) % 60).padStart(2, '0')} ${x}`).join('\n') + '\n')
console.log('PRONTO', saida, (total / 60000).toFixed(1), 'min', quadros.length, 'quadros')
