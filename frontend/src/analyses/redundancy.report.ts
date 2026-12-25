import type { T } from '../i18n.ts'
import { MAIN, screenCite } from '../report/references.ts'
import type { Section } from '../report/types.ts'
import type { Redundancy } from './redundancy.ts'

export function redundancySection(r: Redundancy, t: T, L: (id: string) => string): Section {
  const v = r.path.original
  const good = v >= 0.7
  const name = L(r.construct)
  return {
    id: 'redundancy', group: 'more', title: t('Análise de redundância', 'Redundancy analysis'),
    lead: t(`Verifica se os itens formativos de ${name} cobrem o conceito inteiro: juntos, eles precisam prever a pergunta geral ${r.column}.`, `Checks whether the formative items of ${name} cover the whole concept: together, they must predict the overall question ${r.column}.`),
    criteria: [
      { source: screenCite(MAIN), ref: MAIN, text: t('Caminho de 0,70 ou mais entre o constructo formativo e a medida global: há validade convergente.', 'Path of 0.70 or more between the formative construct and the global measure: there is convergent validity.') },
      { source: screenCite('cheah2018'), ref: 'cheah2018', text: t('Uma pergunta única, que resuma o conceito, basta como medida global.', 'A single question that summarizes the concept is enough as the global measure.') },
    ],
    tables: [{
      corner: t('Caminho', 'Path'), columns: [t('Coeficiente', 'Coefficient'), t('IC 2,5%', 'CI 2.5%'), t('IC 97,5%', 'CI 97.5%'), 'R²'],
      rows: [{ head: `${name} → ${r.column}`, cells: [{ v, status: good ? 'ok' : 'bad' }, { v: r.path.low }, { v: r.path.high }, { v: v * v }] }],
      note: t(`${r.n} casos, ${r.samples} subamostras, semente ${r.seed}.`, `${r.n} cases, ${r.samples} subsamples, seed ${r.seed}.`),
    }],
    advice: good ? [] : [
      ...(v < 0 ? [t(`O caminho é negativo: confira se ${r.column} está na mesma direção dos itens.`, `The path is negative: check whether ${r.column} points in the same direction as the items.`)] : []),
      t(`Falta parte do conceito nos itens de ${name}, ou ${r.column} pergunta outra coisa. Releia os dois antes de seguir para os pesos.`, `Part of the concept is missing from the items of ${name}, or ${r.column} asks something else. Reread both before moving on to the weights.`),
    ],
  }
}
