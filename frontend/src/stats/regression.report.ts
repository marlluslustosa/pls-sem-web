import type { T } from '../i18n.ts'
import { screenCite, type RefKey } from '../report/references.ts'
import type { Cell, Criterion, Section, Status, Table } from '../report/types.ts'
import { bayesCell, bayesRule } from './text.ts'
import { list2r, text2r, tick } from './columns.ts'
import type { Regression, RegressionOptions, Term } from './regression.ts'

const from = (ref: RefKey, text: string): Criterion => ({ text, source: screenCite(ref), ref })
export const familyName = (f: Regression['family'], t: T): string => ({
  linear: t('regressão linear', 'linear regression'), logistic: t('regressão logística', 'logistic regression'), ordinal: t('regressão ordinal', 'ordinal regression'),
  multinomial: t('regressão multinomial', 'multinomial regression'), poisson: t('regressão de Poisson', 'Poisson regression'), negbin: t('regressão binomial negativa', 'negative binomial regression'),
})[f]

export function regressionSection(r: Regression, t: T): Section {
  const linear = r.family === 'linear'
  const ratio = r.family === 'poisson' || r.family === 'negbin' ? t('Razão', 'Ratio') : t('Razão de chances', 'Odds ratio')
  const name = (x: Term) => (!x.variable ? t('(constante)', '(intercept)') : x.level ? t(`${x.variable}: ${x.level} (em relação a ${x.reference})`, `${x.variable}: ${x.level} (compared with ${x.reference})`) : x.variable)
  const uneven = !!r.checks.spread && r.checks.spread.p < 0.05
  /** Com variação desigual, a leitura passa para os erros-padrão robustos. */
  const read = (x: Term) => (uneven ? x.robust! : x)
  const sig = (x: Term) => read(x).p < 0.05
  const slopes = r.equations.flatMap((e) => e.terms.filter((x) => x.variable))
  const exp = (v: number): Cell => ({ v: Math.exp(v) })
  const boots = r.bootstrap ? [t('Bootstrap 2,5%', 'Bootstrap 2.5%'), t('Bootstrap 97,5%', 'Bootstrap 97.5%')] : []
  const boot = (x: Term, f: (v: number) => number = (v) => v): Cell[] => (r.bootstrap ? [{ v: x.boot ? f(x.boot.low) : null }, { v: x.boot ? f(x.boot.high) : null }] : [])
  const effects: Table[] = r.equations.map((e) => ({
    title: e.level ? t(`${e.level}, em comparação com ${r.levels![0]}`, `${e.level}, compared with ${r.levels![0]}`) : t('Efeito de cada variável', 'Effect of each variable'),
    corner: t('Variável', 'Variable'),
    columns: linear
      ? [t('Coeficiente', 'Coefficient'), t('Padronizado', 'Standardized'), t('Erro-padrão', 'Standard error'), t('Valor-p', 'P-value'), '2,5%', '97,5%'].map((c) => t(c, c.replace(',', '.'))).concat(boots)
      : [ratio, ...['2,5%', '97,5%'].map((c) => t(c, c.replace(',', '.'))), t('Valor-p', 'P-value'), t('Coeficiente', 'Coefficient'), t('Erro-padrão', 'Standard error'), ...boots],
    rows: e.terms.map((x) => ({
      head: name(x),
      cells: linear
        ? [{ v: x.b, strong: !!x.variable && sig(x) }, { v: x.beta ?? null }, { v: read(x).se }, { v: read(x).p, p: true }, { v: read(x).low }, { v: read(x).high }, ...boot(x)]
        : [{ ...exp(x.b), strong: !!x.variable && sig(x) }, exp(x.low), exp(x.high), { v: x.p, p: true }, { v: x.b }, { v: x.se }, ...boot(x, Math.exp)],
    })),
    note: linear
      ? t(`Coeficiente: quanto ${r.outcome} muda quando a variável sobe uma unidade, com as outras paradas. Padronizado: serve para comparar a força entre variáveis.${uneven ? ' Erros-padrão robustos (HC3).' : ''} Em negrito, valor-p abaixo de 0,05.`, `Coefficient: how much ${r.outcome} changes when the variable goes up one unit, with the others still. Standardized: used to compare strength between variables.${uneven ? ' Robust standard errors (HC3).' : ''} In bold, p-value below 0.05.`)
      : t(`Acima de 1, a variável aumenta ${r.family === 'poisson' || r.family === 'negbin' ? 'a contagem' : r.family === 'ordinal' ? 'a chance de respostas mais altas' : 'a chance'}; abaixo de 1, diminui. Um valor de 1,20 quer dizer 20% a mais por unidade. Em negrito, valor-p abaixo de 0,05.`, `Above 1, the variable increases ${r.family === 'poisson' || r.family === 'negbin' ? 'the count' : r.family === 'ordinal' ? 'the odds of higher answers' : 'the odds'}; below 1, it decreases. A value of 1.20 means 20% more per unit. In bold, p-value below 0.05.`),
  }))
  const g = r.fit
  const line = (head: string, cell: Cell) => ({ head, cells: [cell] })
  const quality: Table = {
    title: t('O modelo explica o resultado?', 'Does the model explain the outcome?'), corner: t('Medida', 'Measure'), columns: [t('Valor', 'Value')],
    rows: [
      ...(linear ? [line('R²', { v: g.r2! }), line(t('R² ajustado', 'Adjusted R²'), { v: g.adjusted! })] : [line(t('R² de Nagelkerke', 'Nagelkerke R²'), { v: g.nagelkerke! })]),
      ...(r.checks.hits ? [line(t('Área sob a curva ROC', 'Area under the ROC curve'), { v: r.checks.hits.auc, status: r.checks.hits.auc >= 0.7 ? 'ok' as const : 'warn' as const })] : []),
      line(linear ? t(`F (${g.df1}; ${g.df2})`, `F (${g.df1}, ${g.df2})`) : t(`Qui-quadrado (${g.df1})`, `Chi-square (${g.df1})`), { v: g.stat, digits: 2 }),
      line(t('Valor-p do modelo', 'Model p-value'), { v: g.p, p: true }),
      ...(r.bayes === undefined ? [] : [line(t('Fator de Bayes do conjunto', 'Bayes factor of the set'), bayesCell(r.bayes, t))]),
      line('AIC', { v: g.aic, digits: 1 }), line('BIC', { v: g.bic, digits: 1 }),
    ],
    note: t(`${r.n} casos${r.excluded ? `; ${r.excluded} com resposta em branco ${r.excluded === 1 ? 'ficou' : 'ficaram'} de fora` : ''}.`, `${r.n} cases${r.excluded ? `; ${r.excluded} with blank answers ${r.excluded === 1 ? 'was' : 'were'} left out` : ''}.`),
  }
  const a = r.added
  const steps: Table[] = a ? [{
    title: t('O que as variáveis acrescentam aos controles', 'What the variables add to the controls'), corner: t('Medida', 'Measure'), columns: [t('Só os controles', 'Controls only'), t('Com as variáveis', 'With the variables'), t('Ganho', 'Gain'), t('Valor-p do ganho', 'P-value of the gain')],
    rows: [{ head: linear ? 'R²' : t('R² de Nagelkerke', 'Nagelkerke R²'), cells: [{ v: a.before }, { v: a.after }, { v: a.after - a.before, strong: a.p < 0.05 }, { v: a.p, p: true }] }],
  }] : []
  const vif = r.equations[0].terms.filter((x) => x.vif !== undefined && x.variable)
  const highVif = vif.filter((x) => (x.vif ?? Infinity) >= 5)
  const mark = (ok: boolean): Status => (ok ? 'ok' : 'warn')
  const c = r.checks
  const checkRows = [
    ...(c.spread ? [{ head: t('Variação igual dos resíduos (Breusch-Pagan)', 'Equal spread of residuals (Breusch-Pagan)'), cells: [{ v: c.spread.stat, digits: 2 }, { v: c.spread.p, p: true, status: mark(c.spread.p >= 0.05) }] }] : []),
    ...(c.normal ? [{ head: t('Resíduos na curva normal (Shapiro-Wilk)', 'Residuals on the normal curve (Shapiro-Wilk)'), cells: [{ v: c.normal.w }, { v: c.normal.p, p: true, status: mark(c.normal.p >= 0.05) }] }] : []),
    ...(c.cook ? [{ head: t(`Caso que mais pesa (distância de Cook): linha ${c.cook.row}`, `Case with most weight (Cook's distance): row ${c.cook.row}`), cells: [{ v: c.cook.max, status: mark(c.cook.max < 1) }, { v: null }] }] : []),
    ...(c.durbinWatson !== undefined ? [{ head: 'Durbin-Watson', cells: [{ v: c.durbinWatson, digits: 2 }, { v: null }] }] : []),
    ...(c.dispersion ? [{ head: t('Variação das contagens em relação à média', 'Spread of the counts relative to the mean'), cells: [{ v: c.dispersion.ratio, digits: 2 }, { v: c.dispersion.p, p: true }] }] : []),
  ]
  const strongest = linear ? [...slopes].filter(sig).sort((x, y) => Math.abs(y.beta!) - Math.abs(x.beta!))[0] : undefined
  const h = c.hits
  return {
    id: 'regression', group: 'data', title: t(`Regressão: ${r.outcome}`, `Regression: ${r.outcome}`),
    lead: r.family === 'logistic'
      ? t(`O que muda a chance de ${r.outcome} ser “${r.levels![1]}”, e não “${r.levels![0]}”. Foi usada a regressão logística.`, `What changes the odds of ${r.outcome} being “${r.levels![1]}” rather than “${r.levels![0]}”. Logistic regression was used.`)
      : t(`O que explica ${r.outcome}, com o efeito de cada variável separado do das outras. Foi usada a ${familyName(r.family, t)}.`, `What explains ${r.outcome}, with the effect of each variable separated from the others. ${familyName(r.family, t).replace(/^./, (x) => x.toUpperCase())} was used.`),
    criteria: [
      { text: t('Valor-p abaixo de 0,05: dificilmente o efeito é só acaso.', 'P-value below 0.05: the effect is hardly just chance.'), source: '' },
      ...(uneven ? [from('hayes2007', t('A variação dos resíduos é desigual; por isso, os erros-padrão, os valores-p e os intervalos são os robustos (HC3).', 'The spread of the residuals is unequal; so the standard errors, the p-values and the intervals are the robust ones (HC3).'))] : []),
      ...(h ? [from('hosmer2013', t('Área sob a curva ROC a partir de 0,70: o modelo separa bem os dois grupos. Com 0,50, não separa nada.', 'Area under the ROC curve from 0.70: the model separates the two groups well. At 0.50, it separates nothing.'))] : []),
      ...(r.importance ? [from('azen2003', t('Importância de cada variável: o que ela acrescenta ao R², na média de todas as ordens de entrada (dominância geral).', 'Importance of each variable: what it adds to the R², on average over all orders of entry (general dominance).'))] : []),
      ...(r.bayes === undefined ? [] : [bayesRule(t)]),
      ...(c.cook ? [from('cook1977', t('Distância de Cook perto de 1 ou mais: um só caso muda o resultado; confira se ele está certo.', "Cook's distance close to 1 or above: a single case changes the result; check whether it is right."))] : []),
      ...(!linear ? [from('nagelkerke1991', t('O R² de Nagelkerke vai de 0 a 1, mas não é a parte explicada da variação, como na regressão linear.', 'The Nagelkerke R² goes from 0 to 1, but it is not the explained share of variation, as in linear regression.'))] : []),
      ...(r.family === 'negbin' ? [from('cameron2013', t('A contagem varia mais do que a regressão de Poisson supõe; por isso, foi usada a binomial negativa.', 'The count varies more than Poisson regression assumes; so the negative binomial was used.'))] : []),
    ],
    tables: [
      ...effects, quality, ...steps,
      ...(r.importance ? [{
        title: t('O que pesa mais?', 'What weighs the most?'), corner: t('Variável', 'Variable'), columns: [t('Parte do R²', 'Share of the R²'), t('Em porcentagem', 'As a percentage')],
        rows: [...r.importance].sort((x, y) => y.share - x.share).map((x) => ({ head: x.variable, cells: [{ v: x.share }, { v: `${((100 * x.share) / g.r2!).toFixed(1).replace('.', t(',', '.'))}%` }] })),
        note: t('Divide o R² entre as variáveis, mesmo quando elas se relacionam. As partes somam o R².', 'Splits the R² between the variables, even when they are related. The parts add up to the R².'),
      }] : []),
      ...(h ? [{
        title: t('Acertos', 'Hits'), corner: t('O que aconteceu', 'What happened'), detail: true, columns: [t(`Previu ${r.levels![0]}`, `Predicted ${r.levels![0]}`), t(`Previu ${r.levels![1]}`, `Predicted ${r.levels![1]}`), t('Acerto (%)', 'Hits (%)')],
        rows: h.counts.map((x, i) => ({ head: r.levels![i], cells: [{ v: x[0], digits: 0 }, { v: x[1], digits: 0 }, { v: (100 * x[i]) / (x[0] + x[1]), digits: 1 }] })),
        note: t('Previsão feita com chance acima de 50%.', 'Prediction made with a chance above 50%.'),
      }] : []),
      ...(checkRows.length ? [{ title: t('Conferência das suposições', 'Checking the assumptions'), corner: t('O que se confere', 'What is checked'), columns: [t('Valor', 'Value'), t('Valor-p', 'P-value')], detail: true, rows: checkRows, note: linear ? t('O Durbin-Watson só importa quando os casos estão em ordem de tempo; perto de 2, está bom.', 'Durbin-Watson only matters when the cases are in time order; close to 2 is good.') : undefined }] : []),
      ...(vif.length ? [{ title: t('Colinearidade (VIF)', 'Collinearity (VIF)'), corner: t('Variável', 'Variable'), columns: ['VIF'], detail: true, rows: vif.map((x) => ({ head: name(x), cells: [{ v: x.vif ?? null, digits: 2, status: mark((x.vif ?? Infinity) < 5) }] })) }] : []),
      ...(r.cuts ? [{ title: t('Cortes entre as respostas', 'Cut points between answers'), corner: t('Passagem', 'Step'), columns: [t('Valor', 'Value'), t('Erro-padrão', 'Standard error')], detail: true, rows: r.cuts.map((x) => ({ head: `${x.reference} | ${x.level}`, cells: [{ v: x.b }, { v: x.se }] })) }] : []),
    ],
    advice: [
      g.p >= 0.05 ? t('O conjunto das variáveis não explica o resultado melhor que o acaso.', 'The set of variables does not explain the outcome better than chance.')
        : linear ? t(`As variáveis explicam ${(100 * g.r2!).toFixed(1).replace('.', ',')}% da variação de ${r.outcome}.${strongest ? ` A mais forte é ${name(strongest)}.` : ''}`, `The variables explain ${(100 * g.r2!).toFixed(1)}% of the variation of ${r.outcome}.${strongest ? ` The strongest is ${name(strongest)}.` : ''}`)
          : t('O conjunto das variáveis ajuda a explicar o resultado.', 'The set of variables helps explain the outcome.'),
      ...(highVif.length ? [t(`Há variáveis que dizem quase a mesma coisa: ${highVif.map(name).join(', ')}. Tire uma delas ou junte-as antes de interpretar os coeficientes.`, `Some variables say almost the same thing: ${highVif.map(name).join(', ')}. Remove one of them or merge them before interpreting the coefficients.`)] : []),
      ...(c.cook && c.cook.max >= 1 ? [t(`A linha ${c.cook.row} dos dados pesa demais no resultado. Confira a resposta dela.`, `Row ${c.cook.row} of the data weighs too much on the result. Check its answer.`)] : []),
      ...(c.normal && c.normal.p < 0.05 && !r.bootstrap ? [t(r.n >= 100 ? 'Os resíduos fogem da curva normal, mas com esta amostra isso pesa pouco. Para confirmar, rode com bootstrapping, em Mais opções.' : 'Os resíduos fogem da curva normal e a amostra é pequena. Rode com bootstrapping, em Mais opções, e leia as faixas dele.', r.n >= 100 ? 'The residuals depart from the normal curve, but with this sample it matters little. To confirm, run with bootstrapping, in More options.' : 'The residuals depart from the normal curve and the sample is small. Run with bootstrapping, in More options, and read its ranges.')] : []),
      ...(r.sizes && Math.min(...r.sizes) < 10 * slopes.length / r.equations.length ? [t('Há poucos casos em alguma categoria do resultado para tantas variáveis. Use menos variáveis ou trate os números com cautela.', 'There are few cases in some category of the outcome for so many variables. Use fewer variables or treat the numbers with caution.')] : []),
      ...(r.family === 'ordinal' ? [t('A regressão ordinal supõe que cada variável tem o mesmo efeito em todas as passagens entre respostas.', 'Ordinal regression assumes that each variable has the same effect at every step between answers.')] : []),
      ...(r.bootstrap?.failed ? [t(`${r.bootstrap.failed} subamostras não tiveram solução e ficaram de fora.`, `${r.bootstrap.failed} subsamples had no solution and were left out.`)] : []),
      t('A regressão mostra associação. Para falar em causa, é preciso apoio da teoria e do desenho da pesquisa.', 'Regression shows association. To speak of cause, you need support from theory and research design.'),
    ],
  }
}

