import type { How } from '../audit/log.ts'
import { recordOpen } from '../audit/record.ts'
import type { T } from '../i18n.ts'
import { uid } from '../model/types.ts'
import { loadProject, parseProjectFile } from '../state/storage.ts'
import { useProject, type Project } from '../state/project.ts'
import { firstScreen, useUi } from '../state/ui.ts'

export const safeName = (s: string) => s.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'pls-sem'

export function download(name: string, content: Blob | string, type = 'text/plain;charset=utf-8'): void {
  const url = URL.createObjectURL(typeof content === 'string' ? new Blob([content], { type }) : content)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function openProjectFile(t: T): void {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.plsweb,.json'
  input.onchange = async () => {
    const f = input.files?.[0]
    if (!f) return
    try {
      const p = parseProjectFile(await f.text())
      const here = await loadProject(p.id)
      // O projeto deste navegador seguiu adiante: o arquivo abre como cópia, sem apagar nada.
      const copy = here && here.updatedAt !== p.updatedAt
      openProject(copy ? { ...p, id: uid('p'), name: `${p.name} (${t('importado', 'imported')})` } : p, copy ? 'copy' : 'file')
      useUi.getState().toast(
        copy
          ? t('Projeto importado como cópia. O que já estava neste navegador continua em Meus projetos.', 'Project imported as a copy. The one already in this browser stays in My projects.')
          : t('Projeto importado. Continue de onde parou.', 'Project imported. Continue where you left off.'),
        'ok',
      )
    } catch {
      useUi.getState().toast(t('Este arquivo não é um projeto válido.', 'This file is not a valid project.'), 'error')
    }
  }
  input.click()
}

/** Abre na tela em que o arquivo foi exportado; os demais, no desenho. */
export function openProject({ screen, ...project }: Project, how: How): void {
  useProject.getState().open(project)
  recordOpen(how)
  useUi.setState({ ...firstScreen, ...screen, tutorial: null, dialog: null, selection: [], tool: 'select', connectFrom: null })
}
