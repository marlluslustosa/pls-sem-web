import Dexie, { type EntityTable } from 'dexie'
import { projectSchema, useProject, type Project } from './project.ts'

/** Projetos ficam no navegador do usuário; nada é enviado para fora. */
const db = new Dexie('plsweb') as Dexie & { projects: EntityTable<Project, 'id'> }
db.version(1).stores({ projects: 'id, updatedAt' })

export interface ProjectInfo {
  id: string
  name: string
  updatedAt: number
}

export async function listProjects(): Promise<ProjectInfo[]> {
  const all = await db.projects.orderBy('updatedAt').reverse().toArray()
  return all.map(({ id, name, updatedAt }) => ({ id, name, updatedAt }))
}
export async function loadProject(id: string): Promise<Project | null> {
  const parsed = projectSchema.safeParse(await db.projects.get(id))
  return parsed.success ? parsed.data : null
}
export const deleteProject = (id: string) => db.projects.delete(id)

let timer: ReturnType<typeof setTimeout> | undefined
let onSaveError: (e: unknown) => void = () => {}

async function flush(p: Project) {
  try {
    // Antes da gravação: ao sair da página, o que vem depois do `await` pode não rodar.
    localStorage.setItem('plsweb.last', p.id)
    await db.projects.put(p)
  } catch (e) {
    onSaveError(e)
  }
}

/**
 * Salva sozinho, até meio segundo após uma mudança. O prazo conta da primeira
 * mudança pendente: se recomeçasse a cada uma, editar sem pausa nunca salvaria.
 */
export function startAutosave(onError: (e: unknown) => void): () => void {
  onSaveError = onError
  let last: Project | null = null
  let pending: Project | null = null
  const save = () => {
    clearTimeout(timer)
    timer = undefined
    if (pending) void flush(pending)
    pending = null
  }
  const stop = useProject.subscribe(({ project }) => {
    if (project === last) return
    last = project
    // Trocar ou fechar o projeto grava o anterior antes, se havia algo pendente.
    if (pending && pending.id !== project?.id) save()
    pending = project
    if (project) timer ??= setTimeout(save, 500)
  })
  const now = () => {
    if (document.visibilityState === 'hidden') save()
  }
  document.addEventListener('visibilitychange', now)
  window.addEventListener('pagehide', save)
  return () => {
    stop()
    document.removeEventListener('visibilitychange', now)
    window.removeEventListener('pagehide', save)
  }
}

export async function restoreLast(): Promise<void> {
  const id = localStorage.getItem('plsweb.last')
  const p = id ? await loadProject(id) : null
  if (p) useProject.getState().open(p)
}

export function parseProjectFile(text: string): Project {
  return projectSchema.parse(JSON.parse(text))
}
