import { formatNumber, type Lang, type T } from '../i18n.ts'
import { screenCite, type RefKey } from '../report/references.ts'
import type { Criterion, Section, Table } from '../report/types.ts'
import type { Fimix } from './fimix.ts'
import type { Pos } from './pos.ts'

const percent = (v: number, lang: Lang) => `${formatNumber(v * 100, lang, 0)}%`
/** Tabelas iguais nas duas segmentações: caminhos por segmento e quem está em cada um. */
function shared(r: Fimix | Pos, t: T, L: (id: string) => string, lang: Lang, whole?: { r2: number[]; paths: number[] }): Table[] {
  const names = r.segments.map((_, i) => t(`Segmento ${i + 1}`, `Segment ${i + 1}`))
  const cells = (f: (s: { r2: number[]; paths: number[] }) => number) => [...(whole ? [{ v: f(whole) }] : []), ...r.segments.map((s) => ({ v: f(s) }))]
  return [
    {
      title: t('O que muda entre os segmentos', 'What changes between segments'), corner: t('Caminho', 'Path'), columns: [...(whole ? [t('Todos', 'All')] : []), ...names],
      rows: [
        ...r.paths.map(([a, b], i) => ({ head: `${L(a)} → ${L(b)}`, cells: cells((s) => s.paths[i]) })),
        ...r.targets.map((id, i) => ({ head: t(`R² de ${L(id)}`, `R² of ${L(id)}`), cells: cells((s) => s.r2[i]) })),
        { head: t('Casos', 'Cases'), cells: [...(whole ? [{ v: r.n, digits: 0 }] : []), ...r.segments.map((s) => ({ v: s.n, digits: 0 }))] },
      ],
    },
    ...(r.profiles.length ? [{
      title: t('Que coluna dos dados se parece com os segmentos?', 'Which column of the data resembles the segments?'), corner: t('Coluna', 'Column'),
      columns: [t('Ligação (V de Cramér)', 'Association (Cramér’s V)'), t('Leitura', 'Reading'), ...names],
      rows: r.profiles.map((p) => ({
        head: p.column,
        cells: [
          { v: p.v, digits: 2 }, { v: p.v >= 0.3 ? t('ajuda a explicar', 'helps to explain') : p.v >= 0.1 ? t('ligação fraca', 'weak association') : t('não explica', 'does not explain'), strong: p.v >= 0.3 },
          ...p.share.map((s) => { const at = s.indexOf(Math.max(...s)); return { v: `${p.names[at]}: ${percent(s[at], lang)}` } }),
        ],
      })),
      note: t('Em cada segmento, o grupo mais comum da coluna.', 'In each segment, the most common group of the column.'),
    }] : []),
  ]
}
const naming = (r: Fimix | Pos, t: T): string => {
  const best = r.profiles[0]
  return best && best.v >= 0.3
    ? t(`${best.column} acompanha os segmentos. Use Comparar grupos com essa coluna para testar a diferença.`, `${best.column} follows the segments. Use Compare groups with that column to test the difference.`)
    : t('Nenhuma coluna dos dados explica bem os segmentos. Sem saber quem são essas pessoas, é difícil usar o achado: trate-o como exploratório.', 'No column of the data explains the segments well. Without knowing who these people are, the finding is hard to use: treat it as exploratory.')
}
const after = (t: T) => t('Os segmentos foram formados com estes mesmos dados. Se os comparar depois, os valores-p ficam otimistas; confirme com dados novos quando puder.', 'The segments were formed with these same data. If you compare them afterwards, the p-values are optimistic; confirm with new data when you can.')

