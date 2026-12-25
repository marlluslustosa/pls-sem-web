import type { T } from '../i18n.ts'
import { screenCite } from '../report/references.ts'
import type { Cell, Section } from '../report/types.ts'
import type { Pcm } from './pcm.ts'

export function pcmSection(r: Pcm, t: T, L: (id: string) => string): Section {
  const route = (x: Pcm['routes'][number]) => `${L(x.from)} → ${L(x.via)} → ${L(x.to)}`
  const cell = (v: number): Cell => ({ v: v * 100, digits: 1 })
  const reading = (v: number): Cell =>
    v < 0 ? { v: t('piora a predição', 'worsens the prediction'), status: 'warn', tag: ' ' }
      : { v: v < 0.05 ? t('contribuição fraca', 'weak contribution') : v <= 0.1 ? t('contribuição moderada', 'moderate contribution') : t('contribuição forte', 'strong contribution'), strong: v >= 0.05 }
  const worse = r.routes.filter((x) => x.pcm < 0)
  return {
    id: 'pcm', group: 'more', title: t('Contribuição do mediador (PCM)', 'Contribution of the mediator (PCM)'),
    lead: t('Mostra se conhecer o mediador ajuda a prever o resultado de pessoas novas, além do que a origem já prevê.', 'Shows whether knowing the mediator helps predict the outcome for new people, beyond what the source already predicts.'),
    criteria: [
      { source: screenCite('danks2021'), ref: 'danks2021', text: t('O PCM é a parte do erro de predição que o mediador elimina: até 5%, fraca; de 5% a 10%, moderada; acima de 10%, forte. Negativo: o mediador atrapalha a predição.', 'The PCM is the share of the prediction error that the mediator removes: up to 5%, weak; 5% to 10%, moderate; above 10%, strong. Negative: the mediator harms the prediction.') },
    ],
    tables: [
      {
        corner: t('Trajeto', 'Route'), columns: ['PCM (%)', t('Leitura', 'Reading')],
        rows: r.routes.map((x) => ({ head: route(x), cells: [cell(x.pcm), reading(x.pcm)] })),
        note: t(`Cada trajeto é estimado sozinho, com o caminho direto. ${r.folds} grupos, ${r.samples} repetições, semente ${r.seed}. Erro: RMSE.`, `Each route is estimated on its own, with the direct path. ${r.folds} folds, ${r.samples} repetitions, seed ${r.seed}. Error: RMSE.`),
      },
      {
        title: t('Erro em cada indicador', 'Error in each indicator'), corner: t('Indicador', 'Indicator'), detail: true,
        columns: [t('Trajeto', 'Route'), t('Sem o mediador', 'Without the mediator'), t('Com o mediador', 'With the mediator'), 'PCM (%)'],
        rows: r.routes.flatMap((x) => x.items.map((i) => ({ head: L(i.indicator), cells: [{ v: route(x) }, { v: i.without }, { v: i.using }, cell((i.without - i.using) / i.without)] }))),
      },
    ],
    advice: [
      ...worse.map((x) => t(`${route(x)}: a mediação pode existir nesta amostra e mesmo assim não servir para prever casos novos. Diga isso ao interpretar o efeito indireto.`, `${route(x)}: the mediation may exist in this sample and still not be useful to predict new cases. Say so when interpreting the indirect effect.`)),
      ...(r.skipped ? [t('Trajetos com constructo de ordem superior ficaram de fora.', 'Routes with a higher-order construct were left out.')] : []),
    ],
  }
}
