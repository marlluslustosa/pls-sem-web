import { formatNumber, type Lang, type T } from '../i18n.ts'
import { screenCite, type RefKey } from '../report/references.ts'
import type { Criterion, Section, Status } from '../report/types.ts'
import { list2r } from './columns.ts'
import type { Inspect } from './inspect.ts'

const from = (ref: RefKey, text: string): Criterion => ({ text, source: screenCite(ref), ref })
const mark = (ok: boolean): Status => (ok ? 'ok' : 'warn')

export function inspectSection(r: Inspect, t: T): Section {
  const lang = t('pt', 'en') as Lang
  const share = (v: number) => `${formatNumber((100 * v) / r.n, lang, 1)}%`
  const rows = (list: number[]) => `${list.slice(0, 12).join(', ')}${list.length > 12 ? '…' : ''}`
  const high = r.columns.filter((c) => c.missing > 0.05 * r.n)
  const bent = r.columns.filter((c) => Math.abs(c.skewness) > 2 || Math.abs(c.kurtosis) > 2)
  const patterned = !!r.little && r.little.p < 0.05
  const missing = r.n - r.whole
  const name = r.columns.length === 1 ? r.columns[0].name : t(`${r.columns.length} colunas`, `${r.columns.length} columns`)
  return {
    id: 'inspect', group: 'data', title: t(`Exame dos dados: ${name}`, `Data check: ${name}`),
    lead: t('Procura respostas em branco, distribuições muito tortas e casos estranhos, antes de qualquer cálculo.', 'Looks for blank answers, very skewed distributions and odd cases, before any calculation.'),
    criteria: [
      from('hair2022', t('Mais de 5% de respostas em branco em uma coluna pede atenção. Assimetria e curtose em excesso entre −2 e +2 são aceitáveis.', 'More than 5% of blank answers in a column needs attention. Skewness and excess kurtosis between −2 and +2 are acceptable.')),
      ...(r.little ? [from('little1988', t('Teste de Little com valor-p acima de 0,05: as respostas em branco parecem ser por acaso, e preencher ou excluir casos pesa pouco.', "Little's test with a p-value above 0.05: the blank answers seem to be random, and filling or excluding cases matters little."))] : []),
      ...(r.far ? [from('leys2018', t('A distância de Mahalanobis mede o quanto a combinação de respostas foge do conjunto. Aqui, só aparece o caso com valor-p abaixo de 0,001.', 'The Mahalanobis distance measures how far the combination of answers is from the whole. Here, only cases with a p-value below 0.001 are shown.'))] : []),
      ...(r.mardia ? [from('mardia1970', t('Teste de Mardia: valor-p abaixo de 0,05 indica que o conjunto não segue a curva normal.', 'Mardia test: a p-value below 0.05 indicates that the set does not follow the normal curve.'))] : []),
    ],
    tables: [
      {
        title: t('Cada coluna', 'Each column'), corner: t('Coluna', 'Column'),
        columns: [t('Em branco', 'Blank'), t('Média', 'Mean'), t('Desvio-padrão', 'Standard deviation'), t('Assimetria', 'Skewness'), t('Curtose em excesso', 'Excess kurtosis'), t('Shapiro-Wilk (valor-p)', 'Shapiro-Wilk (p-value)')],
        rows: r.columns.map((c) => ({
          head: c.name,
          cells: [{ v: c.missing, digits: 0, ...(c.missing ? { status: mark(c.missing <= 0.05 * r.n) } : {}) }, { v: c.mean }, { v: c.sd }, { v: c.skewness, status: mark(Math.abs(c.skewness) <= 2) }, { v: c.kurtosis, status: mark(Math.abs(c.kurtosis) <= 2) }, { v: c.p ?? null, p: true }],
        })),
        note: t('Em escalas de resposta, o Shapiro-Wilk quase sempre fica abaixo de 0,05. Leia primeiro a assimetria e a curtose.', 'In answer scales, Shapiro-Wilk is almost always below 0.05. Read skewness and kurtosis first.'),
      },
      ...(r.far?.length ? [{
        title: t('Casos distantes dos outros', 'Cases far from the others'), corner: t('Linha', 'Row'), columns: [t('Distância', 'Distance'), t('Valor-p', 'P-value')],
        rows: r.far.slice(0, 20).map((x) => ({ head: String(x.row), cells: [{ v: x.distance, digits: 2 }, { v: x.p, p: true }] })),
        note: r.far.length > 20 ? t(`Mostra os 20 primeiros de ${r.far.length}.`, `Shows the first 20 of ${r.far.length}.`) : undefined,
      }] : []),
      ...(r.patterns.length ? [{
        title: t('Onde ficam as respostas em branco', 'Where the blank answers are'), corner: t('Colunas em branco no mesmo caso', 'Columns blank in the same case'), columns: [t('Casos', 'Cases')], detail: true,
        rows: r.patterns.map((x) => ({ head: x.missing.length === r.columns.length ? t('todas', 'all') : x.missing.join(', '), cells: [{ v: x.cases, digits: 0 }] })),
      }] : []),
      ...(r.little || r.mardia ? [{
        title: t('Testes do conjunto', 'Tests of the whole set'), corner: t('Teste', 'Test'), columns: [t('Estatística', 'Statistic'), t('Graus de liberdade', 'Degrees of freedom'), t('Valor-p', 'P-value')], detail: true,
        rows: [
          ...(r.little ? [{ head: t('Little: em branco por acaso?', 'Little: blank at random?'), cells: [{ v: r.little.stat, digits: 2 }, { v: r.little.df, digits: 0 }, { v: r.little.p, p: true, status: mark(!patterned) }] }] : []),
          ...(r.mardia ? [
            { head: t('Mardia, assimetria', 'Mardia, skewness'), cells: [{ v: r.mardia.skewStat, digits: 2 }, { v: r.mardia.skewDf, digits: 0 }, { v: r.mardia.skewP, p: true }] },
            { head: t('Mardia, curtose', 'Mardia, kurtosis'), cells: [{ v: r.mardia.kurtStat, digits: 2 }, { v: null }, { v: r.mardia.kurtP, p: true }] },
          ] : []),
        ],
      }] : []),
    ],
    advice: [
      !missing ? t(`Nenhuma resposta em branco nos ${r.n} casos.`, `No blank answers in the ${r.n} cases.`)
        : t(`${missing} casos (${share(missing)}) têm alguma resposta em branco.${high.length ? ` Passam de 5%: ${high.map((c) => c.name).join(', ')}.` : ' Nenhuma coluna passa de 5%.'}`, `${missing} cases (${share(missing)}) have some blank answer.${high.length ? ` Above 5%: ${high.map((c) => c.name).join(', ')}.` : ' No column is above 5%.'}`),
      ...(patterned ? [t('As respostas em branco seguem algum padrão. Veja quem deixou de responder e por quê antes de excluir casos.', 'The blank answers follow some pattern. See who did not answer and why before excluding cases.')] : []),
      ...(r.flat.length ? [t(`${r.flat.length === 1 ? 'Um caso marcou' : `${r.flat.length} casos marcaram`} a mesma resposta em todas as colunas (linha ${rows(r.flat)}). Pode ser falta de atenção: confira.`, `${r.flat.length === 1 ? 'One case gave' : `${r.flat.length} cases gave`} the same answer in every column (row ${rows(r.flat)}). It may be lack of attention: check.`)] : []),
      ...(r.far?.length ? [t(`${r.far.length === 1 ? 'Um caso tem' : `${r.far.length} casos têm`} uma combinação rara de respostas (linha ${rows(r.far.map((x) => x.row))}). Só exclua se houver erro ou se a pessoa não faz parte do público; relate a decisão.`, `${r.far.length === 1 ? 'One case has' : `${r.far.length} cases have`} a rare combination of answers (row ${rows(r.far.map((x) => x.row))}). Exclude only if there is an error or the person is not part of the audience; report the decision.`)] : []),
      bent.length ? t(`Distribuição muito torta em: ${bent.map((c) => c.name).join(', ')}. O PLS-SEM tolera, mas interprete com cuidado.`, `Very skewed distribution in: ${bent.map((c) => c.name).join(', ')}. PLS-SEM tolerates it, but interpret with care.`)
        : t('Nenhuma coluna tem distribuição torta a ponto de preocupar.', 'No column has a distribution skewed enough to worry about.'),
    ],
  }
}

