import { fPower, fUpperTail, normalCdf, normalQuantile, studentCritical } from './distributions.ts'

/** Soma dos quantis para o nível de significância (uma cauda) e o poder: 2,486 com 5% e 80%. */
const need = (alpha: number, power: number) => normalQuantile(1 - alpha) + normalQuantile(power)

/** Menor amostra que percebe um caminho de tamanho `beta` (Kock e Hadaya, 2018). */
export function requiredSample(beta: number, alpha = 0.05, power = 0.8): { inverse: number; gamma: number | null } {
  const z = need(alpha, power)
  const b = Math.abs(beta)
  const inverse = Math.ceil((z / b) ** 2)
  // Gama-exponencial: o erro-padrão 1/√n encolhe por e^(−e·β/√n). A razão cresce com n.
  // Com caminhos muito grandes ela nunca desce até o limite, e o método não se aplica.
  if ((Math.E * b) ** 2 >= z) return { inverse, gamma: null }
  let gamma = inverse
  while (gamma - 1 > (Math.E * b) ** 2 && b * Math.sqrt(gamma - 1) * Math.exp((Math.E * b) / Math.sqrt(gamma - 1)) > z) gamma--
  // Perto desse limite o número despenca e deixa de servir de orientação.
  return { inverse, gamma: gamma < inverse / 2 ? null : gamma }
}
/** Menor caminho que uma amostra de `n` casos percebe, pela raiz quadrada inversa. */
export const detectable = (n: number, alpha = 0.05, power = 0.8) => need(alpha, power) / Math.sqrt(n)

/** O que a pesquisa vai testar, fora do modelo PLS. */
export type Design = 'two' | 'paired' | 'groups' | 'correlation' | 'regression'
const criticalF = (alpha: number, a: number, b: number) => {
  let [lo, hi] = [0, 4]
  while (fUpperTail(hi, a, b) > alpha) hi *= 2
  for (let i = 0; i < 200 && hi - lo > 1e-12 * hi; i++) { const m = (lo + hi) / 2; if (fUpperTail(m, a, b) > alpha) lo = m; else hi = m }
  return hi
}
/**
 * Poder de um teste bilateral. `n` é por grupo em `two` e `groups`, e o total nos demais.
 * Efeitos: d de Cohen; f de Cohen em `groups`; r na correlação; f² na regressão. `k`: grupos ou preditores.
 */
export function powerOf(design: Design, effect: number, n: number, k = 2, alpha = 0.05): number {
  if (design === 'two') { const df = 2 * n - 2; return fPower(studentCritical(alpha, df) ** 2, 1, df, (n / 2) * effect ** 2) }
  if (design === 'paired') return fPower(studentCritical(alpha, n - 1) ** 2, 1, n - 1, n * effect ** 2)
  if (design === 'groups') return fPower(criticalF(alpha, k - 1, k * (n - 1)), k - 1, k * (n - 1), k * n * effect ** 2)
  if (design === 'regression') return fPower(criticalF(alpha, k, n - k - 1), k, n - k - 1, n * effect)
  // Transformação de Fisher com correção de viés, como em Cohen (1988).
  const t = studentCritical(alpha, n - 2)
  const rc = Math.sqrt(t * t / (t * t + n - 2))
  const z = Math.atanh(effect) + effect / (2 * (n - 1))
  return normalCdf((z - Math.atanh(rc)) * Math.sqrt(n - 3)) + normalCdf((-z - Math.atanh(rc)) * Math.sqrt(n - 3))
}
/** Menor amostra que alcança o poder; `null` acima de 100 mil. */
export function sampleFor(design: Design, effect: number, k = 2, alpha = 0.05, power = 0.8): number | null {
  const least = design === 'regression' ? k + 3 : design === 'correlation' ? 5 : 3
  let hi = least
  while (powerOf(design, effect, hi, k, alpha) < power) if ((hi *= 2) > 1e5) return null
  let lo = Math.max(least, Math.floor(hi / 2))
  while (lo < hi) { const m = (lo + hi) >> 1; if (powerOf(design, effect, m, k, alpha) >= power) hi = m; else lo = m + 1 }
  return hi
}