/** O mesmo cálculo em R, a partir de `todos`, a base inteira. */
export function regressionScript(r: Regression, o: Partial<RegressionOptions>, t: T, all: string): string {
  const names = [...r.controls, ...r.predictors]
  const categories = [...new Map(r.equations[0].terms.filter((x) => x.level).map((x) => [x.variable!, x.reference!]))]
  const right = (v: string[]) => v.map(tick).join(' + ')
  const y = tick(r.outcome)
  const call = {
    linear: `lm(${y} ~ ${right(names)}, data = d)`, logistic: `glm(${y} ~ ${right(names)}, family = binomial, data = d)`, poisson: `glm(${y} ~ ${right(names)}, family = poisson, data = d)`,
    negbin: `MASS::glm.nb(${y} ~ ${right(names)}, data = d)`, ordinal: `MASS::polr(${y} ~ ${right(names)}, data = d, Hess = TRUE)`, multinomial: `nnet::multinom(${y} ~ ${right(names)}, data = d, trace = FALSE)`,
  }[r.family]
  const robust = !!r.checks.spread && r.checks.spread.p < 0.05
  return `# ${t('Regressão', 'Regression')}: ${r.outcome.replace(/\s+/g, ' ')}
d <- na.omit(${all}[${list2r([r.outcome, ...names])}])
${r.levels ? `d[[${text2r(r.outcome)}]] <- factor(d[[${text2r(r.outcome)}]], levels = ${list2r(r.levels)}${r.family === 'ordinal' ? ', ordered = TRUE' : ''})\n` : ''}${categories.map(([v, ref]) => `d[[${text2r(v)}]] <- relevel(factor(d[[${text2r(v)}]]), ref = ${text2r(ref)})\n`).join('')}m <- ${call}
print(summary(m))
${r.family === 'linear' ? `print(confint(m))\n${r.importance ? `# ${t('Importância; requer', 'Importance; requires')} install.packages("relaimpo")\nif (requireNamespace("relaimpo", quietly = TRUE)) print(relaimpo::calc.relimp(m, type = "lmg")@lmg)\n` : ''}` : 'print(exp(cbind(coef(m))))\n'}${robust ? `# ${t('Erros-padrão robustos (HC3); requer', 'Robust standard errors (HC3); requires')} install.packages(c("sandwich", "lmtest"))
print(lmtest::coeftest(m, vcov. = sandwich::vcovHC(m, type = "HC3")))
` : ''}${r.controls.length ? `print(anova(update(m, . ~ ${right(r.controls)}), m${r.family === 'logistic' || r.family === 'poisson' ? ', test = "Chisq"' : ''}))\n` : ''}${o.samples ? `set.seed(${o.seed})
faixas <- replicate(${o.samples}, coef(update(m, data = d[sample(nrow(d), replace = TRUE), ])))
print(apply(faixas, ${r.family === 'multinomial' ? 'c(1, 2)' : '1'}, quantile, c(0.025, 0.975), na.rm = TRUE))
` : ''}`
}
