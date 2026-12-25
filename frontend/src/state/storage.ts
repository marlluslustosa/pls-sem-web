import Dexie, { type EntityTable } from 'dexie'
import { record, recordOpen } from '../audit/record.ts'
import { projectSchema, useProject, type Project } from './project.ts'
import { readPlace } from './screen.ts'
import { useUi } from './ui.ts'

/** Projetos ficam no navegador do usuário; nada é enviado para fora. */
const db = new Dexie('plsweb') as Dexie & { projects: EntityTable<Project, 'id'> }
db.version(1).stores({ projects: 'id, updatedAt' })

/** Última versão de cada projeto que o banco ainda não confirmou ter gravado. */
const unsaved = new Map<string, Project>()
/** Uma coluna acrescentada não muda a revisão, porque os resultados continuam valendo, mas precisa ser gravada. */
const dataVersion = (d: Project['dataset']) => (d ? `${d.revision}|${d.columns.map((c) => c.name).join('|')}` : '')
/** Versão dos dados que o banco já tem, por projeto. */
const storedData = new Map<string, string>()

/**
 * Cópia feita ao sair da página. Recarregar corta as gravações do IndexedDB em
 * andamento; o localStorage grava na hora. A chave é por projeto, para uma aba
 * não apagar a cópia de outra. O espaço é de cerca de 5 MB, então os dados
 * ficam de fora quando o banco já os tem.
 */
const EXIT = 'plsweb.saida.'
function keepExitCopy(p: Project) {
  try {
    const slim = p.dataset && storedData.get(p.id) === dataVersion(p.dataset)
    localStorage.setItem(EXIT + p.id, JSON.stringify(slim ? { ...p, slim, dataset: { ...p.dataset, columns: [] } } : p))
  } catch {
    // Não coube: resta a gravação normal, que pode não terminar.
  }
}
/** Leva ao banco as cópias de saída mais novas que ele. */
async function recover() {
  try {
    for (const key of Object.keys(localStorage).filter((k) => k.startsWith(EXIT))) {
      const raw = JSON.parse(localStorage.getItem(key) ?? 'null') as { slim?: boolean } | null
      const parsed = projectSchema.safeParse(raw)
      if (parsed.success) {
        const p = parsed.data
        const stored = await db.projects.get(p.id)
        const same = stored?.dataset?.revision === p.dataset?.revision
        if (raw?.slim && same) p.dataset = { ...p.dataset!, columns: stored!.dataset!.columns }
        if ((!raw?.slim || same) && (!stored || stored.updatedAt < p.updatedAt)) await db.projects.put(p)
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
  // Um projeto recém-aberto ainda pode não ter chegado ao banco.
  const all = new Map((await db.projects.toArray()).map((p) => [p.id, p]))
  unsaved.forEach((p) => all.set(p.id, p))
  return [...all.values()].map(({ id, name, updatedAt }) => ({ id, name, updatedAt })).sort((a, b) => b.updatedAt - a.updatedAt)
}
export async function loadProject(id: string): Promise<Project | null> {
  await recovered
  const pending = unsaved.get(id)
  if (pending) return pending
  const parsed = projectSchema.safeParse(await db.projects.get(id))
  if (!parsed.success) return null
  if (parsed.data.dataset) storedData.set(id, dataVersion(parsed.data.dataset))
  return parsed.data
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
    if (p.dataset) storedData.set(p.id, dataVersion(p.dataset))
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
  const stop = useProject.subscribe(() => {
    // O registro de passos grava durante o aviso de outra mudança; vale o estado mais novo.
    const { project } = useProject.getState()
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

/** Reabre o projeto e a tela em que o usuário estava; no Início, continua no Início. */
export async function restoreLast(): Promise<void> {
  await recovered
  const place = readPlace()
  const id = place ? place.project : localStorage.getItem('plsweb.last')
  const p = id ? await loadProject(id) : null
  if (!p) return
  useProject.getState().open(p)
  if (place) useUi.setState(place.screen)
  if (p.audit.entries.length) record({ kind: 'resume' })
  else recordOpen('first')
}

export function parseProjectFile(text: string): Project {
  return projectSchema.parse(JSON.parse(text))
}
