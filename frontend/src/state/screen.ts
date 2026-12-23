import { useProject } from './project.ts'
import { currentScreen, screenSchema, useUi, type Screen } from './ui.ts'

/**
 * Onde o usuário parou: projeto aberto e tela. Fica na aba (`sessionStorage`),
 * para duas abas não trocarem de projeto entre si ao recarregar, e também no
 * navegador, para quem fecha tudo e volta depois.
 */
const KEY = 'plsweb.tela'
interface Place {
  project: string | null
  screen: Screen
}

export function readPlace(): Place | null {
  try {
    const raw = JSON.parse(sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY) ?? 'null') as Place | null
    if (raw) return { project: raw.project ?? null, screen: screenSchema.parse(raw.screen) }
  } catch {
    // Sem acesso ou de outra versão: abre como na primeira vez.
  }
  return null
}

/** Grava na hora: recarregar logo depois de trocar de tela não perde o lugar. */
export function startPlace(): void {
  let last = ''
  const save = () => {
    const text = JSON.stringify({ project: useProject.getState().project?.id ?? null, screen: currentScreen() } satisfies Place)
    if (text === last) return
    last = text
    try {
      sessionStorage.setItem(KEY, text)
      localStorage.setItem(KEY, text)
    } catch {
      // Sem armazenamento, recarregar volta à tela inicial.
    }
  }
  useUi.subscribe(save)
  useProject.subscribe(save)
  save()
}
