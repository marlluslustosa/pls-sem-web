import { Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useT } from '../i18n.ts'
import { source, useVideo } from './videos.ts'

/** Vídeo da tela: um cartão que, ao clicar, dá lugar ao player. Lembra onde a pessoa parou. */
export function Player({ screen }: { screen: string }) {
  const { t, lang } = useT()
  const video = useVideo(screen)
  const src = video && source(video.url)
  const [state, setState] = useState<'idle' | 'on' | 'failed'>('idle')
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (state !== 'on' || !src) return
    // O Plyr muda o <video> de lugar; por isso quem o cria e desfaz é este efeito, e não o React.
    const host = box.current!
    const el = document.createElement('video')
    el.playsInline = true
    const spot = `plsweb.video.${lang}.${screen}`
    let live = true
    let player: { destroy: () => void } | null = null
    el.addEventListener('loadedmetadata', () => {
      const from = Number(localStorage.getItem(spot))
      if (from > 5 && from < el.duration - 5) el.currentTime = from
    }, { once: true })
    el.addEventListener('timeupdate', () => {
      if (!live) return
      try {
        localStorage.setItem(spot, String(el.ended ? 0 : Math.floor(el.currentTime)))
      } catch {
        // Sem espaço no navegador: o vídeo só não lembra onde parou.
      }
    })
    el.addEventListener('error', () => live && setState('failed'))
    host.append(el)
    void import('./plyr.ts')
      .then((m) => {
        if (!live) return
        player = m.startPlayer(el, lang)
        // Com o foco no player, espaço, setas, M e F já funcionam.
        const plyr = host.firstElementChild as HTMLElement
        plyr.tabIndex = -1
        plyr.focus()
      }, () => {
        el.controls = true
      })
      .then(() => {
        if (!live) return
        // O endereço entra depois do Plyr, que guarda uma cópia do <video> e a baixaria também.
        el.src = src
        el.play().catch(() => {})
      })
    return () => {
      live = false
      // Esvaziar primeiro: destroy() devolveria à página a cópia guardada.
      host.replaceChildren()
      player?.destroy()
    }
  }, [state, src, lang, screen])

  if (!src)
    return (
      <div className="player" aria-disabled="true">
        <span className="player-button"><Play /></span>
        <p><b>{t('Vídeo em breve', 'Video coming soon')}</b>{t('Enquanto isso, siga o passo a passo escrito.', 'Meanwhile, follow the written steps.')}</p>
      </div>
    )
  if (state === 'on') return <div className="player-box" ref={box} role="group" aria-label={video.title} />
  return (
    <>
      <button className="player" onClick={() => setState('on')}>
        <span className="player-button"><Play /></span>
        <p><b>{video.title}</b>{video.duration}</p>
      </button>
      {state === 'failed' ? <p className="field-error" role="alert">{t('Não foi possível carregar o vídeo. Verifique a conexão e clique para tentar de novo.', 'The video could not be loaded. Check your connection and click to try again.')}</p> : null}
    </>
  )
}