export function fimixSection(r: Fimix, t: T, L: (id: string) => string): Section {
  const lang: Lang = t('pt', 'en') as Lang
  const from = (ref: RefKey, text: string): Criterion => ({ text, source: screenCite(ref), ref })
  const least = (k: 'aic3' | 'aic4' | 'bic' | 'caic' | 'mdl5') => r.fits.reduce((a, b) => (b[k] < a[k] ? b : a)).k
  const sol = r.fits.find((f) => f.k === r.segments.length)
  const small = r.segments.some((s) => s.n < r.minimum)
  const blurred = (sol?.entropy ?? 1) < 0.5
  const one = r.chosen === 1
  return {
    id: 'fimix', group: 'more', title: t('Grupos escondidos (FIMIX-PLS)', 'Hidden groups (FIMIX-PLS)'),
    lead: one && !r.agree
      ? t(`Os critérios não concordam: o AIC3 aponta ${least('aic3')} segmentos e o CAIC, ${least('caic')}. O BIC, mais prudente, fica com um só modelo.`, `The criteria disagree: AIC3 points to ${least('aic3')} segments and CAIC to ${least('caic')}. BIC, more cautious, keeps a single model.`)
      : one
      ? t('Não apareceu sinal claro de grupos escondidos: um só modelo descreve bem todos os casos.', 'No clear sign of hidden groups appeared: a single model describes all cases well.')
      : t(`Os dados combinam melhor com ${r.chosen} grupos de pessoas, com caminhos diferentes entre si, do que com um só.`, `The data fit ${r.chosen} groups of people better, with different paths, than a single one.`),
    criteria: [
      from('sarstedt2011', t('Quando o AIC3 e o CAIC apontam o mesmo número de segmentos, use esse número. O menor valor de cada critério é o melhor.', 'When AIC3 and CAIC point to the same number of segments, use that number. The lowest value of each criterion is the best.')),
      from('hair2016fimix', t('Entropia acima de 0,50: os segmentos estão bem separados. Descarte soluções com segmentos pequenos demais.', 'Entropy above 0.50: the segments are well separated. Discard solutions with segments that are too small.')),
    ],
    tables: [
      {
        title: t('Quantos grupos há?', 'How many groups are there?'), corner: t('Segmentos', 'Segments'), columns: ['AIC3', 'CAIC', 'BIC', 'AIC4', 'MDL5', t('Entropia', 'Entropy')],
        rows: r.fits.map((f) => ({ head: String(f.k), cells: [...(['aic3', 'caic', 'bic', 'aic4', 'mdl5'] as const).map((k) => ({ v: f[k], digits: 1, strong: least(k) === f.k })), { v: f.entropy, digits: 2 }] })),
        note: t(`Em negrito, o melhor número segundo cada critério. ${r.samples} partidas para cada número, semente ${r.seed}.`, `In bold, the best number according to each criterion. ${r.samples} starts for each number, seed ${r.seed}.`),
      },
      ...(r.segments.length > 1 ? shared(r, t, L, lang).map((x, i) => (one && i === 0 ? { ...x, title: t('Como ficariam dois segmentos', 'What two segments would look like') } : x)).map((x) => ({ ...x, detail: one })) : []),
    ],
    advice: [
      ...(one && !r.agree ? [t('Não escreva que não há grupos escondidos. Escreva que os critérios divergiram e que se manteve um só modelo, e mostre a tabela.', 'Do not write that there are no hidden groups. Write that the criteria diverged and that a single model was kept, and show the table.')] : one ? [t('Diga no trabalho que a heterogeneidade não observada foi verificada com o FIMIX-PLS e não apareceu.', 'State in the paper that unobserved heterogeneity was checked with FIMIX-PLS and did not appear.')] : [
        ...(r.agree ? [] : [t('O AIC3 e o CAIC não concordam. Vale aqui o número do BIC, com cautela: compare também um segmento a mais e um a menos.', 'AIC3 and CAIC disagree. The number from BIC is used here, with caution: also compare one segment more and one fewer.')]),
        ...(small ? [t(`Há segmento com menos de ${r.minimum} casos, pouco para tantas setas. Não interprete os caminhos dele.`, `There is a segment with fewer than ${r.minimum} cases, too few for so many arrows. Do not interpret its paths.`)] : []),
        ...(blurred ? [t('A entropia está abaixo de 0,50: muitos casos poderiam estar em qualquer segmento.', 'Entropy is below 0.50: many cases could belong to any segment.')] : []),
        naming(r, t), after(t),
      ]),
      ...(r.failed ? [t(`${r.failed} partidas não chegaram a uma solução aproveitável e ficaram de fora.`, `${r.failed} starts did not reach a usable solution and were left out.`)] : []),
      ...(r.plain ? [t('O cálculo usa os escores do PLS-SEM padrão, porque o PLS consistente não tem escores próprios.', 'The calculation uses the scores of standard PLS-SEM, because consistent PLS has no scores of its own.')] : []),
    ],
    ...(one ? {} : { segment: 'fimix' as const, next: { analysis: 'pos' as const, question: t('E se os grupos forem formados para o modelo explicar o máximo?', 'What if the groups are formed so that the model explains the most?') } }),
  }
}

