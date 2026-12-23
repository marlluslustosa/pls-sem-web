import type { Cover } from '../audit/log.ts'
import { record } from '../audit/record.ts'
import { translator, useLangStore } from '../i18n.ts'
import { toPng } from '../report/figure.tsx'
import { useProject } from '../state/project.ts'
import { download, safeName } from '../ui/files.ts'
import { buildDocument } from './build.ts'
import { toOdt } from './odt.ts'
import { layout, toPdf, type Pictures } from './pdf.ts'

/** Gera e baixa o documento de passos. O arquivo sai com tudo o que foi feito até o clique. */
export async function exportSteps(kind: 'pdf' | 'odt', cover: Cover): Promise<string> {
  const { lang } = useLangStore.getState()
  const project = useProject.getState().project!
  const doc = buildDocument({ project, cover, lang, now: new Date() })
  const pictures: Pictures = new Map()
  for (const b of doc.body) if (b.kind === 'figure') pictures.set(b.id, new Uint8Array(await (await toPng(b)).arrayBuffer()))
  const blob = kind === 'pdf' ? await toPdf(doc, pictures) : toOdt(doc, pictures, await layout(doc, pictures))
  const name = `${safeName(project.name)} - ${translator(lang)('passos da execução', 'execution steps')}.${kind}`
  record({ kind: 'file', what: kind === 'pdf' ? 'steps-pdf' : 'steps-odt', name })
  download(name, blob)
  return name
}
