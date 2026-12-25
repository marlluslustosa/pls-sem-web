import type { T } from '../i18n.ts'
import { fromR } from './fromR.ts'
import { uid, type Dataset, type Model } from './types.ts'

const bare = /^[\p{L}\p{N}_.\-%/()[\]²³]+$/u
const show = (name: string) => (bare.test(name) ? name : `"${name.replaceAll('"', "'")}"`)

/** O desenho em texto, no estilo do lavaan: `=~` reflexivo, `<~` formativo, `~` caminhos e `A:B` moderação. */
export function modelText(m: Model, t: T): string {
  const name = new Map(m.constructs.map((c) => [c.id, show(c.name)]))
  const targets = m.constructs.filter((c) => m.paths.some((p) => p.target === c.id))
  return [
    `# ${t('Mensuração', 'Measurement')}`,
    ...m.constructs.map((c) => `${name.get(c.id)} ${c.mode === 'B' ? '<~' : '=~'} ${(c.dimensions ? c.dimensions.map((d) => name.get(d) ?? '?') : c.items.map(show)).join(' + ')}`.trimEnd()),
    '', `# ${t('Caminhos', 'Paths')}`,
    ...targets.map((c) => {
      const own = m.paths.filter((p) => p.target === c.id)
      const products = own.flatMap((p) => m.moderations.filter((x) => x.path === p.id).map((x) => `${name.get(p.source)}:${name.get(x.moderator)}`))
      return `${name.get(c.id)} ~ ${[...own.map((p) => name.get(p.source)), ...products].join(' + ')}`
    }),
    '',
  ].join('\n')
}

export interface TextProblem { line: number; message: string }

