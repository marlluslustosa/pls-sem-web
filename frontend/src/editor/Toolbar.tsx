import {
  AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignHorizontalSpaceAround, AlignStartHorizontal,
  AlignStartVertical, AlignVerticalSpaceAround, ChevronDown, Circle, MousePointer2, MoveUpRight, Network, Redo2, StickyNote, Undo2,
} from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import type { ReactNode } from 'react'
import { useStore } from 'zustand'
import { useT } from '../i18n.ts'
import type { AlignKind } from '../model/layout.ts'
import { redo, undo, useModel, useProject } from '../state/project.ts'
import { useUi, type Tool } from '../state/ui.ts'
import { CalculateButton } from '../ui/CalculateButton.tsx'
import { Tip } from '../ui/Tip.tsx'
import { alignSelection, organize } from './actions.ts'

export function Toolbar() {
  const { t } = useT()
  const { tool, set, selection } = useUi()
  const model = useModel()!
  const past = useStore(useProject.temporal, (s) => s.pastStates.length)
  const future = useStore(useProject.temporal, (s) => s.futureStates.length)
  const count = model.constructs.filter((c) => selection.includes(c.id)).length
  const tools: [Tool, ReactNode, string, string][] = [
    ['select', <MousePointer2 key="i" />, t('Selecionar', 'Select'), 'V'],
    ['construct', <Circle key="i" />, t('Constructo', 'Construct'), 'N'],
    ['connect', <MoveUpRight key="i" />, t('Conectar', 'Connect'), 'C'],
    ['note', <StickyNote key="i" />, t('Nota', 'Note'), 'T'],
  ]
  const aligns: [AlignKind, ReactNode, string][] = [
    ['left', <AlignStartVertical key="i" />, t('Alinhar à esquerda', 'Align left')],
    ['centerX', <AlignCenterVertical key="i" />, t('Centralizar na horizontal', 'Center horizontally')],
    ['right', <AlignEndVertical key="i" />, t('Alinhar à direita', 'Align right')],
    ['top', <AlignStartHorizontal key="i" />, t('Alinhar em cima', 'Align top')],
    ['centerY', <AlignCenterHorizontal key="i" />, t('Centralizar na vertical', 'Center vertically')],
    ['bottom', <AlignEndHorizontal key="i" />, t('Alinhar embaixo', 'Align bottom')],
    ['spreadX', <AlignHorizontalSpaceAround key="i" />, t('Distribuir na horizontal', 'Distribute horizontally')],
    ['spreadY', <AlignVerticalSpaceAround key="i" />, t('Distribuir na vertical', 'Distribute vertically')],
  ]
  return (
    <div className="toolbar" role="toolbar" aria-label={t('Ferramentas de desenho', 'Drawing tools')}>
      <div className="tool-group" data-tour="tools">
        {tools.map(([id, icon, label, key]) => (
          <Tip key={id} text={`${label} (${key})`}>
            <button className="tool" aria-pressed={tool === id} onClick={() => set({ tool: id, connectFrom: null })} data-tour={`tool-${id}`}>
              {icon}<span>{label}</span>
            </button>
          </Tip>
        ))}
      </div>
      <div className="tool-group">
        <Tip text={t('Desfazer (Ctrl+Z)', 'Undo (Ctrl+Z)')}>
          <button className="tool icon" onClick={undo} disabled={!past} aria-label={t('Desfazer', 'Undo')}><Undo2 /></button>
        </Tip>
        <Tip text={t('Refazer (Ctrl+Y)', 'Redo (Ctrl+Y)')}>
          <button className="tool icon" onClick={redo} disabled={!future} aria-label={t('Refazer', 'Redo')}><Redo2 /></button>
        </Tip>
      </div>
      <div className="tool-group">
        <DropdownMenu.Root>
          <DropdownMenu.Trigger className="tool" disabled={count < 2}
            title={count < 2 ? t('Selecione dois ou mais constructos', 'Select two or more constructs') : undefined}>
            <AlignStartVertical /><span>{t('Alinhar', 'Align')}</span><ChevronDown className="caret" />
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className="menu" align="start">
              {aligns.map(([k, icon, label]) => (
                <DropdownMenu.Item key={k} className="menu-item" onSelect={() => alignSelection(k)}><span className="menu-icon">{icon}</span>{label}</DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
        <Tip text={t('Organizar automaticamente', 'Arrange automatically')}>
          <button className="tool" onClick={() => void organize()} disabled={!model.constructs.length}><Network /><span>{t('Organizar', 'Arrange')}</span></button>
        </Tip>
      </div>
      <span className="spacer" />
      <CalculateButton />
    </div>
  )
}
