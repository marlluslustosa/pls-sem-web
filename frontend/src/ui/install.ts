import { openedByR } from '../engines/local.ts'

interface InstallEvent extends Event { prompt(): Promise<unknown> }
let offer: InstallEvent | null = null

export const installed = () => matchMedia('(display-mode: standalone)').matches
/** Guarda a ferramenta no navegador, para abrir sem internet. Pelo R local ela já está no computador. */
export function keepOffline(): void {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    offer = e as InstallEvent
  })
  if (!import.meta.env.PROD || openedByR || !('serviceWorker' in navigator)) return
  const start = () => void navigator.serviceWorker.register('./sw.js').catch(() => {})
  if (document.readyState === 'complete') start()
  else addEventListener('load', start)
}
/** `false`: o navegador só instala pelo próprio menu. */
export async function install(): Promise<boolean> {
  if (!offer) return false
  await offer.prompt()
  offer = null
  return true
}
