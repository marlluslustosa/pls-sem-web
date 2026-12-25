import { formatNumber, type Lang, type T } from '../i18n.ts'
import { screenCite, type RefKey } from '../report/references.ts'
import type { Cell, Criterion, Status } from '../report/types.ts'

/** Peças comuns aos textos das análises feitas só com os dados. */
export const from = (ref: RefKey, text: string): Criterion => ({ text, source: screenCite(ref), ref })
export const mark = (ok: boolean): Status => (ok ? 'ok' : 'warn')
export const langOf = (t: T) => t('pt', 'en') as Lang
export const num = (v: number, t: T, digits = 2) => formatNumber(v, langOf(t), digits)
export const percent = (v: number, t: T, digits = 0) => `${num(100 * v, t, digits)}%`
export const range95 = (t: T) => [t('2,5%', '2.5%'), t('97,5%', '97.5%')]
/** Graus de liberdade por extenso. */
export const freedom = (n: number, t: T) => t(`${n} ${n === 1 ? 'grau' : 'graus'} de liberdade`, `${n} ${n === 1 ? 'degree' : 'degrees'} of freedom`)
export const cases = (n: number, excluded: number, t: T) =>
  t(`${n} casos${excluded ? `; ${excluded} com resposta em branco ${excluded === 1 ? 'ficou' : 'ficaram'} de fora` : ''}.`, `${n} cases${excluded ? `; ${excluded} with blank answers ${excluded === 1 ? 'was' : 'were'} left out` : ''}.`)
export const pvalue = (t: T) => t('Valor-p', 'P-value')
/** Fator de Bayes, sem números enormes. */
export const bayesCell = (v: number, t: T): Cell => ({ v: v > 1000 ? t('> 1.000', '> 1,000') : v < 0.001 ? t('< 0,001', '< 0.001') : v, digits: 2 })
export const bayesRule = (t: T): Criterion => from('kass1995', t('Fator de Bayes: quantas vezes os dados são mais prováveis se o efeito existe. Acima de 3, há evidência a favor do efeito; abaixo de 0,33, a favor de não haver; no meio, os dados não decidem.', 'Bayes factor: how many times more likely the data are if the effect exists. Above 3, there is evidence for the effect; below 0.33, for its absence; in between, the data do not decide.'))
/** O fator de Bayes em palavras; só fala quando acrescenta algo ao valor-p. */
export const bayesSays = (v: number, p: number, t: T): string[] =>
  p >= 0.05 && v < 1 / 3 ? [t('O fator de Bayes apoia a ausência de diferença: não é só falta de amostra.', 'The Bayes factor supports the absence of a difference: it is not just a lack of sample.')]
    : p >= 0.05 ? [t('Não achar efeito não prova que ele não existe: o fator de Bayes mostra que estes dados não decidem.', 'Not finding an effect does not prove it does not exist: the Bayes factor shows that these data do not decide.')]
      : v < 3 ? [t('O valor-p passa, mas o fator de Bayes mostra evidência fraca. Trate o resultado com cautela.', 'The p-value passes, but the Bayes factor shows weak evidence. Treat the result with caution.')] : []
/** Pequeno, médio ou grande, pelos três cortes. */
export const sizeOf = (v: number, [a, b, c]: [number, number, number], t: T): string => {
  const x = Math.abs(v)
  return x < a ? t('muito pequeno', 'very small') : x < b ? t('pequeno', 'small') : x < c ? t('médio', 'medium') : t('grande', 'large')
}
