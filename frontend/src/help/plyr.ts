import Plyr from 'plyr'
import 'plyr/dist/plyr.css'
// O pacote não oferece os ícones para importação; sem este endereço, o Plyr os buscaria em outro site.
import icons from '../../node_modules/plyr/dist/plyr.svg?url'
import type { Lang } from '../i18n.ts'

const labels: Record<Lang, Record<string, string>> = {
  pt: {
    play: 'Reproduzir', pause: 'Pausar', seek: 'Avançar ou voltar', seekLabel: '{currentTime} de {duration}',
    played: 'Reproduzido', buffered: 'Carregado', currentTime: 'Tempo atual', duration: 'Duração',
    volume: 'Volume', mute: 'Silenciar', unmute: 'Ativar o som', settings: 'Configurações',
    speed: 'Velocidade', normal: 'Normal', menuBack: 'Voltar ao menu anterior', pip: 'Janela flutuante',
    enterFullscreen: 'Tela cheia', exitFullscreen: 'Sair da tela cheia',
  },
  en: { pip: 'Picture in picture' },
}

/** Põe os controles do Plyr em um `<video>`. Fica em arquivo próprio para só ser baixado no primeiro vídeo aberto. */
export const startPlayer = (video: HTMLVideoElement, lang: Lang) =>
  new Plyr(video, {
    controls: ['play-large', 'play', 'progress', 'current-time', 'duration', 'mute', 'volume', 'settings', 'pip', 'fullscreen'],
    settings: ['speed'],
    speed: { selected: 1, options: [0.75, 1, 1.25, 1.5, 2] },
    tooltips: { controls: true, seek: true },
    // No iPhone, a tela cheia própria do Plyr ficaria presa dentro da janela de ajuda.
    fullscreen: { iosNative: true },
    storage: { enabled: true, key: 'plsweb.player' },
    i18n: labels[lang],
    iconUrl: icons,
    // Endereço vazio: o padrão é um vídeo em branco de outro site, pedido ao fechar.
    blankVideo: '',
  })
