import type { T } from '../i18n.ts'
import { align, autoLayout, type AlignKind } from '../model/layout.ts'
import { uid, type Construct } from '../model/types.ts'
import { currentModel, useProject } from '../state/project.ts'
import { useUi } from '../state/ui.ts'

export function selectedConstructs(): Construct[] {
  const ids = new Set(useUi.getState().selection)
  return currentModel()?.constructs.filter((c) => ids.has(c.id)) ?? []
}

export function removeSelection(): void {
  const { selection, set } = useUi.getState()
  if (!selection.length) return
  useProject.getState().remove(selection)
  set({ selection: [] })
}

export function alignSelection(kind: AlignKind): void {
  const items = selectedConstructs()
  if (items.length > 1) useProject.getState().place(align(items, kind))
}

export async function organize(): Promise<void> {
  const m = currentModel()
  if (!m?.constructs.length) return
  const constructs = await autoLayout(m)
  // O desenho pode ter mudado enquanto o layout era calculado.
  if (currentModel() === m) useProject.getState().replaceModel({ ...m, constructs })
}

export function copySelection(t: T): void {
  const constructs = selectedConstructs()
  if (!constructs.length) return
  const ids = new Set(constructs.map((c) => c.id))
  const paths = currentModel()!.paths.filter((p) => ids.has(p.source) && ids.has(p.target))
  useUi.getState().set({ clipboard: { constructs, paths } })
  useUi.getState().toast(constructs.length === 1 ? t('Constructo copiado.', 'Construct copied.') : t(`${constructs.length} constructos copiados.`, `${constructs.length} constructs copied.`))
}

/** Cola a seleção. Indicadores já usados neste modelo ficam onde estão. */
export function pasteSelection(t: T): void {
  const { clipboard, set } = useUi.getState()
  const m = currentModel()
  if (!clipboard || !m) return
  const used = new Set(m.constructs.flatMap((c) => c.items))
  const names = new Set(m.constructs.map((c) => c.name.toLowerCase()))
  const unique = (name: string) => {
    let out = name
    for (let i = 2; names.has(out.toLowerCase()); i++) out = `${name} ${i}`
    names.add(out.toLowerCase())
    return out
  }
  const id = new Map(clipboard.constructs.map((c) => [c.id, uid('c')]))
  const constructs = clipboard.constructs.map((c) => ({
    ...c,
    id: id.get(c.id)!,
    name: unique(c.name),
    items: c.items.filter((i) => !used.has(i)),
    ...(c.dimensions ? { dimensions: c.dimensions.flatMap((d) => id.get(d) ?? []) } : {}),
    x: c.x + 40,
    y: c.y + 40,
  }))
  useProject.getState().replaceModel({
    ...m,
    constructs: [...m.constructs, ...constructs],
    paths: [...m.paths, ...clipboard.paths.map((p) => ({ id: uid('r'), source: id.get(p.source)!, target: id.get(p.target)! }))],
  })
  set({ selection: constructs.map((c) => c.id) })
  if (constructs.some((c) => !c.dimensions && !c.items.length))
    useUi.getState().toast(t('Os indicadores já usados neste modelo não foram duplicados.', 'Indicators already used in this model were not duplicated.'))
}
