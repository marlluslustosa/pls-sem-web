import type { T } from '../i18n.ts'
import { screenCite, type RefKey } from '../report/references.ts'
import type { Cell, Criterion, Section, Table } from '../report/types.ts'
import type { Models } from './models.ts'

export function modelsSection(r: Models, t: T, L: (id: string) => string): Section {
  const from = (ref: RefKey, text: string): Criterion => ({ text, source: screenCite(ref), ref })
  const s = r.search
  const rivals = r.outcomes.length > 0
  const changed: Table[] = s ? [
    {
      title: t('Alguma seta a mais ou a menos melhoraria o modelo?', 'Would one more or one fewer arrow improve the model?'), corner: t('Mudança', 'Change'), detail: rivals && !s.changes.length,
      columns: [t('Queda no BIC', 'Drop in BIC'), t('Evidência', 'Evidence')],
      rows: s.changes.slice(0, 10).map((c) => ({
        head: `${c.kind === 'add' ? t('Acrescentar', 'Add') : t('Retirar', 'Remove')} ${L(c.from)} → ${L(c.to)}`,
        cells: [{ v: -c.gain, digits: 1 }, { v: c.gain <= -10 ? t('muito forte', 'very strong') : c.gain <= -6 ? t('forte', 'strong') : t('positiva', 'positive') }],
      })),
      note: s.changes.length
        ? t(`Foram testadas ${s.tried} mudanças, uma por vez; aparecem as que reduzem o BIC em 2 ou mais. É uma busca nos seus dados, não um teste: só use o que a teoria apoia e confirme em outra amostra.`, `${s.tried} changes were tested, one at a time; those that reduce the BIC by 2 or more are shown. It is a search in your data, not a test: only use what theory supports and confirm it in another sample.`)
        : t(`Nenhuma. Foram testadas ${s.tried} mudanças, uma por vez, e nenhuma reduz o BIC em 2 ou mais.`, `None. ${s.tried} changes were tested, one at a time, and none reduces the BIC by 2 or more.`),
    },
    ...(s.reversible.length ? [{
      title: t('Que setas os dados não conseguem orientar?', 'Which arrows can the data not orient?'), corner: t('Seta', 'Arrow'), detail: rivals, columns: [t('Também caberia', 'Would also fit')],
      rows: s.reversible.map(([a, b]) => ({ head: `${L(a)} → ${L(b)}`, cells: [{ v: `${L(b)} → ${L(a)}` }] })),
      note: t('Com os constructos medidos do mesmo jeito, inverter uma destas setas deixa o modelo equivalente: ele se ajusta igual às correlações entre os constructos. O sentido vem da teoria ou da ordem no tempo, não do ajuste.', 'With the constructs measured the same way, reversing one of these arrows leaves the model equivalent: it fits the correlations between the constructs equally well. The direction comes from theory or from the order in time, not from the fit.'),
    }] : []),
  ] : []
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
    lead: !rivals ? t('Procura o que mudaria no seu modelo. Para comparar com um rival, duplique o modelo, mude os caminhos na cópia e calcule de novo.', 'Looks for what would change in your model. To compare it with a rival, duplicate the model, change the paths in the copy and calculate again.') : t('Mais setas quase sempre aumentam o R². Aqui vence o modelo que explica bem com menos peças e que prevê casos novos.', 'More arrows almost always increase the R². Here the winner is the model that explains well with fewer pieces and predicts new cases.'),
    criteria: [
      from('sharma2019', t('Prefira o modelo com o menor BIC. O valor pode ser negativo: −150 é menor que −140.', 'Prefer the model with the lowest BIC. The value may be negative: −150 is lower than −140.')),
      ...(rivals ? [from('danks2020', t('Quando nenhum modelo tem quase toda a chance, a escolha é incerta: relate os rivais.', 'When no model holds almost all of the chance, the choice is uncertain: report the rivals.')), from('liengaard2021', t('CVPAT: valor-p abaixo de 0,05 indica que os dois modelos preveem de forma diferente.', 'CVPAT: a p-value below 0.05 indicates that the two models predict differently.'))] : []),
      ...(s ? [from('raftery1995', t('Queda no BIC: de 2 a 6 é evidência positiva; de 6 a 10, forte; acima de 10, muito forte.', 'Drop in BIC: from 2 to 6 is positive evidence; from 6 to 10, strong; above 10, very strong.')), from('maccallum1992', t('Mudar o modelo seguindo os dados pode só ajustar o acaso desta amostra. Diga no trabalho que a mudança foi exploratória.', 'Changing the model by following the data may only fit the chance of this sample. State in the paper that the change was exploratory.'))] : []),
      ...(s?.reversible.length ? [from('lee1990', t('Uma seta pode ser invertida quando os outros antecedentes do destino são os mesmos da origem.', 'An arrow may be reversed when the other antecedents of the target are the same as those of the source.'))] : []),
    ],
    tables: [
      ...r.outcomes.map(table),
      ...changed,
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
