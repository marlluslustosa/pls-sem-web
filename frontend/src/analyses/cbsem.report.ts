import type { T } from '../i18n.ts'
import { productItems } from '../core/semChecks.ts'
import type { Coefficient, Sem } from '../core/sem.ts'
import { screenCite, type RefKey } from '../report/references.ts'
import type { Cell, Criterion, Section, Status, Table } from '../report/types.ts'
import type { Cbsem } from './cbsem.ts'
import { num } from '../stats/text.ts'
import { holds, type Invariance, type Level } from './invariance.ts'

const from = (ref: RefKey, text: string): Criterion => ({ text, source: screenCite(ref), ref })
const judge = (ok: boolean): Status => (ok ? 'ok' : 'warn')

export function cbsemSection(r: Cbsem, t: T, label: (id: string) => string): Section {
  const L = (id: string) => productItems(id)?.map(label).join(' × ') ?? label(id)
  const products = r.full.coefficients.some((c) => c.kind === 'load' && productItems(c.to))
  const { steps, miiv, equations } = r.checks
  const strange = equations.filter((e) => e.sargan && e.sargan.p < 0.05)
  const worse = !!r.difference && r.difference.p < 0.05
  const f = r.full.fit
  const good = (x: Sem['fit']) => [x.cfi >= 0.95, x.tli >= 0.95, x.rmsea <= 0.06, x.srmr <= 0.08]
  const passed = good(f).filter(Boolean).length
  const columns = r.same ? [r.full] : [r.measurement, r.full]
  const row = (head: string, get: (x: Sem['fit']) => Cell) => ({ head, cells: columns.map((x) => get(x.fit)) })
  const pick = (kind: Coefficient['kind']) => r.full.coefficients.flatMap((c, i) => (c.kind === kind ? [{ c, i }] : []))
  const range = (i: number): Cell[] => (r.bootstrap ? [{ v: r.bootstrap.limits[i][0] }, { v: r.bootstrap.limits[i][1] }] : [])
  const limits = r.bootstrap ? ['2,5%', '97,5%'].map((x) => t(x, x.replace(',', '.'))) : []
  const paths = pick('path')
  const sig = (p: number | null) => p !== null && p < 0.05
  const flips = paths.filter(({ c, i }) => r.pls[i] !== null && sig(c.p) && Math.sign(r.pls[i]!) !== Math.sign(c.standard))
  const top = r.full.suggestions.filter((s) => s.index > 3.84)
  const name = (s: Sem['suggestions'][number]) => (s.kind === 'load' ? t(`${L(s.from)} também medir ${L(s.to)}`, `${L(s.from)} also measuring ${L(s.to)}`) : t(`resíduos de ${L(s.from)} e ${L(s.to)} ligados`, `residuals of ${L(s.from)} and ${L(s.to)} linked`))
  const compare: Table = {
    title: t('Os caminhos nos dois métodos', 'The paths in both methods'), corner: t('Caminho', 'Path'),
    columns: ['PLS-SEM', 'CB-SEM', t('Erro-padrão', 'Standard error'), t('Valor-p', 'P-value'), ...limits],
    rows: paths.map(({ c, i }) => ({ head: `${L(c.from)} → ${L(c.to)}`, cells: [{ v: r.pls[i] }, { v: c.standard, strong: sig(c.p) }, { v: c.standardSe }, { v: c.p, p: true }, ...range(i)] })),
    note: t('Coeficientes padronizados. Erro-padrão e valor-p são do CB-SEM; em negrito, valor-p abaixo de 0,05.', 'Standardized coefficients. Standard error and p-value come from CB-SEM; in bold, p-value below 0.05.'),
  }
  const [stepped, solved] = [steps.some((v) => v !== null), equations.length > 0]
  const others: Table = {
    title: t('O resultado depende do jeito de calcular?', 'Does the result depend on how it is calculated?'), corner: t('Caminho', 'Path'), detail: true,
    columns: ['CB-SEM', ...(stepped ? [t('Em duas etapas (SAM)', 'In two steps (SAM)')] : []), ...(solved ? [t('Por instrumentos (MIIV)', 'By instruments (MIIV)'), t('Valor-p de Sargan', 'Sargan p-value')] : [])],
    rows: paths.map(({ c, i }) => {
      const s = equations.find((e) => e.to === c.to)?.sargan
      return { head: `${L(c.from)} → ${L(c.to)}`, cells: [{ v: c.standard }, ...(stepped ? [{ v: steps[i] }] : []), ...(solved ? [{ v: miiv[i] }, { v: s ? s.p : null, p: true }] : [])] }
    }),
    note: [
      ...(stepped ? [t('SAM mede os constructos primeiro e calcula os caminhos depois.', 'SAM measures the constructs first and calculates the paths afterwards.')] : []),
      ...(solved ? [t('MIIV resolve cada constructo de destino sozinho, sem espalhar um erro do desenho pelo resto; ele oscila mais quando os constructos são muito parecidos.', 'MIIV solves each target construct on its own, without spreading a drawing error to the rest; it varies more when the constructs are very similar.')] : []),
    ].join(' '),
  }
  const gone = r.sparse?.paths.filter((x) => x.kept === 0) ?? []
  const lean: Table[] = r.sparse ? [{
    title: t('Que setas se sustentam em um modelo mais enxuto?', 'Which arrows hold in a leaner model?'), corner: t('Caminho', 'Path'), detail: true, columns: [t('Todas as setas', 'All arrows'), t('Modelo enxuto', 'Lean model'), t('Situação', 'Status')],
    rows: r.sparse.paths.map((x) => ({ head: `${L(x.from)} → ${L(x.to)}`, cells: [{ v: x.full }, { v: x.kept || null }, { v: x.kept ? t('fica', 'stays') : t('sai', 'leaves') }] })),
    note: t(`Uma penalidade tira as setas mais fracas, e vence o desenho de menor BIC: ${num(r.sparse.bic.best, t, 1)}, contra ${num(r.sparse.bic.full, t, 1)} com todas. É exploratório: seta que sai não prova ausência de efeito, e hipótese do trabalho não se apaga por isso.`, `A penalty removes the weakest arrows, and the drawing with the lowest BIC wins: ${num(r.sparse.bic.best, t, 1)}, against ${num(r.sparse.bic.full, t, 1)} with all. It is exploratory: an arrow that leaves does not prove absence of effect, and a hypothesis of the paper is not erased because of it.`),
  }] : []
  return {
    id: 'cbsem', group: 'more', title: t('PLS-SEM e CB-SEM lado a lado', 'PLS-SEM and CB-SEM side by side'),
    lead: t('Calcula o mesmo desenho pelo método baseado em covariância, o do AMOS e do lavaan. Ele supõe que cada constructo é um fator comum e mede se o modelo reproduz os seus dados.', 'Calculates the same drawing by the covariance-based method, the one in AMOS and lavaan. It assumes that each construct is a common factor and measures whether the model reproduces your data.'),
    criteria: [
      from('hu1999', t('Bom ajuste: CFI e TLI perto de 0,95 ou mais, RMSEA perto de 0,06 ou menos e SRMR perto de 0,08 ou menos. São referências, não regras fixas.', 'Good fit: CFI and TLI close to 0.95 or above, RMSEA close to 0.06 or below and SRMR close to 0.08 or below. They are references, not fixed rules.')),
      from('yuan2000', t('O qui-quadrado e os erros-padrão têm correção para dados que não seguem a curva normal, comum em escalas de resposta.', 'The chi-square and the standard errors are corrected for data that do not follow the normal curve, common in answer scales.')),
      ...(r.difference ? [from('satorra2001', t('Diferença entre o modelo completo e só a mensuração: com valor-p abaixo de 0,05, os caminhos que o desenho deixou de fora fazem falta.', 'Difference between the full model and the measurement only: with a p-value below 0.05, the paths left out of the drawing are missed.'))] : []),
      ...(products ? [from('marsh2004', t('A moderação entra como um constructo medido por produtos de itens, em pares: o mais forte com o mais forte.', 'Moderation enters as a construct measured by products of items, in pairs: the strongest with the strongest.'))] : []),
      ...(stepped && paths.length ? [from('rosseel2024', t('Medir primeiro e calcular os caminhos depois protege contra erros do desenho.', 'Measuring first and calculating the paths afterwards protects against drawing errors.'))] : []),
      ...(equations.some((e) => e.sargan) ? [from('bollen1996', t('Valor-p de Sargan abaixo de 0,05: algo no desenho não combina com os dados naquele constructo.', 'Sargan p-value below 0.05: something in the drawing does not match the data at that construct.'))] : []),
      ...(r.sparse ? [from('jacobucci2016', t('Penalidade (lasso adaptativo): empurra para zero as setas que pouco ajudam. Serve para explorar modelos com muitas setas.', 'Penalty (adaptive lasso): pushes to zero the arrows that help little. It is meant to explore models with many arrows.'))] : []),
      ...(r.bootstrap ? [from('bollen1992', t('Valor-p de Bollen-Stine acima de 0,05: a diferença entre o modelo e os dados cabe no acaso.', 'Bollen-Stine p-value above 0.05: the difference between the model and the data fits chance.'))] : []),
    ],
    tables: [
      {
        title: t('O modelo reproduz os dados?', 'Does the model reproduce the data?'), corner: t('Medida', 'Measure'),
        columns: r.same ? [t('Valor', 'Value')] : [t('Só a mensuração (CFA)', 'Measurement only (CFA)'), t('Modelo completo', 'Full model')],
        rows: [
          row('CFI', (x) => ({ v: x.cfi, status: judge(x.cfi >= 0.95) })), row('TLI', (x) => ({ v: x.tli, status: judge(x.tli >= 0.95) })),
          row('RMSEA', (x) => ({ v: x.rmsea, status: judge(x.rmsea <= 0.06) })), row('SRMR', (x) => ({ v: x.srmr, status: judge(x.srmr <= 0.08) })),
          row(t('Qui-quadrado corrigido', 'Corrected chi-square'), (x) => ({ v: x.chi2 / x.scaling, digits: 2 })), row(t('Graus de liberdade', 'Degrees of freedom'), (x) => ({ v: x.df, digits: 0 })), row(t('Valor-p', 'P-value'), (x) => ({ v: x.p, p: true })),
          ...(r.difference ? [{ head: t('Valor-p da diferença entre os dois', 'P-value of the difference between the two'), cells: [{ v: null }, { v: r.difference.p, p: true, status: judge(!worse) }] }] : []),
          ...(r.bootstrap ? [{ head: t('Valor-p de Bollen-Stine', 'Bollen-Stine p-value'), cells: [...(r.same ? [] : [{ v: null }]), { v: r.bootstrap.bollenStine, p: true }] }] : []),
        ],
        note: t(`${r.full.n} casos completos. Em amostras grandes, o valor-p quase sempre fica baixo; por isso, leia primeiro as quatro medidas de cima.`, `${r.full.n} complete cases. In large samples, the p-value is almost always low; so read the first four measures first.`),
      },
      ...(paths.length ? [compare, ...(stepped || solved ? [others] : []), ...lean] : []),
      {
        title: t('Cargas nos dois métodos', 'Loadings in both methods'), corner: t('Indicador', 'Indicator'), detail: true,
        columns: [t('Constructo', 'Construct'), 'PLS-SEM', 'CB-SEM', t('Erro-padrão', 'Standard error'), t('Valor-p', 'P-value'), ...limits],
        rows: pick('load').map(({ c, i }) => ({ head: L(c.to), cells: [{ v: L(c.from) }, { v: r.pls[i] }, { v: c.standard }, { v: c.standardSe }, { v: c.p, p: true }, ...range(i)] })),
        note: t('No PLS-SEM as cargas costumam ser maiores, porque o constructo é feito dos próprios itens.', 'In PLS-SEM loadings tend to be higher, because the construct is made of the items themselves.'),
      },
      {
        title: t('Constructos no CB-SEM', 'Constructs in CB-SEM'), corner: t('Constructo', 'Construct'), detail: true,
        columns: ['AVE', t('Confiabilidade composta', 'Composite reliability'), 'R²'],
        rows: r.full.factors.map((x) => ({ head: L(x.id), cells: [{ v: x.ave }, { v: x.omega }, { v: r.full.r2[x.id] ?? null }] })),
      },
      ...(top.length ? [{
        title: t('Onde o modelo mais se afasta dos dados', 'Where the model departs most from the data'), corner: t('O que o modelo não prevê', 'What the model does not predict'), detail: true,
        columns: [t('Índice de modificação', 'Modification index'), t('Valor que teria', 'Value it would have')],
        rows: top.slice(0, 10).map((s) => ({ head: name(s), cells: [{ v: s.index, digits: 2 }, { v: s.change }] })),
        note: t('O índice diz quanto o qui-quadrado cairia ao incluir a ligação. Só mude o modelo com motivo teórico: seguir a lista ajusta o modelo a esta amostra, não ao fenômeno.', 'The index tells how much the chi-square would drop by including the link. Change the model only for a theoretical reason: following the list fits the model to this sample, not to the phenomenon.'),
      }] : []),
      {
        title: t('Maiores resíduos', 'Largest residuals'), corner: t('Par de indicadores', 'Pair of indicators'), detail: true, columns: [t('Correlação que sobrou', 'Leftover correlation')],
        rows: r.full.residuals.slice(0, 10).map((x) => ({ head: `${L(x.a)} · ${L(x.b)}`, cells: [{ v: x.value }] })),
      },
      {
        title: t('Outras medidas de ajuste', 'Other fit measures'), corner: t('Medida', 'Measure'), detail: true,
        columns: r.same ? [t('Valor', 'Value')] : [t('Só a mensuração (CFA)', 'Measurement only (CFA)'), t('Modelo completo', 'Full model')],
        rows: [
          row(t('RMSEA, limite inferior (90%)', 'RMSEA, lower limit (90%)'), (x) => ({ v: x.rmseaLow })), row(t('RMSEA, limite superior (90%)', 'RMSEA, upper limit (90%)'), (x) => ({ v: x.rmseaHigh })),
          row(t('Qui-quadrado sem correção', 'Uncorrected chi-square'), (x) => ({ v: x.chi2, digits: 2 })), row(t('Fator de correção', 'Correction factor'), (x) => ({ v: x.scaling })), row('AIC', (x) => ({ v: x.aic, digits: 1 })), row('BIC', (x) => ({ v: x.bic, digits: 1 })),
        ],
      },
    ],
    advice: [
      passed === 4 ? t('As quatro medidas principais indicam bom ajuste.', 'The four main measures indicate good fit.')
        : t(`${passed} das quatro medidas principais ${passed === 1 ? 'fica' : 'ficam'} na faixa de bom ajuste. Veja nas cargas e na lista de ligações onde está a diferença.`, `${passed} of the four main measures ${passed === 1 ? 'is' : 'are'} in the good-fit range. See in the loadings and in the list of links where the difference is.`),
      ...(worse ? [t('O modelo completo reproduz os dados pior que a mensuração sozinha: falta algum caminho entre os constructos. Veja na teoria qual ligação ficou de fora.', 'The full model reproduces the data worse than the measurement alone: some path between the constructs is missing. See in the theory which link was left out.')] : []),
      ...(strange.length ? [t(`Pelo teste de Sargan, algo no desenho não combina com os dados em: ${strange.map((e) => L(e.to)).join(', ')}.`, `By the Sargan test, something in the drawing does not match the data at: ${strange.map((e) => L(e.to)).join(', ')}.`)] : []),
      ...(gone.length ? [t(`Exploração: em um modelo mais enxuto, sairiam ${gone.map((x) => `${L(x.from)} → ${L(x.to)}`).join(', ')}.`, `Exploration: in a leaner model, these would leave: ${gone.map((x) => `${L(x.from)} → ${L(x.to)}`).join(', ')}.`)] : []),
      ...(flips.length ? [t(`Os dois métodos discordam do sinal em: ${flips.map(({ c }) => `${L(c.from)} → ${L(c.to)}`).join(', ')}. Não conclua nada sobre esses caminhos sem olhar a colinearidade.`, `The two methods disagree on the sign of: ${flips.map(({ c }) => `${L(c.from)} → ${L(c.to)}`).join(', ')}. Do not conclude anything about these paths without looking at collinearity.`)] : []),
      ...(r.full.improper.length ? [t(`Solução imprópria: há variância negativa ou correlação acima de 1 em ${r.full.improper.map((x) => x.split('|').map(L).join(' e ')).join('; ')}. Não use estes números antes de rever esses constructos.`, `Improper solution: there is a negative variance or a correlation above 1 in ${r.full.improper.map((x) => x.split('|').map(L).join(' and ')).join('; ')}. Do not use these numbers before reviewing these constructs.`)] : []),
      t('Escolha o método pelo objetivo da pesquisa, antes de ver os resultados: PLS-SEM para prever e explorar; CB-SEM para testar uma teoria de fatores comuns.', 'Choose the method by the purpose of the research, before seeing the results: PLS-SEM to predict and explore; CB-SEM to test a theory of common factors.'),
      ...(r.bootstrap?.failed ? [t(`${r.bootstrap.failed} subamostras não tiveram solução e ficaram de fora.`, `${r.bootstrap.failed} subsamples had no solution and were left out.`)] : []),
    ],
  }
}

