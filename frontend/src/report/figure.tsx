import { renderToStaticMarkup } from 'react-dom/server'
import { constructById, type Labels } from '../editor/labels.ts'
import { ConstructShape, ModerationShape, NoteShape, PathShape } from '../editor/shapes.tsx'
import { along, labelStops, modelBounds, moderationStop, onEllipse, pathSegment } from '../model/geometry.ts'
import type { Model } from '../model/types.ts'
import type { EngineInput } from '../model/toEngine.ts'
import type { Lang } from '../i18n.ts'
import { SLOPE_SIZE, SlopeLines } from './SlopeChart.tsx'
import type { SlopePlot } from './types.ts'

/** A mesma figura da tela, sem a interface. */
export function figureSvg(model: Model, labels: Labels, input: EngineInput | null): { svg: string; width: number; height: number } {
  const pad = 24
  const b = modelBounds(model)
  const [width, height] = [Math.ceil(b.w + pad * 2), Math.ceil(b.h + pad * 2)]
  const byId = constructById(model)
  const stops = new Map<string, number>()
  const places = labelStops(model)
  const svg = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox={`${b.x - pad} ${b.y - pad} ${width} ${height}`}>
      <rect x={b.x - pad} y={b.y - pad} width={width} height={height} fill="#ffffff" />
      {model.constructs.map((c) => <ConstructShape key={c.id} c={c} inner={labels.node(c)} itemLabels={labels.items(c)} />)}
      {model.paths.map((p) => {
        const l = labels.edge(input?.pathPair[p.id])
        return <PathShape key={p.id} seg={pathSegment(byId.get(p.source)!, byId.get(p.target)!)} label={l.text} weak={l.weak} labelAt={places.get(p.id) ?? 0.5} />
      })}
      {model.moderations.map((m) => {
        const p = model.paths.find((q) => q.id === m.path)
        const mod = byId.get(m.moderator)
        if (!p || !mod) return null
        const k = stops.get(p.id) ?? 0
        stops.set(p.id, k + 1)
        const to = along(pathSegment(byId.get(p.source)!, byId.get(p.target)!), moderationStop(k))
        return <ModerationShape key={m.id} seg={{ from: onEllipse(mod, to), to }} label={labels.edge(input?.moderationPair[m.id]).text} />
      })}
      {model.notes.map((n) => <NoteShape key={n.id} note={n} />)}
    </svg>,
  )
  return { svg, width, height }
}

export async function toPng(f: { svg: string; width: number; height: number }, scale = 3): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([f.svg], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const img = new Image()
    await new Promise((ok, fail) => {
      img.onload = ok
      img.onerror = () => fail(new Error('svg'))
      img.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = f.width * scale
    canvas.height = f.height * scale
    const g = canvas.getContext('2d')!
    g.scale(scale, scale)
    g.drawImage(img, 0, 0)
    return await new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('png'))), 'image/png'))
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** O gráfico de moderação, sem a interação da tela. */
export function slopeSvg(plot: SlopePlot, lang: Lang): { svg: string; width: number; height: number } {
  const { width, height, font } = SLOPE_SIZE
  const svg = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`} fontFamily={font}>
      <rect width={width} height={height} fill="#ffffff" />
      <SlopeLines plot={plot} lang={lang} />
    </svg>,
  )
  return { svg, width, height }
}
