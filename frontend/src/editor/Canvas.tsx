import {
  Background, BackgroundVariant, ConnectionMode, Controls, Handle, Panel, Position, ReactFlow, SelectionMode,
  useConnection, useInternalNode, useReactFlow, useUpdateNodeInternals, ViewportPortal,
  type ConnectionLineComponentProps, type Edge, type EdgeProps, type Node, type NodeProps, type OnConnectEnd,
  type OnEdgesChange, type OnNodesChange,
} from '@xyflow/react'
import '@xyflow/react/style.css'
import { useEffect, useMemo, useState, type DragEvent } from 'react'
import { useT } from '../i18n.ts'
import {
  along, bounds, dimensionSegment, distanceToSegment, ellipseSize, insideEllipse, labelStops, moderationStop, noteSize, onEllipse, pathSegment,
  type Point,
} from '../model/geometry.ts'
import type { Construct, Model, Note } from '../model/types.ts'
import { validate } from '../model/validate.ts'
import { useResults } from '../state/analysis.ts'
import { currentModel, useModel, useProject, type ConnectError } from '../state/project.ts'
import { useUi } from '../state/ui.ts'
import { ink } from '../ui/palette.ts'
import { CanvasMenu } from './CanvasMenu.tsx'
import { constructById, diagramLabels } from './labels.ts'
import { Arrow, ConstructShape, DimensionShape, ModerationShape, PathShape } from './shapes.tsx'

type ConstructData = { c: Construct; inner: string; items: string[]; invalid: boolean }
type ConstructNodeT = Node<ConstructData, 'construct'>
type NoteNodeT = Node<{ note: Note }, 'note'>
type AnyNode = ConstructNodeT | NoteNodeT
type PathEdgeT = Edge<{ label: string; weak: boolean; stop: number }, 'path'>
type ModerationEdgeT = Edge<{ iv: string; stop: number; label: string }, 'moderation'>
type DimensionEdgeT = Edge<{ label: string }, 'dimension'>
type AnyEdge = PathEdgeT | ModerationEdgeT | DimensionEdgeT

export const ITEM_MIME = 'application/x-plsweb-items'

function ConstructNode({ data, selected }: NodeProps<ConstructNodeT>) {
  const { c, inner, items, invalid } = data
  const tool = useUi((s) => s.tool)
  const connectFrom = useUi((s) => s.connectFrom)
  const over = useConnection((s) => s.inProgress && s.fromNode.id !== c.id && insideEllipse(c, s.to))
  const b = bounds(c)
  const { rx, ry } = ellipseSize(c.name)
  const [ex, ey] = [c.x - b.x, c.y - b.y]
  const connecting = tool === 'connect'
  const measure = useUpdateNodeInternals()
  // O React Flow guarda onde estão as alças; sem avisar da troca, a ligação não começa.
  useEffect(() => measure(c.id), [measure, c.id, connecting, ex, ey, rx])
  const spots: [Position, number, number][] = [
    [Position.Top, ex, ey - ry], [Position.Right, ex + rx, ey], [Position.Bottom, ex, ey + ry], [Position.Left, ex - rx, ey],
  ]
  return (
    <div className={`construct ${selected ? 'is-selected' : ''} ${over || connectFrom === c.id ? 'is-target' : ''}`}>
      <svg width={b.w} height={b.h} viewBox={`${b.x} ${b.y} ${b.w} ${b.h}`} overflow="visible" aria-hidden="true">
        <ellipse className="construct-ring" cx={c.x} cy={c.y} rx={rx + 5} ry={ry + 5} />
        <ConstructShape c={c} inner={inner} itemLabels={items} invalid={invalid} />
      </svg>
      {connecting ? (
        <Handle
          type="source" id="body" position={Position.Right} className="handle-body"
          style={{ left: ex - rx, top: ey - ry, width: rx * 2, height: ry * 2 }}
        />
      ) : (
        spots.map(([p, x, y]) => (
          <Handle key={p} type="source" id={p} position={p} className="handle-dot" style={{ left: x, top: y }} />
        ))
      )}
    </div>
  )
}

function NoteNode({ data, id, selected }: NodeProps<NoteNodeT>) {
  const { t } = useT()
  const setNote = useProject((s) => s.setNote)
  const [text, setText] = useState(data.note.text)
  const [seen, setSeen] = useState(data.note.text)
  // Desfazer muda a nota por fora; o campo acompanha.
  if (seen !== data.note.text) {
    setSeen(data.note.text)
    setText(data.note.text)
  }
  return (
    <textarea
      className={`note ${selected ? 'is-selected nodrag' : ''}`} value={text} aria-label={t('Nota', 'Note')}
      placeholder={t('Escreva a nota…', 'Write a note…')}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => text !== data.note.text && setNote(id, text)}
      onKeyDown={(e) => e.stopPropagation()}
    />
  )
}

