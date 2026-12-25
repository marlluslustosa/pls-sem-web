/**
 * Contrato único entre a interface e os motores (núcleo rápido, webR e R local).
 *
 * Os motores só conhecem identificadores internos: constructos são `c1, c2, …`,
 * interações `i1, i2, …` e indicadores `x1, x2, …`. O nome digitado pelo usuário
 * nunca chega ao R, por isso não pode virar código nem ser confundido com o `*`
 * que o seminr usa para interações.
 */
import { z } from 'zod'

export const schemeSchema = z.enum(['path', 'factorial', 'centroid'])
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
    /**
     * Constructos que medem um de ordem superior. O de ordem superior fica em
     * `constructs`, com os identificadores das dimensões em `items`.
     */
    dimensions: z.array(z.object({ id: z.string().regex(/^c\d+$/), mode: z.enum(['A', 'B']), items: z.array(z.string()).min(1) })).min(1).optional(),
    interactions: z.array(
      z.object({ id: z.string().regex(/^i\d+$/), iv: z.string(), moderator: z.string() }),
    ),
    paths: z.array(z.tuple([z.string(), z.string()])).min(1),
    scheme: schemeSchema,
    /** PLS consistente. Ausente no PLS-SEM comum, para não mudar a chave dos resultados já salvos. */
    consistent: z.literal(true).optional(),
    /** Pesos que não vêm do algoritmo PLS: soma dos itens, primeira componente ou GSCA. */
    method: z.enum(['sum', 'pca', 'gsca']).optional(),
    /** Correlações entre indicadores no lugar das de Pearson. */
    correlations: z.enum(['polychoric', 'spearman']).optional(),
    /** PLS ponderado: os dados trazem, depois dos indicadores, uma coluna com o peso de cada caso. */
    weighted: z.literal(true).optional(),
    missing: missingSchema,
    maxIterations: z.number().int().min(1).max(5000),
    /** Critério de parada em casas decimais: 7 equivale a 10^-7, como no seminr. */
    stopCriterion: z.number().int().min(3).max(12),
  })
  .superRefine((s, ctx) => {
    const owned = [...s.constructs, ...(s.dimensions ?? [])].flatMap((c) => c.items)
    if (new Set(owned).size !== owned.length)
      ctx.addIssue({ code: 'custom', message: 'indicador em mais de um constructo' })
    const ids = new Set([...s.constructs.map((c) => c.id), ...s.interactions.map((i) => i.id)])
    for (const [a, b] of s.paths)
      if (!ids.has(a) || !ids.has(b)) ctx.addIssue({ code: 'custom', message: `caminho inválido ${a}→${b}` })
    const known = new Set([...s.indicators, ...(s.dimensions ?? []).map((d) => d.id)])
    for (const i of owned)
      if (!known.has(i)) ctx.addIssue({ code: 'custom', message: `indicador desconhecido ${i}` })
  })
export type EngineSpec = z.infer<typeof engineSpecSchema>

/** Uma coluna por indicador, na ordem de `spec.indicators`; `null` é valor ausente. */
export type EngineData = (number | null)[][]

const num = z.number().nullable()
const matrix = z.array(z.array(num))

const fitMeasuresSchema = z.object({ srmr: num, dUls: num, dG: num, chi2: num, nfi: num })
export const fitSchema = z.object({ saturated: fitMeasuresSchema, estimated: fitMeasuresSchema, rmsTheta: num, gof: num })

/** Matrizes de constructos seguem a ordem de `ids`; as de indicadores, a de `indicators`. */
const singleSchema = z.object({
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
  /** Sempre do núcleo próprio; ausentes em cálculos anteriores à versão 1.1. */
  htmt2: matrix.optional(),
  fit: fitSchema.optional(),
  /** Importância e desempenho; ausente em cálculos anteriores à versão 1.2. */
  ipma: z.object({ items: z.array(num), itemWeights: z.array(num), performance: z.array(num), sd: z.array(num), importance: matrix }).optional(),
  /** Variância do primeiro fator dos itens e VIF de cada constructo contra todos os outros. */
  bias: z.object({ harman: num, vif: z.array(num) }).optional(),
  /** Q² por blindfolding, com a distância de omissão; ausente antes da versão 1.2. */
  q2: z.object({ distance: z.number(), q2: z.array(num) }).optional(),
})
/** `lower` é o primeiro estágio, com as dimensões, quando há constructo de ordem superior. */
export const estimateSchema = singleSchema.extend({ lower: singleSchema.optional() })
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
  /**
   * CVPAT: perda média (erro ao quadrado) do PLS, da regressão linear e da média, com o
   * valor-p de cada comparação. `construct` nulo é o modelo inteiro. Sempre do núcleo próprio.
   */
  cvpat: z.array(z.object({ construct: z.string().nullable(), pls: z.number(), lm: z.number(), mean: z.number(), tLm: num, pLm: num, tMean: num, pMean: num })).optional(),
})
export type Prediction = z.infer<typeof predictSchema>
