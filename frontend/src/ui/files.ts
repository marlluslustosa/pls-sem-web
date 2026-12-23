import type { T } from '../i18n.ts'
import { parseProjectFile } from '../state/storage.ts'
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

export function saveProjectFile(t: T): void {
  const p = useProject.getState().project
  if (!p) return
  download(`${safeName(p.name)}.plsweb`, JSON.stringify(p), 'application/json')
  useUi.getState().toast(t('Projeto salvo na pasta de downloads.', 'Project saved to the downloads folder.'), 'ok')
}

export function openProjectFile(t: T): void {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.plsweb,.json'
  input.onchange = async () => {
    const f = input.files?.[0]
    if (!f) return
    try {
      openProject(parseProjectFile(await f.text()))
    } catch {
      useUi.getState().toast(t('Este arquivo não é um projeto válido.', 'This file is not a valid project.'), 'error')
    }
  }
  input.click()
}

/** Abre na tela em que o arquivo foi exportado; os demais, no desenho. */
export function openProject({ screen, ...project }: Project): void {
  useProject.getState().open(project)
  useUi.setState({ ...firstScreen, ...screen, tutorial: null, dialog: null, selection: [], tool: 'select', connectFrom: null })
}
