import { z } from 'zod'
import { missingSchema, schemeSchema } from '../contract/engine.ts'

export const sideSchema = z.enum(['left', 'right', 'top', 'bottom'])
export type Side = z.infer<typeof sideSchema>

export const constructSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** A: reflexivo (cargas); B: formativo (pesos). */
  mode: z.enum(['A', 'B']),
  /** Nomes das colunas de dados. */
  items: z.array(z.string()),
  /** Constructo de ordem superior: os constructos que o medem, no lugar dos indicadores. */
  dimensions: z.array(z.string()).optional(),
  /** Centro da elipse. */
  x: z.number(),
  y: z.number(),
  side: sideSchema,
  collapsed: z.boolean().optional(),
})
export type Construct = z.infer<typeof constructSchema>

export const pathSchema = z.object({ id: z.string(), source: z.string(), target: z.string() })
export type Path = z.infer<typeof pathSchema>

/** O constructo `moderator` altera a força do caminho `path`. */
export const moderationSchema = z.object({ id: z.string(), path: z.string(), moderator: z.string() })
export type Moderation = z.infer<typeof moderationSchema>

export const noteSchema = z.object({ id: z.string(), text: z.string(), x: z.number(), y: z.number() })
export type Note = z.infer<typeof noteSchema>

export const modelSchema = z.object({
  id: z.string(),
  name: z.string(),
  constructs: z.array(constructSchema),
  paths: z.array(pathSchema),
  moderations: z.array(moderationSchema),
  notes: z.array(noteSchema),
})
export type Model = z.infer<typeof modelSchema>

export const columnSchema = z.union([
  z.object({ name: z.string(), kind: z.literal('number'), values: z.array(z.number().nullable()), /** Texto da pergunta (desde a 2.1). */ label: z.string().optional() }),
  z.object({ name: z.string(), kind: z.literal('text'), values: z.array(z.string().nullable()), label: z.string().optional() }),
])
export type Column = z.infer<typeof columnSchema>

/** Um preparo feito nas colunas ou nos casos (desde a 2.1). */
export const preparedSchema = z.object({
  id: z.string(), kind: z.string(),
  /** Colunas criadas. */
  made: z.array(z.string()),
  /** Respostas ou casos afetados. */
  count: z.number(),
  from: z.array(z.string()).optional(), how: z.string().optional(),
})
export type Prepared = z.infer<typeof preparedSchema>

export const datasetSchema = z.object({
  /** Muda a cada alteração dos dados; entra na chave dos resultados. */
  revision: z.string(),
  name: z.string(),
  rows: z.number(),
  columns: z.array(columnSchema),
  /** Códigos numéricos tratados como ausentes, como -99. */
  missingCodes: z.array(z.number()),
  /** Os casos são fictícios, criados a partir de uma matriz de correlação ou covariância (desde a 2.0). */
  matrix: z.literal(true).optional(),
  prepared: z.array(preparedSchema).optional(),
  /** Casos fora do cálculo, com a posição na base inteira. Podem voltar. */
  excluded: z.object({ cases: z.array(z.number()), columns: z.array(columnSchema) }).optional(),
})
export type Dataset = z.infer<typeof datasetSchema>

/** O arquivo importado, sem contar as células corrigidas depois: `d1~x` vem de `d1`. */
export const dataOrigin = (d: Dataset): string => d.revision.split('~')[0]
export const sameOrigin = (a?: Dataset | null, b?: Dataset | null): boolean => !!a && !!b && dataOrigin(a) === dataOrigin(b)

export const settingsSchema = z.object({
  /** `plsc` é o PLS consistente; os outros tipos vieram na versão 1.3. Ausente em projetos anteriores à versão 1.1. */
  estimation: z.enum(['pls', 'plsc', 'ordinal', 'robust', 'gsca', 'pca', 'sum']).default('pls'),
  /** Coluna com o peso amostral de cada caso (desde a 1.3). */
  weights: z.string().optional(),
  scheme: schemeSchema,
  missing: missingSchema,
  maxIterations: z.number().int().min(1).max(5000),
  stopCriterion: z.number().int().min(3).max(12),
})
export type Settings = z.infer<typeof settingsSchema>

export const defaultSettings: Settings = { estimation: 'pls', scheme: 'path', missing: 'mean', maxIterations: 300, stopCriterion: 7 }

/** De qual constructo de ordem superior cada um é dimensão. */
export const dimensionOwners = (m: Pick<Model, 'constructs'>): Map<string, Construct> =>
  new Map(m.constructs.flatMap((c) => (c.dimensions ?? []).map((d) => [d, c] as const)))

let counter = 0
export function uid(prefix = 'k'): string {
  counter++
  return `${prefix}${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

export function emptyModel(name: string): Model {
  return { id: uid('m'), name, constructs: [], paths: [], moderations: [], notes: [] }
}

export const isMissing = (v: number | null, codes: number[]): boolean => v === null || codes.includes(v)

export function numericColumns(d: Dataset | null): string[] {
  return d ? d.columns.filter((c) => c.kind === 'number').map((c) => c.name) : []
}