export function invarianceSection(r: Invariance, t: T, L: (id: string) => string): Section {
  const names: Record<Level, [string, string]> = {
    configural: [t('1. Mesma forma (configural)', '1. Same form (configural)'), t('os mesmos itens medem os mesmos constructos', 'the same items measure the same constructs')],
    metric: [t('2. Mesmas cargas (métrica)', '2. Same loadings (metric)'), t('os itens pesam o mesmo: dá para comparar caminhos', 'the items weigh the same: paths can be compared')],
    scalar: [t('3. Mesmos interceptos (escalar)', '3. Same intercepts (scalar)'), t('o ponto de partida é o mesmo: dá para comparar médias', 'the starting point is the same: means can be compared')],
    strict: [t('4. Mesmos resíduos (estrita)', '4. Same residuals (strict)'), t('até o erro de medida é igual', 'even the measurement error is the same')],
  }
  const n = r.a.n + r.b.n
  const few = n <= 300
  const first = r.steps.findIndex((s) => !holds(s, n))
  const reached = first < 0 ? r.steps.length - 1 : first - 1
  const shape = r.steps[0].cfi >= 0.95 && r.steps[0].rmsea <= 0.06
  const groups = [r.a, r.b].map((g) => `${r.column}: ${g.name} (n = ${g.n})`)
  return {
    id: 'invariance', group: 'more', title: t('Invariância da mensuração', 'Measurement invariance'),
    lead: t(`Verifica se as perguntas querem dizer o mesmo em ${groups[0]} e ${groups[1]}. Cada passo exige mais igualdade que o anterior; pare no primeiro que falhar.`, `Checks whether the questions mean the same in ${groups[0]} and ${groups[1]}. Each step requires more equality than the previous one; stop at the first one that fails.`),
    criteria: [
      from('hu1999', t('O primeiro passo precisa de bom ajuste: CFI perto de 0,95 ou mais e RMSEA perto de 0,06 ou menos.', 'The first step needs good fit: CFI close to 0.95 or above and RMSEA close to 0.06 or below.')),
      ...(few
        ? [from('chen2007', t('Com até 300 casos, cada passo seguinte se sustenta se o CFI não cair mais que 0,005 e o RMSEA não subir mais que 0,010 em relação ao anterior.', 'With up to 300 cases, each following step holds if the CFI does not drop more than 0.005 and the RMSEA does not rise more than 0.010 from the previous one.'))]
        : [
            from('cheung2002', t('Cada passo seguinte se sustenta se o CFI não cair mais que 0,01 em relação ao anterior.', 'Each following step holds if the CFI does not drop more than 0.01 from the previous one.')),
            from('chen2007', t('E se o RMSEA não subir mais que 0,015.', 'And if the RMSEA does not rise more than 0.015.')),
          ]),
      ...(r.shifts?.length ? [from('nye2011', t('dMACS: o tamanho da mudança em cada item. Diz se a diferença importa, e não só se existe.', 'dMACS: the size of the change in each item. It says whether the difference matters, not only whether it exists.'))] : []),
      { ...from('satorra2001', t('O valor-p da diferença do qui-quadrado também aparece, mas em amostras grandes ele acusa diferenças sem importância.', 'The p-value of the chi-square difference is also shown, but in large samples it flags unimportant differences.')), other: true },
    ],
    tables: [
      {
        corner: t('Passo', 'Step'), columns: ['CFI', 'RMSEA', t('Mudança do CFI', 'Change in CFI'), t('Mudança do RMSEA', 'Change in RMSEA'), t('Valor-p da diferença', 'P-value of the difference'), t('Leitura', 'Reading')],
        rows: r.steps.map((s, i) => ({
          head: names[s.level][0],
          cells: [{ v: s.cfi }, { v: s.rmsea }, { v: s.change?.cfi ?? null }, { v: s.change?.rmsea ?? null }, { v: s.change && Number.isFinite(s.change.p) ? s.change.p : null, p: true },
            i > reached ? { v: i === reached + 1 ? t('não se sustenta', 'does not hold') : t('não se aplica', 'not applicable'), status: i === reached + 1 ? 'warn' as const : undefined, tag: ' ' } : shape ? { v: names[s.level][1], status: 'ok' as const, tag: ' ' } : i ? { v: t('depende do passo 1', 'depends on step 1') } : { v: t('ajuste abaixo do recomendado', 'fit below the recommended'), status: 'warn' as const, tag: ' ' }],
        })),
        note: t('Modelo de fatores comuns por máxima verossimilhança, com correção para dados não normais.', 'Common factor model by maximum likelihood, with correction for nonnormal data.'),
      },
      ...(shape && reached >= 2 ? [{
        title: t('As médias mudam?', 'Do the means change?'), corner: t('Constructo', 'Construct'), columns: [t('Diferença', 'Difference'), t('Valor-p', 'P-value')],
        rows: r.means.map((m) => ({ head: L(m.id), cells: [{ v: m.value, strong: m.p < 0.05 }, { v: m.p, p: true }] })),
        note: t(`Quanto ${r.b.name} fica acima ou abaixo de ${r.a.name}, em desvios-padrão.`, `How much ${r.b.name} is above or below ${r.a.name}, in standard deviations.`),
      }] : []),
      ...(shape && first > 0 && r.worst.some((w) => w.level === r.steps[first].level) ? [{
        title: t('Itens que mais mudam entre os grupos', 'Items that change most between the groups'), corner: t('Indicador', 'Indicator'), columns: [t('Constructo', 'Construct'), t('Melhora do qui-quadrado', 'Chi-square improvement')],
        rows: r.worst.filter((w) => w.level === r.steps[first].level).map((w) => ({ head: L(w.item), cells: [{ v: L(w.factor) }, { v: w.index, digits: 2 }] })),
        note: t('Quanto o ajuste melhora ao deixar só esse item livre. Compare a redação dele nos dois grupos.', 'How much the fit improves by leaving only this item free. Compare its wording in both groups.'),
      }] : []),
      ...(r.shifts?.length ? [{
        title: t('Quanto cada item muda de um grupo para o outro?', 'How much does each item change from one group to the other?'), corner: t('Indicador', 'Indicator'), detail: first < 0 || first > 2, columns: [t('Constructo', 'Construct'), 'dMACS'],
        rows: r.shifts.map((s) => ({ head: L(s.item), cells: [{ v: L(s.factor) }, s.anchor ? { v: t('base da comparação', 'base of the comparison') } : { v: s.value, digits: 2 }] })),
        note: t('Quanto a resposta esperada muda só por a pessoa ser do outro grupo, com o mesmo nível do constructo, em desvios-padrão do item. A base é o item que deixa os outros mais parecidos. Zero é nenhuma mudança.', 'How much the expected answer changes only because the person is from the other group, at the same level of the construct, in standard deviations of the item. The base is the item that makes the others most alike. Zero is no change.'),
      }] : []),
    ],
    advice: [
      !shape ? t('Mesmo com os grupos livres, o ajuste fica abaixo do recomendado. Reveja a mensuração antes de falar em invariância; as mudanças dos passos seguintes ficam na tabela só para consulta.', 'Even with the groups free, the fit is below the recommended. Review the measurement before discussing invariance; the changes of the next steps stay in the table for reference only.')
        : reached >= 2 ? t('Pode comparar caminhos e médias entre os grupos.', 'You can compare paths and means between the groups.')
          : reached === 1 ? t('Pode comparar caminhos, mas não médias.', 'You can compare paths, but not means.')
            : t('Não compare os grupos: os itens não pesam o mesmo nos dois.', 'Do not compare the groups: the items do not weigh the same in both.'),
      t('Esta é a verificação do CB-SEM. Para comparar caminhos no PLS-SEM, use o MICOM, em Comparar grupos.', 'This is the CB-SEM check. To compare paths in PLS-SEM, use MICOM, in Compare groups.'),
    ],
  }
}