export function posSection(r: Pos, t: T, L: (id: string) => string): Section {
  const lang: Lang = t('pt', 'en') as Lang
  const k = r.segments.length
  const mean = r.whole.r2.map((_, j) => r.segments.reduce((a, s) => a + s.n * s.r2[j], 0) / r.n)
  const small = r.segments.some((s) => s.n < r.minimum)
  return {
    id: 'pos', group: 'more', title: r.method ? t('Segmentos pelos resíduos (REBUS-PLS)', 'Residual-based segments (REBUS-PLS)') : t('Segmentos pela predição (PLS-POS)', 'Prediction-oriented segments (PLS-POS)'),
    lead: r.method ? t(`Cada caso foi para o segmento cujo modelo o descreve melhor, entre ${k}, na mensuração e nos caminhos.`, `Each case went to the segment whose model describes it best, out of ${k}, in the measurement and in the paths.`) : t(`Os casos foram divididos em ${k} segmentos, trocando um de lugar por vez enquanto o modelo explicasse mais. A mensuração também pode mudar entre eles.`, `The cases were split into ${k} segments, moving one at a time as long as the model explained more. The measurement may also change between them.`),
    criteria: [
      r.method ? { source: screenCite('espositovinzi2008'), ref: 'espositovinzi2008', text: t('O método parte de um agrupamento dos resíduos e realoca os casos até quase ninguém mudar de segmento. Só vale para constructos reflexivos.', 'The method starts from a clustering of the residuals and reallocates the cases until almost nobody changes segment. It only holds for reflective constructs.') } : { source: screenCite('becker2013'), ref: 'becker2013', text: t('O método forma os segmentos que mais elevam o R². Serve para constructos reflexivos e formativos.', 'The method forms the segments that raise the R² the most. It works for reflective and formative constructs.') },
      { source: t('Observação', 'Remark'), text: t('Dividir os casos sempre aumenta o R², mesmo sem grupo nenhum. Um R² maior não prova que os segmentos existem; confira antes no FIMIX.', 'Splitting the cases always increases the R², even without any groups. A higher R² does not prove that the segments exist; check FIMIX first.') },
    ],
    tables: [
      ...shared(r, t, L, lang, r.whole),
      {
        title: t('Quanto o modelo passa a explicar', 'How much more the model explains'), corner: t('Constructo', 'Construct'), detail: true, columns: [t('R² sem dividir', 'R² without splitting'), t('R² médio nos segmentos', 'Average R² in the segments')],
        rows: r.targets.map((id, j) => ({ head: L(id), cells: [{ v: r.whole.r2[j] }, { v: mean[j] }] })),
        note: r.method ? t('Média ponderada pelo tamanho. O método não usa sorteio.', 'Average weighted by size. The method uses no random draws.') : t(`Média ponderada pelo tamanho. ${r.samples} partidas, semente ${r.seed}; ${r.same} chegaram praticamente ao mesmo resultado da melhor.`, `Average weighted by size. ${r.samples} starts, seed ${r.seed}; ${r.same} reached practically the same result as the best.`),
      },
    ],
    advice: [
      ...(!r.method && r.same < 2 && r.samples > 1 ? [t('Só uma partida chegou ao melhor resultado. Aumente as partidas antes de confiar nesta divisão.', 'Only one start reached the best result. Increase the starts before trusting this split.')] : []),
      ...(small ? [t(`Há segmento com menos de ${r.minimum} casos, pouco para tantas setas. Tente menos segmentos.`, `There is a segment with fewer than ${r.minimum} cases, too few for so many arrows. Try fewer segments.`)] : []),
      naming(r, t), after(t),
      ...(r.dropped ? [t('Os termos de moderação ficaram fora deste cálculo.', 'Moderation terms were left out of this calculation.')] : []),
      ...(r.plain ? [t('O cálculo usa o PLS-SEM padrão.', 'The calculation uses standard PLS-SEM.')] : []),
    ],
    segment: 'pos',
  }
}
