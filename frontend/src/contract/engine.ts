/**
 * Contrato único entre a interface e os motores (núcleo rápido, webR e R local).
 *
 * Os motores só conhecem identificadores internos: constructos são `c1, c2, …`,
 * interações `i1, i2, …` e indicadores `x1, x2, …`. O nome digitado pelo usuário
 * nunca chega ao R, por isso não pode virar código nem ser confundido com o `*`
 * que o seminr usa para interações.
 */
import { z } from 'zod'

export const schemeSchema = z.enum(['path', 'factorial'])
export const missingSchema = z.enum(['mean', 'casewise'])

export const engineSpecSchema = z
  .object({
    indicators: z.array(z.string().regex(/^x\d+$/)).min(2),
    constructs: z
      .array(
        z.object({
          id: z.string().regex(/^c\d+$/),
          mode: z.enum(['A', 'B']),
          items: z.array(z.string()).min(1),
        }),
      )
      .min(2),
    interactions: z.array(
      z.object({ id: z.string().regex(/^i\d+$/), iv: z.string(), moderator: z.string() }),
    ),
    paths: z.array(z.tuple([z.string(), z.string()])).min(1),
    scheme: schemeSchema,
    missing: missingSchema,
    maxIterations: z.number().int().min(1).max(5000),
    /** Critério de parada em casas decimais: 7 equivale a 10^-7, como no seminr. */
    stopCriterion: z.number().int().min(3).max(12),
  })
  .superRefine((s, ctx) => {
    const owned = s.constructs.flatMap((c) => c.items)
    if (new Set(owned).size !== owned.length)
      ctx.addIssue({ code: 'custom', message: 'indicador em mais de um constructo' })
    const ids = new Set([...s.constructs.map((c) => c.id), ...s.interactions.map((i) => i.id)])
    for (const [a, b] of s.paths)
      if (!ids.has(a) || !ids.has(b)) ctx.addIssue({ code: 'custom', message: `caminho inválido ${a}→${b}` })
    const known = new Set(s.indicators)
    for (const i of owned)
      if (!known.has(i)) ctx.addIssue({ code: 'custom', message: `indicador desconhecido ${i}` })
  })
export type EngineSpec = z.infer<typeof engineSpecSchema>

/** Uma coluna por indicador, na ordem de `spec.indicators`; `null` é valor ausente. */
export type EngineData = (number | null)[][]

const num = z.number().nullable()
const matrix = z.array(z.array(num))

/** Matrizes de constructos seguem a ordem de `ids`; as de indicadores, a de `indicators`. */
export const estimateSchema = z.object({
  engine: z.enum(['core', 'webr', 'local']),
  engineVersion: z.string(),
  n: z.number(),
  iterations: z.number(),
  converged: z.boolean(),
  ids: z.array(z.string()),
  indicators: z.array(z.string()),
  weights: z.array(num),
  loadings: z.array(num),
  crossLoadings: matrix,
  paths: matrix,
  totalEffects: matrix,
  r2: z.array(num),
  r2adj: z.array(num),
  f2: matrix,
  alpha: z.array(num),
  rhoA: z.array(num),
  rhoC: z.array(num),
  ave: z.array(num),
  htmt: matrix,
  constructCorrelations: matrix,
  vifItems: z.array(num),
  vifInner: matrix,
})
export type Estimate = z.infer<typeof estimateSchema>

export const techniqueSchema = z.enum(['direct', 'earliest'])
export type Technique = z.infer<typeof techniqueSchema>

export const predictSchema = z.object({
  engine: z.enum(['core', 'webr', 'local']),
  folds: z.number(),
  reps: z.number(),
  technique: techniqueSchema,
  seed: z.number(),
  items: z.array(
    z.object({
      indicator: z.string(),
      construct: z.string(),
      q2: num,
      plsRmse: num,
      plsMae: num,
      lmRmse: num,
      lmMae: num,
    }),
  ),
  constructs: z.array(z.object({ construct: z.string(), q2: num, rmse: num, mae: num })),
})
export type Prediction = z.infer<typeof predictSchema>