/** Constructo na posição em que está agora, inclusive no meio de um arraste. */
function useLive(id: string): Construct | null {
  const n = useInternalNode(id)
  if (!n || n.type !== 'construct') return null
  const c = (n.data as ConstructData).c
  const b = bounds(c)
  return { ...c, x: n.internals.positionAbsolute.x + (c.x - b.x), y: n.internals.positionAbsolute.y + (c.y - b.y) }
}

const hitPath = (s: { from: Point; to: Point }) => `M${s.from.x},${s.from.y}L${s.to.x},${s.to.y}`

function PathEdge({ source, target, data, selected }: EdgeProps<PathEdgeT>) {
  const a = useLive(source)
  const b = useLive(target)
  if (!a || !b || !data) return null
  const seg = pathSegment(a, b)
  return (
    <>
      <PathShape seg={seg} label={data.label} labelAt={data.stop} weak={data.weak} selected={selected} />
      <path d={hitPath(seg)} className="react-flow__edge-interaction" strokeOpacity={0} strokeWidth={16} fill="none" />
    </>
  )
}

function ModerationEdge({ source, target, data, selected }: EdgeProps<ModerationEdgeT>) {
  const m = useLive(source)
  const iv = useLive(data?.iv ?? '')
  const dv = useLive(target)
  if (!m || !iv || !dv || !data) return null
  const tip = along(pathSegment(iv, dv), data.stop)
  const seg = { from: onEllipse(m, tip), to: tip }
  return (
    <>
      <ModerationShape seg={seg} label={data.label} selected={selected} />
      <path d={hitPath(seg)} className="react-flow__edge-interaction" strokeOpacity={0} strokeWidth={16} fill="none" />
    </>
  )
}

function DimensionEdge({ source, target, data }: EdgeProps<DimensionEdgeT>) {
  const higher = useLive(source)
  const dimension = useLive(target)
  if (!higher || !dimension) return null
  return <DimensionShape seg={dimensionSegment(higher, dimension)} label={data?.label} />
}

function ConnectionLine({ fromNode, toX, toY }: ConnectionLineComponentProps<AnyNode>) {
  if (fromNode.type !== 'construct') return null
  const to = { x: toX, y: toY }
  return <Arrow seg={{ from: onEllipse((fromNode.data as ConstructData).c, to), to }} color={ink} width={1.6} />
}

const nodeTypes = { construct: ConstructNode, note: NoteNode }
const edgeTypes = { path: PathEdge, moderation: ModerationEdge, dimension: DimensionEdge }

const SNAP = 6

export function useConnectFeedback() {
  const { t } = useT()
  const toast = useUi((s) => s.toast)
  return (e: ConnectError | null) => {
    if (e === 'cycle')
      toast(t('Este caminho criaria um ciclo. O PLS-SEM exige modelos sem ciclos.', 'This path would create a cycle. PLS-SEM requires models without cycles.'), 'error')
    else if (e === 'dimension')
      toast(t('Um dos dois é dimensão de outro constructo. Ligue o caminho ao constructo de ordem superior.', 'One of them is a dimension of another construct. Link the path to the higher-order construct.'), 'error')
    else if (e === 'duplicate') toast(t('Essa ligação já existe.', 'That link already exists.'))
  }
}

