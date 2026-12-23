import { CopyPlus, FilePlus2, Pencil, Search, Table2, Trash2, Waypoints } from 'lucide-react'
import { useMemo, useRef, useState, type DragEvent, type MouseEvent } from 'react'
import { useT } from '../i18n.ts'
import { suggestName } from '../model/suggest.ts'
import { emptyModel } from '../model/types.ts'
import { useModel, useProject } from '../state/project.ts'
import { useUi } from '../state/ui.ts'
import { Tip } from '../ui/Tip.tsx'
import { ITEM_MIME } from './Canvas.tsx'

export function LeftPanel() {
  return (
    <aside className="panel left">
      <ProjectTree />
      <Indicators />
    </aside>
  )
}

function ProjectTree() {
  const { t } = useT()
  const { project, selectModel, addModel, duplicateModel, renameModel, deleteModel, renameProject } = useProject()
  const { set } = useUi()
  const [editing, setEditing] = useState<string | null>(null)
  const p = project!
  const nameField = (value: string, save: (v: string) => void) => (
    <input
      className="inline-edit" defaultValue={value} autoFocus onFocus={(e) => e.target.select()} aria-label={t('Nome', 'Name')}
      onBlur={(e) => { if (e.target.value.trim()) save(e.target.value.trim()); setEditing(null) }}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setEditing(null) }}
    />
  )
  const next = (base: string) => {
    let name = base
    for (let i = 2; p.models.some((m) => m.name === name); i++) name = `${base} ${i}`
    return name
  }
  return (
    <section className="tree">
      <header>
        {editing === 'project' ? nameField(p.name, renameProject) : (
          <h2 onDoubleClick={() => setEditing('project')} title={t('Duplo clique para renomear', 'Double-click to rename')}>{p.name}</h2>
        )}
        <Tip text={t('Novo modelo', 'New model')}>
          <button className="tool icon small" aria-label={t('Novo modelo', 'New model')} onClick={() => addModel(emptyModel(next(t('Modelo', 'Model'))))}><FilePlus2 /></button>
        </Tip>
      </header>
      <ul>
        {p.models.map((m) => (
          <li key={m.id} className={m.id === p.activeModel ? 'is-active' : ''}>
            {editing === m.id ? nameField(m.name, (v) => renameModel(m.id, v)) : (
              <button className="tree-item" onClick={() => { selectModel(m.id); set({ selection: [], view: 'model' }) }} onDoubleClick={() => setEditing(m.id)}>
                <Waypoints />{m.name}
              </button>
            )}
            {m.id === p.activeModel && editing !== m.id ? (
              <span className="row-actions">
                <Tip text={t('Renomear', 'Rename')}><button className="tool icon small" aria-label={t('Renomear modelo', 'Rename model')} onClick={() => setEditing(m.id)}><Pencil /></button></Tip>
                <Tip text={t('Duplicar', 'Duplicate')}><button className="tool icon small" aria-label={t('Duplicar modelo', 'Duplicate model')} onClick={() => duplicateModel(m.id, next(`${m.name} ${t('(cópia)', '(copy)')}`))}><CopyPlus /></button></Tip>
                {p.models.length > 1 ? (
                  <Tip text={t('Excluir (Ctrl+Z desfaz)', 'Delete (Ctrl+Z undoes)')}><button className="tool icon small" aria-label={t('Excluir modelo', 'Delete model')} onClick={() => { deleteModel(m.id); set({ selection: [] }) }}><Trash2 /></button></Tip>
                ) : null}
              </span>
            ) : null}
          </li>
        ))}
        <li>
          <button className="tree-item" onClick={() => set(p.dataset ? { view: 'data' } : { dialog: { id: 'import' } })}>
            <Table2 />
            {p.dataset ? <><span className="tree-name">{p.dataset.name}</span> <small>n = {p.dataset.rows}</small></> : t('Importar dados…', 'Import data…')}
          </button>
        </li>
      </ul>
    </section>
  )
}

