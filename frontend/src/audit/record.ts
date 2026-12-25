import type { Prediction } from '../contract/engine.ts'
import { translator, useLangStore } from '../i18n.ts'
import type { EngineInput } from '../model/toEngine.ts'
import type { Model, Settings } from '../model/types.ts'
import type { Results } from '../state/analysis.ts'
import { currentModel, travelling, useProject, type BootstrapSummary, type Project } from '../state/project.ts'
import { useUi } from '../state/ui.ts'
import { reportFacts, type ReportFacts } from '../report/facts.ts'
import { diffProject, openState } from './diff.ts'
import { waiting, type Action, type Entry, type How } from './log.ts'

/**
 * Tudo o que é preciso para refazer as tabelas de um cálculo como estavam na
 * hora, sem depender dos dados: uma célula corrigida depois não muda o passado.
 */
export interface Snapshot {
  model: Model
  settings: Settings
  facts: ReportFacts
  input: EngineInput
  estimate: NonNullable<Results['estimate']>
}
export type StoredResult = BootstrapSummary | Prediction | object

/** Identificador curto e estável de um conteúdo (cyrb53). */
function hash(text: string): string {
  let [a, b] = [0xdeadbeef, 0x41c6ce57]
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}

/** O que foi clicado na tela inicial, antes de haver um projeto que o guarde. */
let early: Entry[] = []

export function record(...actions: Action[]): void {
  const at = Date.now()
  const entries = actions.map((a): Entry => ({ ...a, at }))
  if (useProject.getState().project) useProject.getState().log(entries)
  else early = [...early, ...entries].slice(-40)
}

/** Depois de `open`: marca o ponto de partida, com o conteúdo do projeto naquele instante. */
export function recordOpen(how: How): void {
  const { project, log } = useProject.getState()
  if (!project) return
  early.push(...waiting.splice(0))
  log([...early, { kind: 'open', how, name: project.name, state: openState(project), at: Date.now() }])
  early = []
}

/** Para eventos da página: guarda já o rótulo e grava depois que a tela tratar o evento. */
function recordLater(action: Action): void {
  waiting.push({ ...action, at: Date.now() })
  setTimeout(() => {
    if (!waiting.length) return
    if (useProject.getState().project) useProject.getState().log([])
    else early = [...early, ...waiting.splice(0)].slice(-40)
  })
}

function keep(id: string, value: unknown): string {
  const { project, keepSnapshot } = useProject.getState()
  if (project && !(id in project.audit.snapshots)) keepSnapshot(id, value)
  return id
}
export const keepResult = (key: string, value: StoredResult): string => keep(`r${hash(key + JSON.stringify(value))}`, value)

/** Guarda os números que estão na tela e devolve por onde achá-los. */
export function snapshot(r: Results): { snap: string; boot: string | null; pred: string | null; extra?: Record<string, string> } | null {
  const { project } = useProject.getState()
  const model = currentModel()
  if (!project?.dataset || !model || !r.input || !r.estimate) return null
  const { input, estimate } = r
  const id = `s${hash(JSON.stringify([input.key, input.label, estimate.engine, estimate.engineVersion, model.name]))}`
  if (!(id in project.audit.snapshots))
    keep(id, { model, settings: project.settings, facts: reportFacts(model, project.dataset, input), input: { ...input, data: [] }, estimate } satisfies Snapshot)
  return {
    snap: id,
    boot: r.bootstrap && keepResult(input.key, r.bootstrap),
    pred: r.prediction && keepResult(input.key, r.prediction),
    ...(r.analyses && Object.keys(r.analyses).length
      ? { extra: Object.fromEntries(Object.entries(r.analyses).map(([k, v]) => [k, keepResult(`${k}${input.key}`, v as object)])) }
      : {}),
  }
}

