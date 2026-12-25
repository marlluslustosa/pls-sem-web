import type { T } from '../i18n.ts'
import type { Section } from '../report/types.ts'
import type { AnalysisId, OptionsOf, ResultOf } from './compute.ts'
import { curvesSection } from './curves.report.ts'
import { exactFitSection } from './exactFit.report.ts'
import { groupsSection } from './groups.report.ts'
import { modelsSection } from './models.report.ts'
import { ncaSection } from './nca.report.ts'

export interface NumberField {
  key: string
  label: string
  hint: string
  min: number
  max: number
  step?: number
}
/** Como uma análise aparece: nome, janela de opções e parte do relatório. */
interface Definition<O, R> {
  name: string
  /** A dúvida do pesquisador que ela resolve; é o título na janela Mais análises. */
  question: string
  /** O que ela responde, em linguagem simples. */
  lead: string
  defaults: O
  fields: NumberField[]
  sections(r: R, label: (id: string) => string): Section[]
}
const seedField = (t: T): NumberField => ({
  key: 'seed', label: t('Semente aleatória', 'Random seed'), min: 1, max: 2e9, hint: t('A mesma semente repete exatamente o mesmo resultado.', 'The same seed reproduces exactly the same result.'),
})

/** Só o que depende do idioma e do formato dos números é montado na hora. */
export function describeAnalyses(t: T): { [K in AnalysisId]: Definition<OptionsOf<K>, ResultOf<K>> } {
  return {
    exactFit: {
      name: t('Teste de ajuste exato', 'Exact fit test'),
      question: t('O desajuste do modelo é só acaso?', 'Is the model misfit just chance?'),
      lead: t('Mostra se a diferença entre o modelo e os dados poderia ser só obra do acaso.', 'Shows whether the difference between the model and the data could be due to chance alone.'),
      defaults: { samples: 1000, seed: 123 },
      fields: [
        { key: 'samples', label: t('Subamostras', 'Subsamples'), min: 100, max: 10000, step: 100, hint: t('Com 1.000 já se tem uma boa resposta. Use mais no resultado final.', '1,000 already give a good answer. Use more for the final result.') },
        seedField(t),
      ],
      sections: (r) => [exactFitSection(r, t)],
    },
    curves: {
      name: t('Relações em curva', 'Curved relationships'),
      question: t('Os caminhos são mesmo em linha reta?', 'Are the paths really straight lines?'),
      lead: t('Testa se algum efeito perde força, cresce ou muda de direção ao longo da escala.', 'Tests whether any effect weakens, grows or changes direction along the scale.'),
      defaults: { samples: 1000, seed: 123 },
      fields: [
        { key: 'samples', label: t('Subamostras', 'Subsamples'), min: 100, max: 10000, step: 100, hint: t('Com 1.000 já se tem uma boa resposta. Use mais no resultado final.', '1,000 already give a good answer. Use more for the final result.') },
        seedField(t),
      ],
      sections: (r, label) => [curvesSection(r, t, label)],
    },
    models: {
      name: t('Comparar modelos', 'Compare models'),
      question: t('Qual dos meus modelos é o melhor?', 'Which of my models is the best?'),
      lead: t('Compara este modelo com os outros do projeto que explicam o mesmo resultado.', 'Compares this model with the others in the project that explain the same outcome.'),
      defaults: { samples: 10, seed: 123 },
      fields: [
        { key: 'samples', label: t('Repetições da predição', 'Prediction repetitions'), min: 1, max: 100, hint: t('Dez já dão uma resposta estável.', 'Ten already give a stable answer.') },
        seedField(t),
      ],
      sections: (r, label) => [modelsSection(r, t, label)],
    },
    nca: {
      name: t('Condições necessárias (NCA)', 'Necessary conditions (NCA)'),
      question: t('O que não pode faltar para o resultado acontecer?', 'What cannot be missing for the outcome to happen?'),
      lead: t('Descobre o mínimo de cada constructo sem o qual o resultado não aparece, por melhor que esteja o resto.', 'Finds the minimum of each construct without which the outcome does not appear, however good the rest may be.'),
      defaults: { samples: 10000, seed: 123 },
      fields: [
        { key: 'samples', label: t('Permutações', 'Permutations'), min: 100, max: 50000, step: 100, hint: t('10.000 já servem para o resultado final e levam poucos segundos.', '10,000 are enough for the final result and take a few seconds.') },
        seedField(t),
      ],
      sections: (r, label) => [ncaSection(r, t, label)],
    },
    groups: {
      name: t('Comparar grupos', 'Compare groups'),
      question: t('O modelo muda de um grupo para outro?', 'Does the model change from one group to another?'),
      lead: t('Separa os casos por uma coluna dos dados, como gênero ou turma, e mostra se os caminhos mudam.', 'Splits the cases by a column of the data, such as gender or class, and shows whether the paths change.'),
      defaults: { samples: 1000, seed: 123, column: '', a: '', b: '' },
      fields: [
        { key: 'samples', label: t('Sorteios', 'Draws'), min: 100, max: 10000, step: 100, hint: t('Com 1.000 já se tem uma boa resposta. Use 5.000 ou mais no resultado final.', '1,000 already give a good answer. Use 5,000 or more for the final result.') },
        seedField(t),
      ],
      sections: (r, label) => [groupsSection(r, t, label)],
    },
  }
}
/** Definição sem tipos específicos, para quem trata todas do mesmo jeito. */
export const definitionOf = (id: AnalysisId, t: T) => describeAnalyses(t)[id] as unknown as Definition<Record<string, unknown>, unknown>
export { analysisIds, sectionOf, type AnalysisId } from './compute.ts'
