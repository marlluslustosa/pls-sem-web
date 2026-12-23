import type { Doc } from './blocks.ts'
import type { Lang } from '../i18n.ts'

/** Partes comuns ao PDF e ao ODT. */
export const upper = (s: string): string => s.toLocaleUpperCase('pt-BR')

export const labels = (lang: Lang) =>
  lang === 'pt'
    ? { abstract: 'Resumo', keywords: 'Palavras-chave', illustrations: 'Lista de ilustrações', tables: 'Lista de tabelas', acronyms: 'Lista de abreviaturas e siglas', contents: 'Sumário' }
    : { abstract: 'Abstract', keywords: 'Keywords', illustrations: 'List of illustrations', tables: 'List of tables', acronyms: 'List of abbreviations and acronyms', contents: 'Contents' }

export interface Listed {
  id: string
  text: string
  level: number
}
/** O sumário começa na Introdução; os elementos pré-textuais não entram. */
export const outline = (doc: Doc): Listed[] =>
  doc.body.flatMap((b) => (b.kind === 'heading' ? [{ id: b.id, level: b.level, text: b.number ? `${b.number} ${b.level === 1 ? upper(b.text) : b.text}` : upper(b.text) }] : []))
/** Figuras e quadros, na ordem do texto. */
export const illustrations = (doc: Doc): Listed[] =>
  doc.body.flatMap((b) => (b.kind === 'figure' || (b.kind === 'grid' && b.closed) ? [{ id: b.id, level: 1, text: `${b.label} – ${b.caption}` }] : []))
export const tables = (doc: Doc): Listed[] =>
  doc.body.flatMap((b) => (b.kind === 'grid' && !b.closed ? [{ id: b.id, level: 1, text: `${b.label} – ${b.caption}` }] : []))
