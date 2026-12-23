import { ReactFlowProvider } from '@xyflow/react'
import { Tooltip } from 'radix-ui'
import { useEffect } from 'react'
import { Dialogs } from './dialogs/Dialogs.tsx'
import { copySelection, pasteSelection, removeSelection } from './editor/actions.ts'
import { Canvas } from './editor/Canvas.tsx'
import { LeftPanel } from './editor/LeftPanel.tsx'
import { RightPanel } from './editor/RightPanel.tsx'
import { Toolbar } from './editor/Toolbar.tsx'
import { Tutorial } from './help/Tutorial.tsx'
import { translator, useLangStore } from './i18n.ts'
import { runEstimate } from './state/analysis.ts'
import { currentModel, redo, undo, useProject } from './state/project.ts'
import { useUi, type Tool } from './state/ui.ts'
import { exportProject } from './report/export.tsx'
import { Footer, JobBar, Toasts } from './ui/Footer.tsx'
import { MenuBar } from './ui/MenuBar.tsx'
import { DataView } from './views/DataView.tsx'
import { ReportView } from './views/ReportView.tsx'
import { Start } from './views/Start.tsx'

const TOOL_KEYS: Record<string, Tool> = { v: 'select', n: 'construct', c: 'connect', t: 'note' }

function onKey(e: KeyboardEvent) {
  const t = translator(useLangStore.getState().lang)
  const ui = useUi.getState()
  const { project } = useProject.getState()
  const key = e.key.toLowerCase()
  const mod = e.ctrlKey || e.metaKey
  if (e.key === 'F1') {
    e.preventDefault()
    ui.set({ dialog: { id: 'help', screen: project ? ui.view : 'start' } })
    return
  }
  if (!project) return
  if (mod && key === 's') {
    e.preventDefault()
    exportProject()
    return
  }
  const el = e.target as HTMLElement
  if (ui.dialog || el.closest('input, textarea, select, [contenteditable], [role="menu"], [role="dialog"]')) return
  if (mod && key === 'enter') {
    e.preventDefault()
    void runEstimate().then((ok) => ok && ui.set({ view: 'report', section: 'summary' }))
    return
  }
  if (mod && (key === 'z' || key === 'y')) {
    e.preventDefault()
    if (key === 'y' || e.shiftKey) redo()
    else undo()
    return
  }
  if (ui.view !== 'model') return
  if (mod) {
    // Texto selecionado na página continua indo para a área de transferência.
    if (key === 'c' && ui.selection.length && !getSelection()?.toString()) copySelection(t)
    else if (key === 'v' && ui.clipboard) pasteSelection(t)
    else if (key === 'a') {
      e.preventDefault()
      ui.set({ selection: currentModel()?.constructs.map((c) => c.id) ?? [] })
    }
    return
  }
  if (e.altKey) return
  if (e.key === 'Delete' || e.key === 'Backspace') removeSelection()
  else if (e.key === 'Escape') ui.set({ tool: 'select', connectFrom: null, selection: [] })
  else if (e.key === 'F2' && ui.selection.length === 1) {
    e.preventDefault()
    ui.set({ side: 'properties', focusName: Date.now() })
  } else if (TOOL_KEYS[key] && !e.shiftKey) ui.set({ tool: TOOL_KEYS[key], connectFrom: null })
}

export function App() {
  const open = useProject((s) => !!s.project)
  const view = useUi((s) => s.view)
  useEffect(() => {
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <Tooltip.Provider delayDuration={400}>
      <div className="app">
        <MenuBar />
        {!open ? <Start /> : (
          <>
            {view === 'data' ? <DataView /> : view === 'report' ? <ReportView /> : (
              <ReactFlowProvider>
                <Toolbar />
                <div className="workspace"><LeftPanel /><Canvas /><RightPanel /></div>
              </ReactFlowProvider>
            )}
            <JobBar />
            <Footer />
          </>
        )}
        <Dialogs />
        <Tutorial />
        <Toasts />
      </div>
    </Tooltip.Provider>
  )
}
