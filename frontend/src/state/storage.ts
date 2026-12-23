import Dexie, { type EntityTable } from 'dexie'
import { projectSchema, useProject, type Project } from './project.ts'

/** Projetos ficam no navegador do usuário; nada é enviado para fora. */
const db = new Dexie('plsweb') as Dexie & { projects: EntityTable<Project, 'id'> }
db.version(1).stores({ projects: 'id, updatedAt' })

/** Última versão de cada projeto que o banco ainda não confirmou ter gravado. */
const unsaved = new Map<string, Project>()

/**
 * Cópia feita ao sair da página. Recarregar corta as gravações do IndexedDB em
 * andamento; o localStorage grava na hora. A chave é por projeto, para uma aba
 * não apagar a cópia de outra.
 */
const EXIT = 'plsweb.saida.'
function keepExitCopy(p: Project) {
  try {
    localStorage.setItem(EXIT + p.id, JSON.stringify(p))
  } catch {
    // Não coube: resta a gravação normal, que pode não terminar.
  }
}
/** Leva ao banco as cópias de saída mais novas que ele. */
async function recover() {
  try {
    for (const key of Object.keys(localStorage).filter((k) => k.startsWith(EXIT))) {
      const parsed = projectSchema.safeParse(JSON.parse(localStorage.getItem(key) ?? 'null'))
      if (parsed.success) {
        const stored = await db.projects.get(parsed.data.id)
        if (!stored || stored.updatedAt < parsed.data.updatedAt) await db.projects.put(parsed.data)
      }
      localStorage.removeItem(key)
    }
  } catch {
    // Sem acesso ao armazenamento, segue com o que o banco tiver.
  }
}
const recovered = recover()

export interface ProjectInfo {
  id: string
  name: string
  updatedAt: number
}

export async function listProjects(): Promise<ProjectInfo[]> {
  await recovered
  const all = await db.projects.orderBy('updatedAt').reverse().toArray()
  return all.map(({ id, name, updatedAt }) => ({ id, name, updatedAt }))
}
export async function loadProject(id: string): Promise<Project | null> {
  await recovered
  const parsed = projectSchema.safeParse(await db.projects.get(id))
  return parsed.success ? parsed.data : null
}
export function deleteProject(id: string) {
  unsaved.delete(id)
  return db.projects.delete(id)
}

let timer: ReturnType<typeof setTimeout> | undefined
let onSaveError: (e: unknown) => void = () => {}

async function flush(p: Project) {
  try {
    // Antes da gravação: ao sair da página, o que vem depois do `await` pode não rodar.
    localStorage.setItem('plsweb.last', p.id)
    await db.projects.put(p)
    // Uma gravação anterior que termina tarde não apaga a cópia mais nova.
    if (unsaved.get(p.id) !== p) return
    unsaved.delete(p.id)
    localStorage.removeItem(EXIT + p.id)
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
    if (!project) return
    unsaved.set(project.id, project)
    timer ??= setTimeout(save, 500)
  })
  const leave = () => {
    unsaved.forEach(keepExitCopy)
    save()
  }
  const now = () => {
    if (document.visibilityState === 'hidden') leave()
  }
  document.addEventListener('visibilitychange', now)
  window.addEventListener('pagehide', leave)
  return () => {
    stop()
    document.removeEventListener('visibilitychange', now)
    window.removeEventListener('pagehide', leave)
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
