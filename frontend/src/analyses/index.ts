import type { T } from '../i18n.ts'
import type { Section } from '../report/types.ts'
import type { AnalysisId, OptionsOf, ResultOf } from './compute.ts'
import { copulaSection } from './copula.report.ts'
import { ctaSection } from './cta.report.ts'
import { curvesSection } from './curves.report.ts'
import { exactFitSection } from './exactFit.report.ts'
import { groupsSection } from './groups.report.ts'
import { modelsSection } from './models.report.ts'
import { ncaSection } from './nca.report.ts'
import { pcmSection } from './pcm.report.ts'
import { cbsemSection, invarianceSection } from './cbsem.report.ts'
import { qcaSection } from './qca.report.ts'
import { redundancySection } from './redundancy.report.ts'
import { nestedSection } from './nested.report.ts'
import { simulationSection } from './simulation.report.ts'
import { treeSection } from './tree.report.ts'
import { fimixSection, posSection } from './segments.report.ts'

export interface NumberField {
  key: string
  label: string
  hint: string
  min: number
  max: number
  step?: number
  /** Raro: fica em Mais opções. */
  more?: boolean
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
    cta: {
      name: t('Reflexivo ou formativo (CTA-PLS)', 'Reflective or formative (CTA-PLS)'),
      question: t('Meus constructos são mesmo reflexivos?', 'Are my constructs really reflective?'),
      lead: t('Verifica se os itens de cada constructo se comportam como reflexo de uma mesma causa.', 'Checks whether the items of each construct behave as reflections of the same cause.'),
      defaults: { samples: 1000, seed: 123 },
      fields: [
        { key: 'samples', label: t('Subamostras', 'Subsamples'), min: 100, max: 10000, step: 100, hint: t('Com 1.000 já se tem uma boa resposta. Use mais no resultado final.', '1,000 already give a good answer. Use more for the final result.') },
        seedField(t),
      ],
      sections: (r, label) => [ctaSection(r, t, label)],
    },
    simulation: {
      name: t('Simulação de poder', 'Power simulation'),
      question: t('Com quantas pessoas cada caminho do meu modelo aparece?', 'With how many people does each path of my model show up?'),
      lead: t('Repete a sua pesquisa centenas de vezes, com amostras de vários tamanhos, e conta em quantas cada caminho sai significativo.', 'Repeats your study hundreds of times, with samples of several sizes, and counts in how many each path comes out significant.'),
      defaults: { samples: 200, seed: 123, strength: 100, extra: 0 },
      fields: [
        { key: 'strength', label: t('Força dos caminhos (%)', 'Strength of the paths (%)'), min: 30, max: 100, step: 5, hint: t('100 usa os valores que você encontrou. 75 é mais seguro: pesquisas pequenas costumam exagerar os efeitos.', '100 uses the values you found. 75 is safer: small studies tend to exaggerate effects.') },
        { key: 'extra', label: t('Incluir este tamanho', 'Include this size'), min: 0, max: 5000, step: 10, hint: t('Quantas pessoas você pretende ouvir. Com 0, a ferramenta escolhe os tamanhos.', 'How many people you plan to survey. With 0, the tool chooses the sizes.') },
        { key: 'samples', label: t('Pesquisas simuladas', 'Simulated studies'), min: 50, max: 2000, step: 50, more: true, hint: t('200 dão uma boa ideia. Use 500 ou mais no resultado final: demora mais.', '200 give a good idea. Use 500 or more for the final result: it takes longer.') },
        { ...seedField(t), more: true },
      ],
      sections: (r, label) => [simulationSection(r, t, label)],
    },
    nested: {
      name: t('Pessoas dentro de grupos (multinível)', 'People within groups (multilevel)'),
      question: t('As pessoas vêm de turmas, equipes ou lojas. Isso muda os caminhos?', 'People come from classes, teams or stores. Does that change the paths?'),
      lead: t('Refaz os caminhos levando em conta que pessoas do mesmo grupo se parecem.', 'Redoes the paths taking into account that people in the same group are alike.'),
      defaults: { column: '' },
      fields: [],
      sections: (r, label) => [nestedSection(r, t, label)],
    },
    redundancy: {
      name: t('Análise de redundância', 'Redundancy analysis'),
      question: t('Os itens formativos cobrem o conceito inteiro?', 'Do the formative items cover the whole concept?'),
      lead: t('Compara o constructo formativo com uma pergunta geral sobre o mesmo assunto.', 'Compares the formative construct with an overall question on the same subject.'),
      defaults: { samples: 1000, seed: 123, construct: '', column: '' },
      fields: [
        { key: 'samples', label: t('Subamostras', 'Subsamples'), min: 100, max: 10000, step: 100, hint: t('Com 1.000 já se tem uma boa resposta. Use mais no resultado final.', '1,000 already give a good answer. Use more for the final result.') },
        seedField(t),
      ],
      sections: (r, label) => [redundancySection(r, t, label)],
    },
    copula: {
      name: t('Endogeneidade', 'Endogeneity'),
      question: t('Algo que não medi pode estar distorcendo os efeitos?', 'Could something I did not measure be distorting the effects?'),
      lead: t('Procura sinais de uma causa que ficou fora do modelo e avisa quando os dados não permitem saber.', 'Looks for signs of a cause left out of the model and warns when the data cannot tell.'),
      defaults: { samples: 1000, seed: 123 },
      fields: [
        { key: 'samples', label: t('Subamostras', 'Subsamples'), min: 100, max: 10000, step: 100, hint: t('Com 1.000 já se tem uma boa resposta. Use mais no resultado final.', '1,000 already give a good answer. Use more for the final result.') },
        seedField(t),
      ],
      sections: (r, label) => [copulaSection(r, t, label)],
    },
    cbsem: {
      name: t('Comparar com o CB-SEM', 'Compare with CB-SEM'),
      question: t('E pelo CB-SEM, o método do AMOS?', 'What about CB-SEM, the AMOS method?'),
      lead: t('Calcula o mesmo desenho pelos dois métodos e mostra CFI, TLI, RMSEA e SRMR. Não precisa redesenhar nada.', 'Calculates the same drawing with both methods and shows CFI, TLI, RMSEA and SRMR. Nothing to redraw.'),
      defaults: { samples: 0, seed: 123 },
      fields: [
        { key: 'samples', label: t('Subamostras de bootstrapping', 'Bootstrapping subsamples'), min: 0, max: 5000, step: 100, hint: t('0 usa só os erros-padrão robustos, que bastam na maioria dos casos. Com 1.000, vêm também as faixas e o teste de Bollen-Stine.', '0 uses only the robust standard errors, enough in most cases. With 1,000, the ranges and the Bollen-Stine test also come.') },
        seedField(t),
      ],
      sections: (r, label) => [cbsemSection(r, t, label)],
    },
    invariance: {
      name: t('Invariância da mensuração', 'Measurement invariance'),
      question: t('As perguntas querem dizer o mesmo nos dois grupos?', 'Do the questions mean the same in both groups?'),
      lead: t('Testa, passo a passo, se cargas, interceptos e resíduos são iguais. Serve para comparar médias dos constructos.', 'Tests, step by step, whether loadings, intercepts and residuals are equal. Used to compare construct means.'),
      defaults: { column: '', a: '', b: '' },
      fields: [],
      sections: (r, label) => [invarianceSection(r, t, label)],
    },
    qca: {
      name: t('Combinações que bastam (fsQCA)', 'Combinations that are enough (fsQCA)'),
      question: t('Que combinações levam ao resultado?', 'Which combinations lead to the outcome?'),
      lead: t('Procura receitas: conjuntos de condições altas ou baixas que, juntas, bastam para o resultado.', 'Looks for recipes: sets of high or low conditions that, together, are enough for the outcome.'),
      defaults: { outcome: '', consistency: 80, pri: 50, cases: 3 },
      fields: [
        { key: 'consistency', label: t('Consistência mínima (%)', 'Minimum consistency (%)'), min: 75, max: 100, hint: t('De cada receita, quanto precisa dar certo. O mínimo aceito é 75.', 'How often each recipe must work. The accepted minimum is 75.') },
        { key: 'pri', label: t('PRI mínima (%)', 'Minimum PRI (%)'), min: 50, max: 100, hint: t('Evita receitas que servem para o resultado alto e o baixo ao mesmo tempo.', 'Avoids recipes that serve the high and the low outcome at the same time.') },
        { key: 'cases', label: t('Casos por combinação', 'Cases per combination'), min: 1, max: 50, hint: t('2 com menos de 150 respondentes; 3 com mais.', '2 with fewer than 150 respondents; 3 with more.') },
      ],
      sections: (r, label) => [qcaSection(r, t, label)],
    },
    pcm: {
      name: t('Contribuição do mediador (PCM)', 'Contribution of the mediator (PCM)'),
      question: t('O mediador ajuda mesmo a prever?', 'Does the mediator really help predict?'),
      lead: t('Compara a predição com e sem o mediador, em pessoas que o modelo não viu.', 'Compares the prediction with and without the mediator, for people the model has not seen.'),
      defaults: { samples: 10, seed: 123 },
      fields: [
        { key: 'samples', label: t('Repetições', 'Repetitions'), min: 1, max: 100, hint: t('Cada repetição divide os casos de outro jeito.', 'Each repetition splits the cases in another way.') },
        seedField(t),
      ],
      sections: (r, label) => [pcmSection(r, t, label)],
    },
    pos: {
      name: t('Segmentos pela predição (PLS-POS)', 'Prediction-oriented segments (PLS-POS)'),
      question: t('Que divisão dos casos faz o modelo explicar mais?', 'Which split of the cases makes the model explain more?'),
      lead: t('Forma os segmentos que mais elevam o R². Use depois de verificar se há grupos escondidos.', 'Forms the segments that raise the R² the most. Use it after checking for hidden groups.'),
      defaults: { samples: 30, seed: 123, segments: 2 },
      fields: [
        { key: 'segments', label: t('Segmentos', 'Segments'), min: 2, max: 5, hint: t('Use o número sugerido pela análise de grupos escondidos.', 'Use the number suggested by the hidden groups analysis.') },
        { key: 'samples', label: t('Partidas', 'Starts'), min: 1, max: 100, hint: t('Cada partida começa de outra divisão ao acaso; fica a melhor.', 'Each start begins from another random split; the best is kept.') },
        seedField(t),
      ],
      sections: (r, label) => [posSection(r, t, label)],
    },
    tree: {
      name: t('Árvore de grupos (PATHMOX)', 'Group tree (PATHMOX)'),
      question: t('Que característica das pessoas mais muda o modelo?', 'Which characteristic of the people changes the model the most?'),
      lead: t('Testa todas as colunas que descrevem as pessoas e mostra as que separam caminhos diferentes.', 'Tests all columns that describe the people and shows those that separate different paths.'),
      defaults: { depth: 2, least: 50 },
      fields: [
        { key: 'depth', label: t('Níveis de divisão', 'Levels of splitting'), min: 1, max: 4, hint: t('Com 2 níveis, até 4 grupos.', 'With 2 levels, up to 4 groups.') },
        { key: 'least', label: t('Menor grupo aceito', 'Smallest group accepted'), min: 10, max: 10000, hint: t('Grupos pequenos dão caminhos pouco confiáveis.', 'Small groups give unreliable paths.') },
      ],
      sections: (r, label) => [treeSection(r, t, label)],
    },
    fimix: {
      name: t('Grupos escondidos (FIMIX-PLS)', 'Hidden groups (FIMIX-PLS)'),
      question: t('Há grupos escondidos nos meus dados?', 'Are there hidden groups in my data?'),
      lead: t('Procura tipos de pessoas para quem os caminhos são diferentes, sem você dizer quais são.', 'Looks for types of people for whom the paths differ, without you saying which ones.'),
      defaults: { samples: 10, seed: 123 },
      fields: [
        { key: 'samples', label: t('Partidas', 'Starts'), min: 1, max: 100, hint: t('Cada partida começa de outra divisão ao acaso; fica a melhor.', 'Each start begins from another random split; the best is kept.') },
        seedField(t),
      ],
      sections: (r, label) => [fimixSection(r, t, label)],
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
