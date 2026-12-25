import { choleskyInverse, lower } from '../core/covariance.ts'
import { RRandom } from '../core/rng.ts'
import type { T } from '../i18n.ts'
import type { Column } from '../model/types.ts'
import type { Table } from './import.ts'

export interface MatrixFile {
  kind: 'correlation' | 'covariance'
  names: string[]
  /** Covariâncias, por linhas; com desvios-padrão no arquivo, a correlação já vem convertida. */
  S: Float64Array
  means: number[]
  /** Casos informados no próprio arquivo. */
  n?: number
  /** A diagonal tanto pode ser a raiz da AVE, comum em artigos, como variâncias pequenas: o usuário decide. */
  unsure: boolean
  /** Acima da diagonal há outros números, como o HTMT; valeram os de baixo. */
  upper: boolean
  /** As correlações não combinam entre si: nenhum conjunto de respostas as produziria. */
  impossible: boolean
}
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '')
const EXTRA: Record<string, 'mean' | 'sd' | 'n'> = { media: 'mean', medias: 'mean', mean: 'mean', means: 'mean', m: 'mean', dp: 'sd', sd: 'sd', desviopadrao: 'sd', std: 'sd', stddev: 'sd', standarddeviation: 'sd', n: 'n', casos: 'n', cases: 'n' }

/** Reconhece uma matriz de correlação ou covariância, inteira ou só com um dos triângulos. `as` é a escolha do usuário na dúvida. */
export function readMatrix(table: Table, as: MatrixFile['kind'] = 'correlation'): MatrixFile | null {
  const label = table.columns[0]?.kind === 'text' ? table.columns[0].values.map((v) => String(v ?? '').trim()) : null
  const columns = label ? table.columns.slice(1) : table.columns
  const p = columns.length
  if (p < 2 || table.rows < p || columns.some((c) => c.kind !== 'number' && c.values.some((v) => v !== null))) return null
  const extra: Partial<Record<'mean' | 'sd' | 'n', number[]>> = {}
  const body: number[] = []
  for (let r = 0; r < table.rows; r++) {
    const name = label ? EXTRA[plain(label[r])] : undefined
    // Um item pode se chamar N ou M: vale como linha da matriz enquanto ela não estiver completa.
    if (name && label![r] !== columns[body.length]?.name) extra[name] = columns.map((c) => c.values[r] as number)
    else body.push(r)
  }
  if (body.length !== p || (label && body.some((r, i) => label[r] !== columns[i].name))) return null
  const at = (i: number, j: number) => columns[j].values[body[i]] as number | null
  const S = new Float64Array(p * p)
  const blank = Array.from({ length: p }, (_, i) => at(i, i)).every((v) => v === null)
  const pairs = Array.from({ length: p }, (_, i) => Array.from({ length: i }, (_, j) => [at(i, j), at(j, i)])).flat()
  const upper = pairs.some(([a, b]) => a !== null && b !== null && Math.abs(a - b) > 1e-6 * Math.max(1, Math.abs(a)))
  // Sem os nomes nas linhas, triângulos diferentes são só dados comuns.
  if (upper && (!label || pairs.some(([a]) => a === null))) return null
  for (let i = 0; i < p; i++) for (let j = 0; j <= i; j++) {
    const [a, b] = [at(i, j), at(j, i)]
    const v = i === j && blank ? 1 : (a ?? b)
    if (v === null) return null
    S[i * p + j] = S[j * p + i] = v
  }
  const variance = Array.from({ length: p }, (_, i) => S[i * (p + 1)])
  if (variance.some((v) => v <= 0)) return null
  const complete = (v?: number[]) => (v?.every((x) => x !== null) ? v : undefined)
  const sd = complete(extra.sd)
  const exact = variance.every((v) => Math.abs(v - 1) < 1e-9)
  const matches = !!sd && variance.every((v, i) => Math.abs(v - sd[i] ** 2) < 0.02 * Math.max(v, 0.05))
  const unsure = !exact && !matches && variance.every((v) => v <= 1) && pairs.every(([a, b]) => Math.abs((a ?? b)!) <= 1)
  const correlation = exact || (unsure && as === 'correlation')
  if (correlation) for (let i = 0; i < p; i++) S[i * (p + 1)] = 1
  if (correlation && S.some((v) => Math.abs(v) > 1 + 1e-9)) return null
  if (correlation && sd?.every((v) => v > 0)) for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) S[i * p + j] *= sd[i] * sd[j]
  const n = extra.n?.find((v) => v !== null)
  return { kind: correlation ? 'correlation' : 'covariance', names: columns.map((c) => c.name), S, means: complete(extra.mean) ?? columns.map(() => 0), ...(n && Number.isInteger(n) ? { n } : {}), unsure, upper, impossible: !choleskyInverse(S, p) }
}

/** Casos fictícios, de curva normal, com exatamente as médias e covariâncias da matriz (divisor n − 1). */
export function casesFrom(m: MatrixFile, n: number): Column[] {
  const p = m.names.length
  const rng = new RRandom(123)
  const Z = m.names.map(() => {
    const v = Float64Array.from({ length: n }, () => Math.sqrt(-2 * Math.log(1 - rng.uniform())) * Math.cos(2 * Math.PI * rng.uniform()))
    const mean = v.reduce((a, b) => a + b, 0) / n
    return v.map((x) => x - mean)
  })
  const own = new Float64Array(p * p)
  for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) { let s = 0; for (let r = 0; r < n; r++) s += Z[i][r] * Z[j][r]; own[i * p + j] = s / (n - 1) }
  const [A, B] = [lower(own, p), lower(m.S, p)]
  const out = m.names.map(() => new Array<number>(n))
  const z = new Float64Array(p)
  for (let r = 0; r < n; r++) {
    for (let i = 0; i < p; i++) { let s = Z[i][r]; for (let j = 0; j < i; j++) s -= A[i * p + j] * z[j]; z[i] = s / A[i * (p + 1)] }
    for (let i = 0; i < p; i++) { let s = m.means[i]; for (let j = 0; j <= i; j++) s += B[i * p + j] * z[j]; out[i][r] = s }
  }
  return m.names.map((name, i) => ({ name, kind: 'number', values: out[i] }))
}

/** Aviso que acompanha os dados, o resumo e as análises enquanto os casos forem fictícios. */
export const matrixNotice = (t: T): string => t('Os casos são fictícios, criados a partir de uma matriz. Caminhos retos, confiabilidade, R² e ajuste valem. Moderação, curvas, grupos e resultados sobre pessoas não valem: a matriz não traz essa informação. As faixas e os valores-p supõem curva normal.', 'The cases are fictitious, created from a matrix. Straight paths, reliability, R² and fit are valid. Moderation, curves, groups and results about people are not: the matrix does not carry that information. Ranges and p-values assume a normal curve.')

/** Partes do relatório que a matriz não sustenta. */
export const beyondMatrix = new Set(['moderation', 'curves', 'copula', 'nca', 'qca', 'fimix', 'pos', 'tree', 'groups', 'ipma', 'redundancy', 'invariance', 'simulation', 'nested'])