function Indicators() {
  const { t } = useT()
  const dataset = useProject((s) => s.project!.dataset)
  const model = useModel()!
  const set = useUi((s) => s.set)
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const anchor = useRef<string | null>(null)
  const owner = useMemo(() => new Map(model.constructs.flatMap((c) => c.items.map((i) => [i, c.name] as const))), [model])
  const columns = useMemo(
    () => (dataset?.columns ?? []).filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase())),
    [dataset, query],
  )
  if (!dataset) return null
  const usable = columns.filter((c) => c.kind === 'number').map((c) => c.name)
  const chosen = picked.filter((i) => dataset.columns.some((c) => c.name === i))

  const click = (e: MouseEvent, name: string) => {
    if (e.shiftKey && anchor.current && usable.includes(anchor.current)) {
      const [a, b] = [usable.indexOf(anchor.current), usable.indexOf(name)].sort((x, y) => x - y)
      setPicked([...new Set([...(e.ctrlKey || e.metaKey ? chosen : []), ...usable.slice(a, b + 1)])])
      return
    }
    anchor.current = name
    if (e.ctrlKey || e.metaKey) setPicked(chosen.includes(name) ? chosen.filter((x) => x !== name) : [...chosen, name])
    else setPicked(chosen.length === 1 && chosen[0] === name ? [] : [name])
  }
  const start = (e: DragEvent, name: string) => {
    const items = chosen.includes(name) ? usable.filter((i) => chosen.includes(i)) : [name]
    if (!chosen.includes(name)) setPicked([name])
    e.dataTransfer.setData(ITEM_MIME, JSON.stringify(items))
    e.dataTransfer.effectAllowed = 'move'
    const ghost = document.createElement('div')
    ghost.className = 'drag-ghost'
    ghost.textContent = items.length > 1 ? `${suggestName(items) || items[0]} · ${items.length}` : name
    document.body.append(ghost)
    e.dataTransfer.setDragImage(ghost, -8, -8)
    setTimeout(() => ghost.remove())
  }
  return (
    <section className="indicators" data-tour="indicators">
      <header>
        <h2>{t('Indicadores', 'Indicators')}</h2>
        <small>{owner.size}/{dataset.columns.filter((c) => c.kind === 'number').length} {t('em uso', 'in use')}</small>
      </header>
      <label className="search">
        <Search aria-hidden="true" />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Buscar indicador', 'Find indicator')} aria-label={t('Buscar indicador', 'Find indicator')} />
      </label>
      <ul>
        {columns.map((c) => (
          <li key={c.name}>
            <button
              className="indicator" draggable={c.kind === 'number'} disabled={c.kind === 'text'} aria-pressed={chosen.includes(c.name)}
              onClick={(e) => click(e, c.name)} onDragStart={(e) => start(e, c.name)} data-item={c.name}
              title={c.kind === 'text' ? t('Coluna de texto: não pode ser indicador', 'Text column: cannot be an indicator') : undefined}
            >
              <span>{c.name}</span>
              <small>{c.kind === 'text' ? t('texto', 'text') : (owner.get(c.name) ?? '')}</small>
            </button>
          </li>
        ))}
      </ul>
      <footer>
        {chosen.length ? (
          <button
            className="button block"
            onClick={() => {
              const right = Math.max(0, ...model.constructs.map((c) => c.x))
              set({ dialog: { id: 'newConstruct', items: usable.filter((i) => chosen.includes(i)), x: model.constructs.length ? right + 260 : 0, y: 0 } })
              setPicked([])
            }}
          >
            {t(`Criar constructo com ${chosen.length}`, `Create construct with ${chosen.length}`)}
          </button>
        ) : (
          <p>{t('Clique para selecionar. Ctrl ou Shift selecionam vários. Arraste para a tela.', 'Click to select. Ctrl or Shift selects several. Drag to the canvas.')}</p>
        )}
      </footer>
    </section>
  )
}
