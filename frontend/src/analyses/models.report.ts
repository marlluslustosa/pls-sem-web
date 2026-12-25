import type { T } from '../i18n.ts'
import { screenCite, type RefKey } from '../report/references.ts'
import type { Cell, Criterion, Section, Table } from '../report/types.ts'
import type { Models } from './models.ts'

export function modelsSection(r: Models, t: T, L: (id: string) => string): Section {
  const from = (ref: RefKey, text: string): Criterion => ({ text, source: screenCite(ref), ref })
  const best = r.outcomes.map((o) => o.models.reduce((a, b) => ((b.bic ?? Infinity) < (a.bic ?? Infinity) ? b : a)))
  const predicts = (o: Models['outcomes'][number], i: number): Cell => {
    const m = o.models[i]
    if (!i) return { v: t('modelo atual', 'current model') }
    if (m.loss === null || m.p === null) return { v: t('não se aplica', 'not applicable') }
    if (m.p >= 0.05) return { v: t('empata com o atual', 'ties with the current one') }
    return m.loss < o.models[0].loss! ? { v: t('prevê melhor', 'predicts better'), strong: true } : { v: t('prevê pior', 'predicts worse') }
  }
  const table = (o: Models['outcomes'][number], q: number): Table => ({
    title: t(`Quem explica melhor ${L(o.construct)}?`, `Which one explains ${L(o.construct)} better?`), corner: t('Modelo', 'Model'),
    columns: ['BIC', t('Chance de ser o melhor', 'Chance of being the best'), t('Erro de predição', 'Prediction error'), t('Valor-p', 'P-value'), t('Predição', 'Prediction')],
    rows: o.models.map((m, i) => ({
      head: m.name,
      cells: [{ v: m.bic, digits: 1, strong: m === best[q] }, { v: m.bicWeight === null ? null : 100 * m.bicWeight, digits: 1 }, { v: m.loss }, { v: m.p, p: true }, predicts(o, i)],
    })),
    note: t('Chance em %, só entre estes modelos. O valor-p compara o erro de predição com o do modelo atual.', 'Chance in %, among these models only. The p-value compares the prediction error with that of the current model.'),
  })
  const advice = r.outcomes.map((o, q) => {
    const b = best[q]
    const sure = (b.bicWeight ?? 0) >= 0.95
    return sure
      ? t(`Para ${L(o.construct)}, fique com “${b.name}”: menor BIC, com folga.`, `For ${L(o.construct)}, keep “${b.name}”: lowest BIC, by a clear margin.`)
      : t(`Para ${L(o.construct)}, “${b.name}” tem o menor BIC, mas outro modelo chega perto. Decida pela teoria.`, `For ${L(o.construct)}, “${b.name}” has the lowest BIC, but another model comes close. Let theory decide.`)
  })
  return {
    id: 'models', group: 'more', title: t('Comparar modelos', 'Compare models'),
    lead: t('Mais setas quase sempre aumentam o R². Aqui vence o modelo que explica bem com menos peças e que prevê casos novos.', 'More arrows almost always increase the R². Here the winner is the model that explains well with fewer pieces and predicts new cases.'),
    criteria: [
      from('sharma2019', t('Prefira o modelo com o menor BIC. O valor pode ser negativo: −150 é menor que −140.', 'Prefer the model with the lowest BIC. The value may be negative: −150 is lower than −140.')),
      from('danks2020', t('Quando nenhum modelo tem quase toda a chance, a escolha é incerta: relate os rivais.', 'When no model holds almost all of the chance, the choice is uncertain: report the rivals.')),
      from('liengaard2021', t('CVPAT: valor-p abaixo de 0,05 indica que os dois modelos preveem de forma diferente.', 'CVPAT: a p-value below 0.05 indicates that the two models predict differently.')),
    ],
    tables: [
      ...r.outcomes.map(table),
      ...r.outcomes.map((o): Table => ({
        title: t(`${L(o.construct)}: outros critérios`, `${L(o.construct)}: other criteria`), corner: t('Modelo', 'Model'), detail: true,
        columns: [t('Preditores', 'Predictors'), t('R² ajustado', 'Adjusted R²'), 'AIC', t('Peso pelo AIC (%)', 'Weight by AIC (%)'), t('Estatística t', 't statistic')],
        rows: o.models.map((m) => ({ head: m.name, cells: [{ v: m.predictors, digits: 0 }, { v: m.r2adj }, { v: m.aic, digits: 1 }, { v: m.aicWeight === null ? null : 100 * m.aicWeight, digits: 1 }, { v: m.t, digits: 2 }] })),
        note: t(`Mesmos ${r.n} casos em todos os modelos. Predição com 10 grupos e ${r.samples} repetições, semente ${r.seed}.`, `Same ${r.n} cases in all models. Prediction with 10 folds and ${r.samples} repetitions, seed ${r.seed}.`),
      })),
    ],
    advice: [...advice, ...(r.consistent ? [t('O BIC usa o R² do PLS consistente; a predição usa os escores do PLS-SEM padrão.', 'The BIC uses the R² of consistent PLS; the prediction uses the scores of standard PLS-SEM.')] : [])],
  }
}