/** Lê o texto e devolve o modelo, com as posições do desenho atual, ou o que impede a leitura. */
export function parseModel(text: string, before: Model, dataset: Dataset | null, t: T): { model: Model; problems: TextProblem[] } {
  const problems: TextProblem[] = []
  const lines = text.split('\n').map((raw, i) => ({ line: i + 1, s: raw.replace(/#(?=(?:[^"]*"[^"]*")*[^"]*$).*$/, '').trim() })).filter((x) => x.s)
  const bad = (line: number, message: string) => problems.push({ line, message })
  const word = (s: string) => s.trim().replace(/^"(.*)"$/, '$1').trim()
  const cut = (s: string, by: RegExp) => s.split(new RegExp(`${by.source}(?=(?:[^"]*"[^"]*")*[^"]*$)`))
  const measures: { line: number; name: string; mode: 'A' | 'B'; right: string[] }[] = []
  const regressions: { line: number; to: string; right: string[] }[] = []
  // Uma linha terminada em + continua na seguinte.
  for (let i = 0; i < lines.length; i++) {
    let { s } = lines[i]
    const { line } = lines[i]
    while (s.endsWith('+') && lines[i + 1]) s += ` ${lines[++i].s}`
    const op = /=~|<~|~/.exec(s.replace(/"[^"]*"/g, (q) => ' '.repeat(q.length)))
    if (!op) {
      bad(line, t(`“${s}” não tem =~, <~ nem ~.`, `“${s}” has no =~, <~ or ~.`))
      continue
    }
    const left = word(s.slice(0, op.index))
    const right = cut(s.slice(op.index + op[0].length), /\+/).map((x) => x.trim())
    if (!left) bad(line, t(`Falta o nome antes de ${op[0]}.`, `The name before ${op[0]} is missing.`))
    else if (right.some((x) => !x)) bad(line, t(`Falta um nome depois de ${op[0]} ou de +.`, `A name after ${op[0]} or + is missing.`))
    else if (op[0] === '~') regressions.push({ line, to: left, right })
    else if (measures.some((m) => m.name === left)) bad(line, t(`${left} já foi definido em outra linha.`, `${left} was already defined on another line.`))
    else measures.push({ line, name: left, mode: op[0] === '<~' ? 'B' : 'A', right: right.map(word) })
  }
  const names = new Set(measures.map((m) => m.name))
  const columns = new Map(dataset?.columns.map((c) => [c.name, c]))
  const owner = new Map<string, string>()
  const old = new Map(before.constructs.map((c) => [c.name, c]))
  const constructs = measures.map((m) => {
    const right = [...new Set(m.right)]
    // Um nome que é constructo e também coluna vale como estava no desenho.
    const higher = right.every((x) => names.has(x) && x !== m.name && (!columns.has(x) || !!old.get(m.name)?.dimensions))
    if (!higher)
      for (const x of right) {
        if (dataset && !columns.has(x)) bad(m.line, names.has(x) ? t(`${m.name} mistura constructos e colunas. Use só um dos dois.`, `${m.name} mixes constructs and columns. Use only one of them.`) : t(`Não há a coluna ${x} nos dados.`, `There is no column ${x} in the data.`))
        else if (columns.get(x)?.kind === 'text') bad(m.line, t(`A coluna ${x} é de texto e não pode ser indicador.`, `The column ${x} is text and cannot be an indicator.`))
        else if (owner.has(x)) bad(m.line, t(`${x} já mede ${owner.get(x)}. Um indicador fica em um só constructo.`, `${x} already measures ${owner.get(x)}. An indicator belongs to a single construct.`))
        owner.set(x, m.name)
      }
    return { name: m.name, mode: m.mode, items: higher ? [] : right, ...(higher ? { dimensions: right } : {}) }
  })
  const paths: [string, string][] = []
  const interactions: { iv: string; moderator: string; target: string }[] = []
  const known = (line: number, x: string) => {
    if (names.has(x)) return true
    bad(line, t(`${x} não foi definido. Escreva antes ${x} =~ e os indicadores.`, `${x} was not defined. First write ${x} =~ and the indicators.`))
    return false
  }
  for (const r of regressions) {
    if (!known(r.line, r.to)) continue
    for (const x of r.right) {
      const parts = cut(x, /:/).map(word)
      if (parts.length > 1 || !known(r.line, parts[0])) continue
      if (parts[0] === r.to) bad(r.line, t(`${r.to} não pode apontar para si mesmo.`, `${r.to} cannot point to itself.`))
      else if (!paths.some(([a, b]) => a === parts[0] && b === r.to)) paths.push([parts[0], r.to])
    }
  }
  for (const r of regressions) for (const x of r.right) {
    const parts = cut(x, /:/).map(word)
    if (parts.length < 2 || !names.has(r.to)) continue
    if (parts.length > 2) bad(r.line, t('A moderação junta só dois constructos, como A:B.', 'Moderation joins only two constructs, such as A:B.'))
    else if (known(r.line, parts[0]) && known(r.line, parts[1])) {
      const [iv, moderator] = paths.some(([a, b]) => a === parts[0] && b === r.to) ? parts : [parts[1], parts[0]]
      if (!paths.some(([a, b]) => a === iv && b === r.to)) bad(r.line, t(`A moderação ${x} precisa do caminho ${r.to} ~ ${parts[0]}.`, `The moderation ${x} needs the path ${r.to} ~ ${parts[0]}.`))
      else if (!interactions.some((k) => k.iv === iv && k.moderator === moderator && k.target === r.to)) interactions.push({ iv, moderator, target: r.to })
    }
  }
  if (!constructs.length) return { model: { ...before, constructs: [], paths: [], moderations: [] }, problems }

  // Quem já estava no desenho fica no lugar; os novos entram à direita.
  const made = fromR({ constructs, paths, interactions, columns: [] }, dataset, before.name).model
  const kept = before.constructs.filter((c) => names.has(c.name))
  const edge = kept.length ? Math.max(...kept.map((c) => c.x)) + 300 : 0
  const id = new Map(made.constructs.map((c) => [c.id, old.get(c.name)?.id ?? c.id]))
  let row = 0
  const placed = made.constructs.map((c) => {
    const o = old.get(c.name)
    const { dimensions, ...rest } = c
    const base = o ? { ...rest, id: o.id, x: o.x, y: o.y, side: o.side, ...(o.collapsed ? { collapsed: o.collapsed } : {}) } : kept.length ? { ...rest, x: edge, y: Math.min(...kept.map((k) => k.y)) + 200 * row++ } : rest
    return { ...base, ...(dimensions ? { dimensions: dimensions.map((d) => id.get(d)!) } : {}) }
  })
  const links = made.paths.map((p) => {
    const [source, target] = [id.get(p.source)!, id.get(p.target)!]
    return { was: p.id, path: before.paths.find((q) => q.source === source && q.target === target) ?? { id: uid('r'), source, target } }
  })
  const path = new Map(links.map((l) => [l.was, l.path.id]))
  const moderations = made.moderations.map((x) => {
    const [p, moderator] = [path.get(x.path)!, id.get(x.moderator)!]
    return before.moderations.find((o) => o.path === p && o.moderator === moderator) ?? { id: uid('w'), path: p, moderator }
  })
  return { model: { ...before, constructs: placed, paths: links.map((l) => l.path), moderations }, problems }
}
