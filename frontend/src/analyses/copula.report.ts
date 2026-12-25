import { formatNumber, type Lang, type T } from '../i18n.ts'
import { screenCite, type RefKey } from '../report/references.ts'
import type { Cell, Criterion, Section, Table } from '../report/types.ts'
import type { Copula } from './copula.ts'

export function copulaSection(r: Copula, t: T, L: (id: string) => string): Section {
  const lang: Lang = t('pt', 'en') as Lang
  const from = (ref: RefKey, text: string): Criterion => ({ text, source: screenCite(ref), ref })
  type P = Copula['single'][number]
  const arrow = (p: P) => `${L(p.from)} → ${L(p.to)}`
  const found = (p: P) => (p.term.p ?? 1) < 0.05
  const power = new Map(r.sources.map((s) => [s.id, s.power]))
  const strong = (p: P) => power.get(p.from) === 'enough'
  const reading = (p: P): Cell =>
    found(p) ? { v: strong(p) ? t('sinal de endogeneidade', 'sign of endogeneity') : t('sinal de endogeneidade, com teste fraco', 'sign of endogeneity, with a weak test'), status: 'warn', tag: ' ' }
      : strong(p) ? { v: t('sem sinal de endogeneidade', 'no sign of endogeneity'), status: 'ok', tag: ' ' }
      : { v: t('o teste não consegue dizer', 'the test cannot tell') }
  const table = (list: P[], title: string, extra: Partial<Table> = {}): Table => ({
    title, corner: t('Caminho', 'Path'),
    columns: [t('Efeito no modelo', 'Effect in the model'), t('Efeito corrigido', 'Corrected effect'), t('Termo da cópula', 'Copula term'), t('Valor-p da cópula', 'Copula p-value'), t('Leitura', 'Reading')],
    rows: list.map((p) => ({ head: arrow(p), cells: [{ v: p.original }, { v: p.corrected.original }, { v: p.term.original }, { v: p.term.p, p: true }, reading(p)] })), ...extra,
  })
  const flagged = r.single.filter(found)
  const caught = (r.hausman ?? []).filter((p) => p.strength >= 10 && found(p))
  const mute = r.single.filter((p) => !found(p) && !strong(p))
  return {
    id: 'copula', group: 'more', title: t('Endogeneidade', 'Endogeneity'),
    lead: t('Um caminho pode estar inflado ou escondido porque algo que você não mediu influencia a origem e o destino ao mesmo tempo. Aqui se procura esse sinal, chamado endogeneidade.', 'A path may be inflated or hidden because something you did not measure influences both the source and the target. Here we look for that sign, called endogeneity.'),
    criteria: [
      from('hult2018', t('Valor-p da cópula abaixo de 0,05: há sinal de endogeneidade naquele caminho.', 'Copula p-value below 0.05: there is a sign of endogeneity in that path.')),
      from('becker2022', t('O teste só funciona se a origem não tiver distribuição normal e a amostra for grande: evite com 200 casos ou menos; de 400 a 1.000, exige assimetria forte (perto de 2); acima de 1.000, assimetria de 0,77 ou mais.', 'The test only works if the source is not normally distributed and the sample is large: avoid it with 200 cases or fewer; from 400 to 1,000 it needs strong skewness (close to 2); above 1,000, skewness of 0.77 or more.')),
      ...(r.hausman ? [from('hausman1978', t('Valor-p de Hausman abaixo de 0,05: o efeito muda quando se usam só os instrumentos, sinal de endogeneidade.', 'Hausman p-value below 0.05: the effect changes when only the instruments are used, a sign of endogeneity.')), from('staiger1997', t('Instrumentos com F abaixo de 10 são fracos, e o teste não é confiável.', 'Instruments with F below 10 are weak, and the test is not reliable.'))] : []),
      from('liengaard2025', t('O termo da cópula usa a função acumulada ajustada, com menos viés em modelos com intercepto. Não se recomenda o método para origens com poucas categorias.', 'The copula term uses the adjusted cumulative function, with less bias in models with an intercept. The method is not recommended for sources with few categories.')),
    ],
    tables: [
      {
        title: t('1. O teste funciona com estes dados?', '1. Does the test work with these data?'), corner: t('Origem', 'Source'),
        columns: [t('Assimetria', 'Skewness'), t('Valores diferentes', 'Distinct values'), t('Força do teste', 'Strength of the test')],
        rows: r.sources.map((s) => ({ head: L(s.id), cells: [
          { v: s.skewness, digits: 2 }, { v: s.values, digits: 0 },
          s.power === 'enough' ? { v: t('suficiente', 'sufficient'), status: 'ok', tag: ' ' } : { v: s.power === 'weak' ? t('fraca', 'weak') : t('fraca: poucas categorias', 'weak: few categories'), status: 'warn', tag: ' ' },
        ] })),
        note: t(`Com ${r.n} casos.`, `With ${r.n} cases.`),
      },
      table(r.single, t('2. Há sinal de endogeneidade?', '2. Is there a sign of endogeneity?'), { note: t(`Uma origem corrigida por vez, em regressões com os escores do modelo. ${r.samples} subamostras, semente ${r.seed}.`, `One source corrected at a time, in regressions with the model scores. ${r.samples} subsamples, seed ${r.seed}.`) }),
      ...(r.hausman ? [{
        title: t('3. E com a ajuda dos outros constructos?', '3. And with help from the other constructs?'), corner: t('Caminho', 'Path'),
        columns: [t('Efeito no modelo', 'Effect in the model'), t('Efeito corrigido', 'Corrected effect'), t('Valor-p de Hausman', 'Hausman p-value'), t('Força (F)', 'Strength (F)'), t('Leitura', 'Reading')],
        rows: r.hausman.map((p) => ({ head: arrow(p), cells: [
          { v: p.original }, { v: p.corrected.original }, { v: p.term.p, p: true }, { v: p.strength, digits: 1 },
          p.strength < 10 ? { v: t('instrumentos fracos: não dá para dizer', 'weak instruments: cannot tell') }
            : found(p) ? { v: t('sinal de endogeneidade', 'sign of endogeneity'), status: 'warn' as const, tag: ' ' } : { v: t('sem sinal de endogeneidade', 'no sign of endogeneity'), status: 'ok' as const, tag: ' ' },
        ] })),
        note: t(`Outro teste, que não depende da distribuição. Instrumentos: ${[...new Set(r.hausman.flatMap((p) => p.instruments))].map(L).join(', ')}. Só vale se eles afetam o destino apenas por meio da origem, como o seu desenho supõe ao não ter a seta direta.`, `Another test, which does not depend on the distribution. Instruments: ${[...new Set(r.hausman.flatMap((p) => p.instruments))].map(L).join(', ')}. It only holds if they affect the target solely through the source, as your drawing assumes by not having the direct arrow.`),
      } satisfies Table] : []),
      ...(r.joint.length ? [table(r.joint, t('Todas as origens corrigidas juntas', 'All sources corrected together'), { detail: true, note: t('Verificação extra: com muitas cópulas juntas, os efeitos ficam menos precisos.', 'Extra check: with many copulas together, the effects become less precise.') })] : []),
    ],
    advice: [
      ...flagged.map((p) => t(`${arrow(p)}: pense no que ficou de fora e pode causar os dois, como idade, renda ou experiência. Se tiver a variável, inclua-a no modelo como controle. O efeito corrigido, ${formatNumber(p.corrected.original, lang)}, serve só de comparação.`, `${arrow(p)}: think of what was left out and may cause both, such as age, income or experience. If you have the variable, add it to the model as a control. The corrected effect, ${formatNumber(p.corrected.original, lang)}, is for comparison only.`)),
      ...caught.map((p) => t(`${arrow(p)}: pelo teste de Hausman, pode faltar uma causa comum ou uma seta direta de ${p.instruments.map(L).join(', ')} para ${L(p.to)}. Reveja a teoria.`, `${arrow(p)}: by the Hausman test, a common cause or a direct arrow from ${p.instruments.map(L).join(', ')} to ${L(p.to)} may be missing. Review the theory.`)),
      ...(mute.length ? [t('Onde o teste não consegue dizer, não escreva que não há endogeneidade. Escreva que os dados não permitem testá-la por cópulas e defenda pela teoria as variáveis incluídas.', 'Where the test cannot tell, do not write that there is no endogeneity. Write that the data do not allow testing it with copulas and use theory to justify the variables included.')] : []),
      ...(r.skipped.length ? [t(`Sem teste, por ter só dois valores: ${r.skipped.map(L).join(', ')}.`, `Not tested, for having only two values: ${r.skipped.map(L).join(', ')}.`)] : []),
      ...(r.plain ? [t('O teste usa os escores do PLS-SEM padrão, porque o PLS consistente não tem escores próprios.', 'The test uses the scores of standard PLS-SEM, because consistent PLS has no scores of its own.')] : []),
    ],
  }
}
