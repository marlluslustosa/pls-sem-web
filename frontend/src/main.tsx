import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource-variable/bricolage-grotesque/wght.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/600.css'
import './styles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { startRecorder } from './audit/record.ts'
import { translator, useLangStore } from './i18n.ts'
import { resumeJob, startAnalysis } from './state/analysis.ts'
import { startPlace } from './state/screen.ts'
import { restoreLast, startAutosave } from './state/storage.ts'
import { useUi } from './state/ui.ts'

const { lang } = useLangStore.getState()
document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en'

async function start() {
  // Um navegador sem armazenamento (modo privado) ainda deve abrir a ferramenta.
  await restoreLast().catch(() => {})
  // Só depois de restaurar: a primeira gravação trocaria o lugar guardado pelo padrão.
  startPlace()
  startRecorder()
  startAnalysis()
  void resumeJob()
  let warned = false
  startAutosave(() => {
    if (warned) return
    warned = true
    const t = translator(useLangStore.getState().lang)
    useUi.getState().toast(t('O navegador não permitiu salvar o projeto. Use Exportar, Projeto completo.', 'The browser did not allow saving the project. Use Export, Whole project.'), 'error')
  })
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
}
void start()
