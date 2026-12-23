import { create } from 'zustand'
import type { Construct, Path } from '../model/types.ts'

export type View = 'data' | 'model' | 'report'
export type Tool = 'select' | 'construct' | 'connect' | 'note'
export type DialogId =
  | { id: 'import' }
  | { id: 'projects' }
  | { id: 'examples' }
  | { id: 'settings' }
  | { id: 'bootstrap' }
  | { id: 'predict' }
  | { id: 'fromData' }
  | { id: 'newConstruct'; items: string[]; x: number; y: number }
  | { id: 'help'; screen: string }
  | { id: 'videos' }
  | { id: 'smartpls' }
  | { id: 'shortcuts' }
  | { id: 'rcode' }
  | { id: 'console' }
  | { id: 'verify' }
  | { id: 'local' }
  | { id: 'about' }

/** O que mostrar nas setas e dentro das elipses. */
export type EdgeLabel = 'coef' | 'coefP' | 't' | 'p' | 'f2' | 'none'
export type NodeLabel = 'r2' | 'r2adj' | 'ave' | 'rhoC' | 'alpha' | 'none'
export type ItemLabel = 'auto' | 'loading' | 'weight' | 'none'

export interface Toast {
  id: number
  kind: 'info' | 'error' | 'ok'
  text: string
}

interface UiState {
  view: View
  tool: Tool
  selection: string[]
  /** Primeiro clique da ferramenta Conectar. */
  connectFrom: string | null
  side: 'properties' | 'hypotheses'
  dialog: DialogId | null
  section: string
  edgeLabel: EdgeLabel
  nodeLabel: NodeLabel
  itemLabel: ItemLabel
  clipboard: { constructs: Construct[]; paths: Path[] } | null
  toasts: Toast[]
  tutorial: number | null
  focusName: number
  set(p: Partial<Omit<UiState, 'set' | 'toast' | 'dismiss'>>): void
  toast(text: string, kind?: Toast['kind']): void
  dismiss(id: number): void
}

let toastId = 0
export const useUi = create<UiState>((set) => ({
  view: 'model',
  tool: 'select',
  selection: [],
  connectFrom: null,
  side: 'properties',
  dialog: null,
  section: 'summary',
  edgeLabel: 'coef',
  nodeLabel: 'r2',
  itemLabel: 'auto',
  clipboard: null,
  toasts: [],
  tutorial: null,
  focusName: 0,
  set: (p) => set(p),
  toast: (text, kind = 'info') => {
    const id = ++toastId
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, kind, text }] }))
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), kind === 'error' ? 9000 : 5000)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
}))
