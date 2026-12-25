import { logGamma } from '../core/distributions.ts'

/** Integral sobre a reta por trapézios, com a função dada em logaritmo. Devolve o logaritmo dela. */
function logIntegral(f: (u: number) => number, lo: number, hi: number, steps = 1200): number {
  const h = (hi - lo) / steps
  const v = Array.from({ length: steps + 1 }, (_, i) => f(lo + i * h))
  const top = v.reduce((a, b) => Math.max(a, b), -Infinity)
  return top + Math.log(h * v.reduce((s, x, i) => s + (i === 0 || i === steps ? 0.5 : 1) * Math.exp(x - top), 0))
}
/** Log da qui-quadrado inversa com 1 grau de liberdade, na variável u = ln g. */
const priorG = (u: number) => -0.5 * Math.log(2 * Math.PI) - u / 2 - 0.5 * Math.exp(-u)

/** Fator de Bayes do teste t (Rouder et al., 2009): quantas vezes a diferença é mais provável do que a igualdade. `n` é o tamanho efetivo. */
export function bayesT(t: number, n: number, df: number, r = Math.SQRT1_2): number {
  const zero = (-(df + 1) / 2) * Math.log(1 + (t * t) / df)
  return Math.exp(logIntegral((u) => {
    const k = 1 + n * r * r * Math.exp(u)
    return -0.5 * Math.log(k) - ((df + 1) / 2) * Math.log(1 + (t * t) / (k * df)) + priorG(u)
  }, -14, 34) - zero)
}
/** Fator de Bayes de um R² com `p` preditores (Liang et al., 2008), com a escala usual de √2/4. */
export function bayesR2(r2: number, n: number, p: number, r = Math.SQRT2 / 4): number {
  return Math.exp(logIntegral((u) => {
    const g = r * r * n * Math.exp(u)
    return ((n - p - 1) / 2) * Math.log1p(g) - ((n - 1) / 2) * Math.log1p(g * (1 - r2)) + priorG(u)
  }, -14, 34))
}
/** Fator de Bayes da ANOVA de um fator (Rouder et al., 2012), com grupos de tamanhos quaisquer. `values` são os autovalores de X'X e `b` a projeção de y neles. */
export function bayesAnova(values: ArrayLike<number>, b: ArrayLike<number>, yy: number, n: number, r = 0.5): number {
  return Math.exp(logIntegral((u) => {
    const g = r * r * Math.exp(u)
    let [det, left] = [0, yy]
    for (let i = 0; i < values.length; i++) { det += Math.log1p(g * values[i]); left -= (b[i] ** 2 * g) / (1 + g * values[i]) }
    return -0.5 * det - ((n - 1) / 2) * Math.log(left / yy) + priorG(u)
  }, -14, 34))
}
const logBeta = (a: number, b: number) => logGamma(a) + logGamma(b) - logGamma(a + b)
/** Fator de Bayes da correlação (Ly, Verhagen e Wagenmakers, 2016), com a priori beta de largura 1/3. */
export function bayesR(r: number, n: number, k = 1 / 3): number {
  const [a, c] = [(n - 1) / 2, n - 0.5]
  // Verossimilhança reduzida de Jeffreys, com a série hipergeométrica 2F1(1/2, 1/2; n - 1/2; (1 + rρ)/2).
  const series = (x: number) => { let [s, term] = [1, 1]; for (let i = 0; i < 400; i++) { term *= ((0.5 + i) ** 2 * x) / ((c + i) * (i + 1)); s += term; if (term < 1e-15 * s) break } return s }
  const like = (rho: number) => a * Math.log1p(-rho * rho) - (n - 1.5) * Math.log1p(-r * rho) + Math.log(series((1 + r * rho) / 2))
  const prior = (rho: number) => (1 / k - 1) * Math.log1p(-rho * rho) - (2 / k - 1) * Math.LN2 - logBeta(1 / k, 1 / k)
  return Math.exp(logIntegral((u) => { const rho = Math.tanh(u); return like(rho) + prior(rho) + Math.log1p(-rho * rho) }, -12, 12, 2400) - like(0))
}
