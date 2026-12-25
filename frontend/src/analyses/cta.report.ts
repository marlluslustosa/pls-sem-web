import { listing } from '../document/blocks.ts'
import type { T } from '../i18n.ts'
import { screenCite, type RefKey } from '../report/references.ts'
import type { Cell, Criterion, Section } from '../report/types.ts'
import type { Cta } from './cta.ts'

export function ctaSection(r: Cta, t: T, L: (id: string) => string): Section {
  const from = (ref: RefKey, text: string): Criterion => ({ text, source: screenCite(ref), ref })
  type C = Cta['constructs'][number]
  const names = (ids: string[]) => listing(ids.map(L), t('e', 'and') as 'e' | 'and')
  const rejected = (c: C) => c.significant > 0
  const reading = (c: C): Cell =>
    c.mode === 'A'
      ? rejected(c) ? { v: t('os dados contrariam o reflexivo', 'the data contradict reflective'), status: 'warn', tag: ' ' } : { v: t('compatível com reflexivo', 'compatible with reflective'), status: 'ok', tag: ' ' }
      : rejected(c) ? { v: t('compatível com formativo', 'compatible with formative'), status: 'ok', tag: ' ' } : { v: t('também poderia ser reflexivo', 'could also be reflective') }
  const label = (y: C['tetrads'][number]) => {
    const [a, b, c, d] = y.items.map(L)
    return y.kind === 1 ? `${a}·${b} × ${c}·${d} − ${a}·${c} × ${b}·${d}` : y.kind === 2 ? `${a}·${b} × ${c}·${d} − ${a}·${d} × ${b}·${c}` : `${a}·${c} × ${b}·${d} − ${a}·${d} × ${b}·${c}`
  }
  const wrong = r.constructs.filter((c) => c.mode === 'A' && rejected(c))
  const doubt = r.constructs.filter((c) => c.mode === 'B' && !rejected(c))
  return {
    id: 'cta', group: 'more', title: t('Reflexivo ou formativo (CTA-PLS)', 'Reflective or formative (CTA-PLS)'),
    lead: t('Se os itens são reflexo de uma mesma causa, as covariâncias entre eles seguem um padrão. Aqui se verifica se os seus dados seguem esse padrão.', 'If the items reflect the same cause, the covariances among them follow a pattern. Here we check whether your data follow that pattern.'),
    criteria: [
      from('gudergan2008', t('Uma ou mais tétrades diferentes de zero: os dados contrariam a mensuração reflexiva. Nenhuma: são compatíveis com ela.', 'One or more tetrads different from zero: the data contradict reflective measurement. None: they are compatible with it.')),
      from('bollen2000', t('A escolha entre reflexivo e formativo é da teoria. O teste só diz se os dados a contrariam.', 'The choice between reflective and formative belongs to theory. The test only tells whether the data contradict it.')),
    ],
    tables: [
      ...(r.constructs.length ? [{
        title: t('Os dados combinam com o tipo de mensuração?', 'Do the data match the type of measurement?'), corner: t('Constructo', 'Construct'),
        columns: [t('No seu modelo', 'In your model'), t('Tétrades testadas', 'Tetrads tested'), t('Diferentes de zero', 'Different from zero'), t('Itens emprestados', 'Borrowed items'), t('Leitura', 'Reading')],
        rows: r.constructs.map((c) => ({
          head: L(c.construct),
          cells: [{ v: c.mode === 'A' ? t('reflexivo', 'reflective') : t('formativo', 'formative') }, { v: c.tetrads.length, digits: 0 }, { v: c.significant, digits: 0 }, { v: c.donor ? `${names(c.borrowed)} (${L(c.donor)})` : t('nenhum', 'none') }, reading(c)],
        })),
        note: t(`O teste exige quatro itens. Quem tem dois ou três recebe emprestados os que faltam de um constructo vizinho. Valores-p com a correção de Benjamini e Hochberg, a 5%. ${r.samples} subamostras, semente ${r.seed}.`, `The test needs four items. Constructs with two or three borrow the missing ones from a neighboring construct. P-values with the Benjamini-Hochberg correction, at 5%. ${r.samples} subsamples, seed ${r.seed}.`),
      }] : []),
      ...r.constructs.map((c) => ({
        title: t(`Tétrades de ${L(c.construct)}`, `Tetrads of ${L(c.construct)}`), corner: t('Tétrade', 'Tetrad'), detail: true,
        columns: [t('Valor', 'Value'), t('IC 2,5%', 'CI 2.5%'), t('IC 97,5%', 'CI 97.5%'), t('Valor-p', 'P-value'), t('Valor-p corrigido', 'Corrected p-value')],
        rows: c.tetrads.map((y) => ({ head: label(y), cells: [{ v: y.value }, { v: y.low }, { v: y.high }, { v: y.p, p: true }, { v: y.adjusted, p: true, strong: y.adjusted <= 0.05 }] })),
        note: t('Calculadas com os itens padronizados. São duas por conjunto de quatro itens, inclusive as que se deduzem de outras; programas que listam só as independentes mostram menos linhas.', 'Computed with standardized items. There are two per set of four items, including those that follow from others; software that lists only the independent ones shows fewer rows.'),
      })),
    ],
    advice: [
      ...wrong.map((c) => c.donor
        ? t(`${L(c.construct)}: a rejeição pode vir de ${names(c.borrowed)}, que pertence a ${L(c.donor)}. Não mude a mensuração só por este teste.`, `${L(c.construct)}: the rejection may come from ${names(c.borrowed)}, which belongs to ${L(c.donor)}. Do not change the measurement because of this test alone.`)
        : t(`${L(c.construct)}: releia os itens. Se cada um traz uma parte diferente do conceito, o constructo é formativo. Se todos dizem o mesmo com outras palavras, mantenha o reflexivo e procure itens com redação parecida demais.`, `${L(c.construct)}: reread the items. If each brings a different part of the concept, the construct is formative. If all say the same in other words, keep it reflective and look for items worded too similarly.`)),
      ...doubt.map((c) => t(`${L(c.construct)}: o teste não contraria o reflexivo, mas isso não prova que ele esteja errado como formativo. Mantenha a escolha se a teoria a sustenta.`, `${L(c.construct)}: the test does not contradict reflective measurement, but that does not prove formative is wrong. Keep the choice if theory supports it.`)),
      ...(r.skipped.length ? [t(`Sem teste: ${names(r.skipped)}. Faltam itens, ou um vizinho que possa emprestá-los.`, `Not tested: ${names(r.skipped)}. There are too few items, or no neighbor that can lend them.`)] : []),
      ...(r.higher.length ? [t(`${names(r.higher)}: o teste foi feito nas dimensões, e não no constructo de ordem superior.`, `${names(r.higher)}: the test was run on the dimensions, not on the higher-order construct.`)] : []),
    ],
  }
}