export function inspectScript(r: Inspect, t: T, all: string): string {
  const several = r.columns.length > 1
  return `# ${t('Exame dos dados', 'Data check')}
d <- ${all}[${list2r(r.columns.map((c) => c.name))}]
print(colSums(is.na(d)))
print(sapply(d, function(v) shapiro.test(v)$p.value))
${r.little ? `# ${t('Teste de Little (requer', "Little's test (requires")} install.packages("naniar"))
if (requireNamespace("naniar", quietly = TRUE)) print(naniar::mcar_test(d))
` : ''}${several ? `x <- na.omit(d)
distancia <- mahalanobis(x, colMeans(x), cov(x))
print(sort(distancia[pchisq(distancia, ncol(x), lower.tail = FALSE) < 0.001], decreasing = TRUE))
# Mardia
z <- scale(x, scale = FALSE); g <- z %*% solve(crossprod(z) / nrow(z)) %*% t(z); n <- nrow(z); p <- ncol(z)
assimetria <- sum(g^3) / n^2; curtose <- mean(diag(g)^2)
print(c(assimetria = pchisq(n * assimetria / 6, p * (p + 1) * (p + 2) / 6, lower.tail = FALSE), curtose = 2 * pnorm(-abs((curtose - p * (p + 2)) / sqrt(8 * p * (p + 2) / n)))))
` : ''}`
}
