import { examples, openExample } from '../data/examples.ts'
import { translator, useLangStore } from '../i18n.ts'
import { useUi } from '../state/ui.ts'
import { openProject } from '../ui/files.ts'

/** Abre os dados do livro em um projeto novo; o atual já está salvo. */
export async function startTutorial(): Promise<void> {
  const { lang } = useLangStore.getState()
  try {
    openProject(await openExample(examples[0], lang, false), 'tutorial')
    useUi.getState().set({ tutorial: 0, dialog: null })
  } catch {
    const t = translator(lang)
    useUi.getState().toast(t('Não foi possível abrir os dados do tutorial.', 'The tutorial data could not be opened.'), 'error')
  }
}
