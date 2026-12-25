import { normalQuantile } from './distributions.ts'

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
