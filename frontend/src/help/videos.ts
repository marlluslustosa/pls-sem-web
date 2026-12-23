import { useEffect, useState } from 'react'
import { z } from 'zod'
import { useT } from '../i18n.ts'

/**
 * `public/videos.json` é o único arquivo a editar para publicar um vídeo:
 * tela → idioma → título, endereço e duração. Sem endereço, o botão ▶ abre o
 * passo a passo escrito.
 */
const video = z.object({ title: z.string(), url: z.string(), duration: z.string() })
export type Video = z.infer<typeof video>
const schema = z.record(z.string(), z.object({ pt: video, en: video }))
type Videos = z.infer<typeof schema>

let cache: Promise<Videos> | null = null
const load = () =>
  (cache ??= fetch(new URL('videos.json', document.baseURI))
    .then((r) => r.json())
    .then((v) => schema.parse(v))
    .catch(() => ({})))

export function useVideos(): Videos {
  const [videos, setVideos] = useState<Videos>({})
  useEffect(() => {
    let live = true
    void load().then((v) => live && setVideos(v))
    return () => {
      live = false
    }
  }, [])
  return videos
}

/** Vídeo publicado para a tela, ou nulo enquanto não houver. */
export function useVideo(screen: string): Video | null {
  const { lang } = useT()
  const v = useVideos()[screen]?.[lang]
  return v?.url ? v : null
}

/** Endereço de incorporação; aceita links comuns do YouTube e arquivos de vídeo. */
export function embed(url: string): { kind: 'frame' | 'file'; src: string } | null {
  try {
    const u = new URL(url, document.baseURI)
    if (u.protocol !== 'https:' && u.origin !== location.origin) return null
    const id = u.hostname === 'youtu.be' ? u.pathname.slice(1) : /(^|\.)youtube(-nocookie)?\.com$/.test(u.hostname) ? (u.searchParams.get('v') ?? /^\/(?:embed|shorts)\/([\w-]+)/.exec(u.pathname)?.[1]) : null
    if (id) return /^[\w-]+$/.test(id) ? { kind: 'frame', src: `https://www.youtube-nocookie.com/embed/${id}` } : null
    return { kind: 'file', src: u.href }
  } catch {
    return null
  }
}