export function Canvas() {
  const { t, lang } = useT()
  const model = useModel()!
  const dataset = useProject((s) => s.project!.dataset)
  const { place, connect, moderate, addNote, addItems } = useProject()
  const ui = useUi()
  const results = useResults()
  const flow = useReactFlow<AnyNode, AnyEdge>()
  const feedback = useConnectFeedback()
  const [drag, setDrag] = useState<Map<string, Point>>(new Map())
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({})

  const labels = useMemo(
    () => diagramLabels(results, { edge: ui.edgeLabel, node: ui.nodeLabel, item: ui.itemLabel }, lang),
    [results, ui.edgeLabel, ui.nodeLabel, ui.itemLabel, lang],
  )
  const settings = useProject((s) => s.project!.settings)
  const invalid = useMemo(
    () => new Set(validate(model, dataset, t, settings).filter((i) => i.level === 'error').map((i) => i.target)),
    [model, dataset, t, settings],
  )

  const nodes = useMemo((): AnyNode[] => {
    const picked = new Set(ui.selection)
    return [
      ...model.constructs.map((base): ConstructNodeT => {
        const c = { ...base, ...drag.get(base.id) }
        const b = bounds(c)
        return {
          id: c.id, type: 'construct', position: { x: b.x, y: b.y }, width: b.w, height: b.h,
          measured: { width: b.w, height: b.h }, selected: picked.has(c.id),
          ariaLabel: `${t('Constructo', 'Construct')} ${c.name}`,
          data: { c, inner: labels.node(base), items: labels.items(base), invalid: invalid.has(c.id) },
        }
      }),
      ...model.notes.map((base): NoteNodeT => {
        const note = { ...base, ...drag.get(base.id) }
        const { w, h } = noteSize(note.text)
        return {
          id: note.id, type: 'note', position: { x: note.x, y: note.y }, width: w, height: h,
          measured: { width: w, height: h }, selected: picked.has(note.id), data: { note },
        }
      }),
    ]
  }, [model, drag, ui.selection, labels, invalid, t])

  const stops = useMemo(
    () => labelStops({ ...model, constructs: model.constructs.map((c) => ({ ...c, ...drag.get(c.id) })) }),
    [model, drag],
  )

  const edges = useMemo((): AnyEdge[] => {
    const picked = new Set(ui.selection)
    const { input } = results
    const seen = new Map<string, number>()
    return [
      ...model.constructs.flatMap((c) => (c.dimensions ?? []).map((d, i): DimensionEdgeT => ({
        id: `${c.id}>${d}`, type: 'dimension', source: c.id, target: d, selectable: false, focusable: false, data: { label: labels.dimensions(c)[i] ?? '' },
      }))),
      ...model.paths.map((p): PathEdgeT => {
        const l = labels.edge(input?.pathPair[p.id])
        return {
          id: p.id, type: 'path', source: p.source, target: p.target, selected: picked.has(p.id),
          data: { label: l.text, weak: l.weak, stop: stops.get(p.id) ?? 0.5 },
        }
      }),
      ...model.moderations.flatMap((m): ModerationEdgeT[] => {
        const p = model.paths.find((q) => q.id === m.path)
        if (!p) return []
        const k = seen.get(p.id) ?? 0
        seen.set(p.id, k + 1)
        return [{
          id: m.id, type: 'moderation', source: m.moderator, target: p.target, selected: picked.has(m.id),
          data: { iv: p.source, stop: moderationStop(k), label: labels.edge(input?.moderationPair[m.id]).text },
        }]
      }),
    ]
  }, [model, ui.selection, labels, results, stops])

  const modelId = model.id
  useEffect(() => {
    const id = setTimeout(() => void flow.fitView({ padding: 48, maxZoom: 1.1 }), 30)
    return () => clearTimeout(id)
  }, [modelId, flow])

  /** Guias magnéticas: alinha o centro ao de outro constructo próximo. */
  const snap = (id: string, p: Point): { p: Point; guides: { x?: number; y?: number } } => {
    const out = { ...p }
    const g: { x?: number; y?: number } = {}
    for (const o of model.constructs) {
      if (o.id === id) continue
      if (g.x === undefined && Math.abs(o.x - p.x) < SNAP) g.x = out.x = o.x
      if (g.y === undefined && Math.abs(o.y - p.y) < SNAP) g.y = out.y = o.y
    }
    return { p: out, guides: g }
  }

  const toCenter = (id: string, corner: Point): Point => {
    const c = model.constructs.find((x) => x.id === id)
    if (!c) return corner
    const b = bounds(c)
    return { x: corner.x + (c.x - b.x), y: corner.y + (c.y - b.y) }
  }

  const onNodesChange: OnNodesChange<AnyNode> = (changes) => {
    const picks = changes.getByType('select')
    if (picks.length) pick(picks)
    const moves = changes.getByType('position')
    if (!moves.length) return
    const next = new Map(drag)
    const alone = moves.length === 1 && model.constructs.some((c) => c.id === moves[0].id)
    let g = {}
    for (const m of moves) {
      if (!m.position) continue
      const center = toCenter(m.id, m.position)
      if (alone && m.dragging) {
        const s = snap(m.id, center)
        next.set(m.id, s.p)
        g = s.guides
      } else if (m.dragging || !next.has(m.id)) next.set(m.id, center)
    }
    if (moves.some((m) => m.dragging)) {
      setDrag(next)
      setGuides(g)
      return
    }
    // Um único passo no histórico por arraste, não um por pixel.
    const moved = (list: { id: string; x: number; y: number }[]) =>
      new Map(
        list.flatMap((c) => {
          const p = next.get(c.id)
          return p && (p.x !== c.x || p.y !== c.y) ? [[c.id, { x: Math.round(p.x), y: Math.round(p.y) }] as const] : []
        }),
      )
    const cs = moved(model.constructs)
    const ns = moved(model.notes)
    if (cs.size || ns.size) place(cs, ns)
    setDrag(new Map())
    setGuides({})
  }

  const pick = (changes: { id: string; selected: boolean }[]) => {
    const now = new Set(useUi.getState().selection)
    for (const c of changes) {
      if (c.selected) now.add(c.id)
      else now.delete(c.id)
    }
    ui.set({ selection: [...now] })
  }
  const onEdgesChange: OnEdgesChange<AnyEdge> = (changes) => {
    const picks = changes.getByType('select')
    if (picks.length) pick(picks)
  }

  /** Liga a um constructo ou, se a seta cair sobre um caminho, cria a moderação. */
  const link = (source: string, p: Point) => {
    const m = currentModel()!
    const target = m.constructs.find((c) => c.id !== source && insideEllipse(c, p))
    if (target) return feedback(connect(source, target.id))
    const byId = constructById(m)
    const path = m.paths.find(
      (q) => q.source !== source && q.target !== source &&
        distanceToSegment(p, pathSegment(byId.get(q.source)!, byId.get(q.target)!)) < 14,
    )
    if (path) feedback(moderate(path.id, source))
  }
  const onConnectEnd: OnConnectEnd = (_, s) => {
    if (s.fromNode && s.to) link(s.fromNode.id, s.to)
  }

  const dropItems = (e: DragEvent) => {
    const raw = e.dataTransfer.getData(ITEM_MIME)
    if (!raw) return
    e.preventDefault()
    const items = JSON.parse(raw) as string[]
    const p = flow.screenToFlowPosition({ x: e.clientX, y: e.clientY })
    const c = model.constructs.find((x) => {
      const b = bounds(x)
      return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h
    })
    if (c?.dimensions) ui.toast(t(`${c.name} é medido por outros constructos. Solte os indicadores em uma das dimensões.`, `${c.name} is measured by other constructs. Drop the indicators on one of its dimensions.`), 'error')
    else if (c) addItems(c.id, items)
    else ui.set({ dialog: { id: 'newConstruct', items, x: Math.round(p.x), y: Math.round(p.y) } })
  }

  return (
    <CanvasMenu>
      <div
        className={`canvas tool-${ui.tool}`} data-tour="canvas"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes(ITEM_MIME)) {
            e.preventDefault()
            e.dataTransfer.dropEffect = 'move'
          }
        }}
        onDrop={dropItems}
      >
        <ReactFlow<AnyNode, AnyEdge>
          nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes}
          onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
          onConnectEnd={onConnectEnd} connectionMode={ConnectionMode.Loose} connectOnClick={false}
          connectionLineComponent={ConnectionLine}
          onNodeClick={(_, n) => {
            if (ui.tool !== 'connect' || n.type !== 'construct') return
            if (!ui.connectFrom) ui.set({ connectFrom: n.id })
            else {
              if (ui.connectFrom !== n.id) feedback(connect(ui.connectFrom, n.id))
              ui.set({ connectFrom: null })
            }
          }}
          onEdgeClick={(_, e) => {
            if (ui.tool === 'connect' && ui.connectFrom && e.type === 'path') {
              feedback(moderate(e.id, ui.connectFrom))
              ui.set({ connectFrom: null })
            }
          }}
          onNodeDoubleClick={(_, n) => {
            if (n.type === 'construct') ui.set({ selection: [n.id], side: 'properties', focusName: Date.now() })
          }}
          onPaneClick={(e) => {
            const p = flow.screenToFlowPosition({ x: e.clientX, y: e.clientY })
            if (ui.tool === 'construct') ui.set({ dialog: { id: 'newConstruct', items: [], x: Math.round(p.x), y: Math.round(p.y) } })
            else if (ui.tool === 'note') ui.set({ tool: 'select', selection: [addNote({ text: '', x: Math.round(p.x), y: Math.round(p.y) })] })
            else ui.set({ connectFrom: null })
          }}
          nodesDraggable={ui.tool === 'select'}
          selectionOnDrag={ui.tool === 'select'} selectionMode={SelectionMode.Partial}
          panOnScroll panOnDrag={[1]} zoomOnDoubleClick={false} minZoom={0.2} maxZoom={2.5}
          deleteKeyCode={null} forceColorMode="light" elevateEdgesOnSelect={false}
          ariaLabelConfig={{
            'controls.zoomIn.ariaLabel': t('Aproximar', 'Zoom in'),
            'controls.zoomOut.ariaLabel': t('Afastar', 'Zoom out'),
            'controls.fitView.ariaLabel': t('Ajustar à tela', 'Fit view'),
          }}
        >
          <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#d5dcdf" />
          <Controls showInteractive={false} fitViewOptions={{ padding: 48, maxZoom: 1.1 }} position="bottom-right" />
          <Panel position="bottom-left"><LabelOptions model={model} /></Panel>
          <ViewportPortal>
            {guides.x !== undefined ? <div className="guide guide-x" style={{ transform: `translateX(${guides.x}px)` }} /> : null}
            {guides.y !== undefined ? <div className="guide guide-y" style={{ transform: `translateY(${guides.y}px)` }} /> : null}
          </ViewportPortal>
        </ReactFlow>
        {!model.constructs.length ? <EmptyCanvas /> : null}
      </div>
    </CanvasMenu>
  )
}

