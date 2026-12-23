import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/600.css'
import './styles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { translator, useLangStore } from './i18n.ts'
import { startAnalysis } from './state/analysis.ts'
import { restoreLast, startAutosave } from './state/storage.ts'
import { useUi } from './state/ui.ts'

const { lang } = useLangStore.getState()
document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en'

async function start() {
  // Um navegador sem armazenamento (modo privado) ainda deve abrir a ferramenta.
  await restoreLast().catch(() => {})
  startAnalysis()
  let warned = false
  startAutosave(() => {
    if (warned) return
    warned = true
    const t = translator(useLangStore.getState().lang)
    useUi.getState().toast(t('O navegador não permitiu salvar o projeto. Use Arquivo, Salvar arquivo .plsweb.', 'The browser did not allow saving the project. Use File, Save .plsweb file.'), 'error')
  })
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
}
void start()
