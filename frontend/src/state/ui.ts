import { create } from 'zustand'
import { z } from 'zod'
import type { AnalysisId } from '../analyses/compute.ts'
import type { DataAnalysisId } from '../stats/compute.ts'
import type { Construct, Path } from '../model/types.ts'

export type View = Screen['view']
export type Tool = 'select' | 'construct' | 'connect' | 'note'
export type DialogId =
  | { id: 'import' }
  | { id: 'prepare'; task?: 'reverse' | 'combine' | 'values' | 'fill' | 'cases' | 'labels' | 'scores' }
  | { id: 'model-text' }
  | { id: 'figure' }
  | { id: 'versions' }
  | { id: 'projects' }
  | { id: 'examples' }
  | { id: 'settings' }
  | { id: 'bootstrap' }
  | { id: 'predict' }
  | { id: 'analysis'; analysis: AnalysisId }
  | { id: 'more' }
  | { id: 'data-more' }
  /** `run`: uma análise já feita, para mudar as opções. */
  | { id: 'data-analysis'; analysis: DataAnalysisId; run?: string }
  | { id: 'sample' }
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
  | { id: 'steps' }

/** O que volta igual depois de recarregar a página ou de importar o projeto. */
export const screenSchema = z.object({
  view: z.enum(['data', 'model', 'report']),
  /** Etapa Calcular aberta pelo rodapé; é a mesma tela do modelo. */
  calculate: z.boolean(),
  section: z.string(),
  dataTab: z.enum(['stats', 'rows']),
  side: z.enum(['properties', 'hypotheses']),
  /** O que mostrar nas setas e dentro das elipses. */
  edgeLabel: z.enum(['coef', 'coefP', 't', 'p', 'f2', 'none']),
  nodeLabel: z.enum(['r2', 'r2adj', 'ave', 'rhoC', 'alpha', 'none']),
  itemLabel: z.enum(['auto', 'loading', 'weight', 'none']),
  tutorial: z.number().nullable(),
})
export type Screen = z.infer<typeof screenSchema>
export type EdgeLabel = Screen['edgeLabel']
export type NodeLabel = Screen['nodeLabel']
export type ItemLabel = Screen['itemLabel']

export interface Toast {
  id: number
  kind: 'info' | 'error' | 'ok'
  text: string
  /** Um botão no aviso, como Desfazer. */
  action?: { label: string; run(): void }
}

interface UiState extends Screen {
  tool: Tool
  selection: string[]
  /** Primeiro clique da ferramenta Conectar. */
  connectFrom: string | null
  dialog: DialogId | null
  clipboard: { constructs: Construct[]; paths: Path[] } | null
  toasts: Toast[]
  focusName: number
  set(p: Partial<Omit<UiState, 'set' | 'toast' | 'dismiss'>>): void
  toast(text: string, kind?: Toast['kind'], action?: Toast['action']): void
  dismiss(id: number): void
}

export const firstScreen: Screen = {
  view: 'model', calculate: false, section: 'summary', dataTab: 'stats', side: 'properties',
  edgeLabel: 'coef', nodeLabel: 'r2', itemLabel: 'auto', tutorial: null,
}

let toastId = 0
export const useUi = create<UiState>((set) => ({
  ...firstScreen,
  tool: 'select',
  selection: [],
  connectFrom: null,
  dialog: null,
  clipboard: null,
  toasts: [],
  focusName: 0,
  // Ir para outra tela sai da etapa Calcular, salvo quando é ela que se pede.
  set: (p) => set(p.view ? { calculate: false, ...p } : p),
  toast: (text, kind = 'info', action) => {
    const id = ++toastId
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, kind, text, ...(action ? { action } : {}) }] }))
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), kind === 'error' || action ? 9000 : 5000)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
}))

export function currentScreen(): Screen {
  const s = useUi.getState()
  return Object.fromEntries(Object.keys(firstScreen).map((k) => [k, s[k as keyof Screen]])) as unknown as Screen
}
