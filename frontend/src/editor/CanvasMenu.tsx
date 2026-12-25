import { ContextMenu } from 'radix-ui'
import { useState, type MouseEvent, type ReactElement } from 'react'
import { useT } from '../i18n.ts'
import { dimensionOwners, type Side } from '../model/types.ts'
import { useModel, useProject } from '../state/project.ts'
import { useUi } from '../state/ui.ts'
import { useConnectFeedback } from './Canvas.tsx'
import { organize, pasteSelection, removeSelection } from './actions.ts'

/** Botão direito: as mesmas ações do painel, no ponto em que o usuário está. */
export function CanvasMenu({ children }: { children: ReactElement }) {
  const { t } = useT()
  const model = useModel()!
  const { updateConstruct, moderate, remove } = useProject()
  const { set, clipboard } = useUi()
  const feedback = useConnectFeedback()
  const [target, setTarget] = useState<string | null>(null)

  const locate = (e: MouseEvent) => {
    const el = (e.target as Element).closest('.react-flow__node, .react-flow__edge')
    const id = el?.getAttribute('data-id') ?? null
    setTarget(id)
    if (id && !useUi.getState().selection.includes(id)) set({ selection: [id] })
  }
  const c = model.constructs.find((x) => x.id === target)
  const p = model.paths.find((x) => x.id === target)
  const owner = dimensionOwners(model)
  const sides: [Side, string][] = [
    ['left', t('À esquerda', 'Left')], ['right', t('À direita', 'Right')], ['top', t('Em cima', 'Above')], ['bottom', t('Embaixo', 'Below')],
  ]
  const free = p
    ? model.constructs.filter((x) => !owner.has(x.id) && x.id !== p.source && x.id !== p.target && !model.moderations.some((m) => m.path === p.id && m.moderator === x.id))
    : []

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild onContextMenu={locate}>{children}</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content className="menu" aria-labelledby={undefined} aria-label={t('Menu do desenho', 'Drawing menu')}>
          {c ? (
            <>
              <ContextMenu.Item className="menu-item" onSelect={() => updateConstruct(c.id, { mode: c.mode === 'A' ? 'B' : 'A' })}>
                {c.mode === 'A' ? t('Tornar formativo', 'Make formative') : t('Tornar reflexivo', 'Make reflective')}
                <small>{t('Inverte o modelo de mensuração', 'Inverts the measurement model')}</small>
              </ContextMenu.Item>
              {c.dimensions ? null : <ContextMenu.Sub>
                <ContextMenu.SubTrigger className="menu-item">{t('Posição dos indicadores', 'Indicator position')}<span aria-hidden="true">›</span></ContextMenu.SubTrigger>
                <ContextMenu.Portal>
                  <ContextMenu.SubContent className="menu">
                    {sides.map(([s, label]) => (
                      <ContextMenu.Item key={s} className="menu-item" onSelect={() => updateConstruct(c.id, { side: s, collapsed: false })}>{label}</ContextMenu.Item>
                    ))}
                  </ContextMenu.SubContent>
                </ContextMenu.Portal>
              </ContextMenu.Sub>}
              {c.dimensions ? null : <ContextMenu.Item className="menu-item" onSelect={() => updateConstruct(c.id, { collapsed: !c.collapsed })}>
                {c.collapsed ? t('Mostrar indicadores', 'Show indicators') : t('Ocultar indicadores', 'Hide indicators')}
              </ContextMenu.Item>}
              <ContextMenu.Item className="menu-item" onSelect={() => set({ selection: [c.id], side: 'properties', focusName: Date.now() })}>
                {t('Renomear', 'Rename')}<kbd>F2</kbd>
              </ContextMenu.Item>
            </>
          ) : null}
          {p ? (
            <ContextMenu.Sub>
              <ContextMenu.SubTrigger className="menu-item" disabled={!free.length}>{t('Adicionar moderador', 'Add moderator')}<span aria-hidden="true">›</span></ContextMenu.SubTrigger>
              <ContextMenu.Portal>
                <ContextMenu.SubContent className="menu">
                  {free.map((x) => (
                    <ContextMenu.Item key={x.id} className="menu-item" onSelect={() => feedback(moderate(p.id, x.id))}>{x.name}</ContextMenu.Item>
                  ))}
                </ContextMenu.SubContent>
              </ContextMenu.Portal>
            </ContextMenu.Sub>
          ) : null}
          {target ? (
            <>
              <ContextMenu.Separator className="menu-line" />
              <ContextMenu.Item className="menu-item danger" onSelect={() => (useUi.getState().selection.length ? removeSelection() : remove([target]))}>
                {t('Excluir', 'Delete')}<kbd>Del</kbd>
              </ContextMenu.Item>
            </>
          ) : (
            <>
              <ContextMenu.Item className="menu-item" onSelect={() => set({ dialog: { id: 'fromData' } })}>{t('Montar a partir dos dados…', 'Build from the data…')}</ContextMenu.Item>
              <ContextMenu.Item className="menu-item" onSelect={() => void organize()}>{t('Organizar automaticamente', 'Arrange automatically')}</ContextMenu.Item>
              <ContextMenu.Item className="menu-item" disabled={!clipboard} onSelect={() => pasteSelection(t)}>{t('Colar', 'Paste')}<kbd>Ctrl V</kbd></ContextMenu.Item>
            </>
          )}
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
