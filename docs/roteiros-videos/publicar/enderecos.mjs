// Preenche frontend/public/videos.json com o endereço e a duração de cada vídeo que existe no disco.
// Uso: node docs/roteiros-videos/publicar/enderecos.mjs https://videos-pls.seudominio.com
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
const base = process.argv[2]?.replace(/\/+$/, '')
if (!/^https:\/\/[^/]+/.test(base ?? '')) throw new Error('informe o endereço público do bucket, com https://')
const raiz = new URL('../', import.meta.url), json = new URL(process.env.VIDEOS_JSON ? `file://${process.env.VIDEOS_JSON}` : '../../../frontend/public/videos.json', import.meta.url)
const v = JSON.parse(fs.readFileSync(json))
for (const [lang, pasta] of [['pt', 'video/'], ['en', 'en/video/']]) {
  const dir = new URL(pasta, raiz)
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^0\d-.*\.mp4$/.test(f)) : []) {
    const tela = f.split('-')[1], s = Math.round(+execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', new URL(f, dir).pathname]))
    Object.assign(v[tela][lang], { url: `${base}/${lang}/${tela}.mp4`, duration: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` })
    console.log(lang, tela, v[tela][lang].duration)
  }
}
const linha = (o) => `{ ${Object.entries(o).map(([k, x]) => `${JSON.stringify(k)}: ${JSON.stringify(x)}`).join(', ')} }`
fs.writeFileSync(json, `{\n${Object.entries(v).map(([k, o]) => `  ${JSON.stringify(k)}: {\n    "pt": ${linha(o.pt)},\n    "en": ${linha(o.en)}\n  }`).join(',\n')}\n}\n`)