// ------------------------------------------------------------------ cliques e campos
const text = (el: Element | null | undefined): string => {
  if (!el) return ''
  // Um cartão tem o nome em negrito e a explicação ao lado; só o nome interessa.
  const copy = (el.querySelector(':scope > b') ?? el).cloneNode(true) as Element
  copy.querySelectorAll('small, kbd, svg, input, select, .hint, .sr-only, [aria-hidden="true"]').forEach((x) => x.remove())
  return (copy.textContent ?? '').replace(/\s+/g, ' ').trim()
}
const labelOf = (el: Element): string =>
  (el.getAttribute('aria-label') || (el.matches('input, select, textarea') ? text((el as HTMLInputElement).labels?.[0]) : text(el)) || el.getAttribute('title') || '').slice(0, 120)

function placeOf(el: Element): string {
  const t = translator(useLangStore.getState().lang)
  const dialog = el.closest('[role="dialog"]')
  if (dialog) return text(dialog.querySelector('h2')) || t('janela', 'dialog')
  const menu = el.closest('[role="menu"]')
  if (menu) {
    const trigger = document.getElementById(menu.getAttribute('aria-labelledby') ?? '')
    return trigger ? `Menu ${labelOf(trigger)}` : (menu.getAttribute('aria-label') ?? 'Menu')
  }
  if (el.closest('.guide')) return t('Rodapé', 'Footer')
  if (el.closest('.tutorial')) return t('Tutorial guiado', 'Guided tutorial')
  if (!useProject.getState().project) return t('Tela inicial', 'Home screen')
  if (el.closest('.topbar')) return t('Barra superior', 'Top bar')
  const { view } = useUi.getState()
  return view === 'data' ? t('Dados', 'Data') : view === 'report' ? t('Relatório', 'Report') : t('Modelo', 'Model')
}

const CLICKABLE = 'button, a[href], [role="menuitem"], [role="menuitemradio"], [role="tab"], input[type="checkbox"], input[type="radio"]'
function onClick(e: MouseEvent) {
  const el = (e.target as Element | null)?.closest?.(CLICKABLE)
  if (!el || el.closest('[data-private]')) return
  const label = labelOf(el)
  if (!label) return
  const box = el instanceof HTMLInputElement ? (el.checked ? ` ${translator(useLangStore.getState().lang)('(marcado)', '(checked)')}` : ` ${translator(useLangStore.getState().lang)('(desmarcado)', '(unchecked)')}`) : ''
  recordLater({ kind: 'click', label: label + box, place: placeOf(el) })
}
function onChange(e: Event) {
  const el = e.target
  if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) || el.closest('[data-private]')) return
  if (el instanceof HTMLInputElement && ['checkbox', 'radio'].includes(el.type)) return
  const value =
    el instanceof HTMLSelectElement ? (el.selectedOptions[0]?.textContent ?? '')
    : el instanceof HTMLInputElement && el.type === 'file' ? [...(el.files ?? [])].map((f) => f.name).join(', ')
    // O código do console entra inteiro quando é executado.
    : el instanceof HTMLTextAreaElement ? `${el.value.slice(0, 60)}${el.value.length > 60 ? '…' : ''}`
    : el.value.slice(0, 200)
  recordLater({ kind: 'field', label: labelOf(el) || (el instanceof HTMLInputElement && el.type === 'file' ? translator(useLangStore.getState().lang)('Arquivo', 'File') : ''), value, place: placeOf(el) })
}

/** Observa o projeto e a página. Precisa começar depois de restaurar o último projeto. */
export function startRecorder(): () => void {
  let last: Project | null = useProject.getState().project
  const stop = useProject.subscribe(() => {
    const now = useProject.getState().project
    const before = last
    // Antes de gravar: a própria gravação chama esta função de novo.
    last = now
    if (!before || !now || before === now || before.id !== now.id) return
    const actions = diffProject(before, now)
    if (!actions.length) return
    const at = Date.now()
    useProject.getState().log(actions.map((a): Entry => ({ ...a, at, ...(travelling.via ? { via: travelling.via } : {}) })))
  })
  document.addEventListener('click', onClick, true)
  document.addEventListener('change', onChange, true)
  return () => {
    stop()
    document.removeEventListener('click', onClick, true)
    document.removeEventListener('change', onChange, true)
  }
}