function LabelOptions({ model }: { model: Model }) {
  const { t } = useT()
  const { edgeLabel, nodeLabel, itemLabel, set } = useUi()
  const { bootstrap, estimate } = useResults()
  if (!model.constructs.length) return null
  return (
    <div className="label-options">
      <label>
        {t('Setas', 'Paths')}
        <select value={edgeLabel} onChange={(e) => set({ edgeLabel: e.target.value as typeof edgeLabel })}>
          <option value="coef">{t('Coeficientes', 'Coefficients')}</option>
          <option value="f2">f²</option>
          <option value="coefP" disabled={!bootstrap}>{t('Coeficientes e p', 'Coefficients and p')}</option>
          <option value="t" disabled={!bootstrap}>{t('Valores t', 't values')}</option>
          <option value="p" disabled={!bootstrap}>{t('Valores p', 'p values')}</option>
          <option value="none">{t('Nada', 'Nothing')}</option>
        </select>
      </label>
      <label>
        {t('Constructos', 'Constructs')}
        <select value={nodeLabel} onChange={(e) => set({ nodeLabel: e.target.value as typeof nodeLabel })}>
          <option value="r2">R²</option>
          <option value="r2adj">{t('R² ajustado', 'Adjusted R²')}</option>
          <option value="ave">AVE</option>
          <option value="rhoC">{t('Confiabilidade composta (ρC)', 'Composite reliability (ρC)')}</option>
          <option value="alpha">{t('Alfa de Cronbach', 'Cronbach’s alpha')}</option>
          <option value="none">{t('Nada', 'Nothing')}</option>
        </select>
      </label>
      <label>
        {t('Indicadores', 'Indicators')}
        <select value={itemLabel} onChange={(e) => set({ itemLabel: e.target.value as typeof itemLabel })}>
          <option value="auto">{t('Cargas e pesos', 'Loadings and weights')}</option>
          <option value="loading">{t('Cargas', 'Loadings')}</option>
          <option value="weight">{t('Pesos', 'Weights')}</option>
          <option value="none">{t('Nada', 'Nothing')}</option>
        </select>
      </label>
      {bootstrap && estimate && edgeLabel === 'coef' ? <small>*** p {'<'} {t('0,001', '0.001')} ** p {'<'} {t('0,01', '0.01')} * p {'<'} {t('0,05', '0.05')}</small> : null}
    </div>
  )
}

function EmptyCanvas() {
  const { t } = useT()
  const set = useUi((s) => s.set)
  const dataset = useProject((s) => s.project!.dataset)
  return (
    <div className="empty-canvas">
      {dataset ? (
        <>
          <h2>{t('Arraste indicadores para cá', 'Drag indicators here')}</h2>
          <p>{t('Selecione os indicadores de um constructo na lista à esquerda e solte-os aqui. O nome é sugerido pelo prefixo.', 'Select the indicators of one construct in the list on the left and drop them here. The name is suggested from the prefix.')}</p>
          <button className="button primary" onClick={() => set({ dialog: { id: 'fromData' } })}>
            {t('Montar a partir dos dados', 'Build from the data')}
          </button>
        </>
      ) : (
        <>
          <h2>{t('Comece pelos dados', 'Start with the data')}</h2>
          <p>{t('Importe um arquivo do Excel, CSV, SPSS ou Stata, com um indicador por coluna.', 'Import an Excel, CSV, SPSS or Stata file with one indicator per column.')}</p>
          <button className="button primary" onClick={() => set({ dialog: { id: 'import' } })}>{t('Importar dados', 'Import data')}</button>
        </>
      )}
    </div>
  )
}
