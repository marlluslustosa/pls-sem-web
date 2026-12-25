import type { DataAnalysisId } from '../stats/compute.ts'
import type { Topic } from '../audit/steps.ts'
import type { Call } from '../report/references.ts'
import type { Lang } from '../i18n.ts'
import { rich, type Rich } from './blocks.ts'

/** A introdução de um passo: o que resolve, por que se executa e para que serve no trabalho. */
export interface Intro {
  title: string
  solves: Rich
  why: Rich
  use: Rich
}
/** Chamada entre parênteses; a obra citada entra sozinha na lista de referências. */
export type Cite = (...refs: Call[]) => Rich

export type SectionId =
  | 'summary' | 'paths' | 'indirect' | 'totals' | 'loadings' | 'weights' | 'moderation' | 'r2' | 'f2' | 'reliability' | 'discriminant' | 'vif' | 'dimensions' | 'fit' | 'exact-fit' | 'groups' | 'ipma' | 'nca' | 'qca' | 'cbsem' | 'invariance' | 'models' | 'curves' | 'copula' | 'pcm' | 'tree' | 'fimix' | 'pos' | 'redundancy' | 'cta' | 'bias' | 'sample' | 'simulation' | 'nested'
  | 'boot-paths' | 'boot-indirect' | 'boot-totals' | 'boot-measurement' | 'boot-htmt' | 'boot-r2' | 'mediation' | 'predict-items' | 'config'

type Pair = [title: string, solves: Rich, why: Rich, use: Rich]
const intro = (lang: Lang, pt: () => Pair, en: () => Pair): Intro => {
  // Só o idioma usado é montado: citar registra a obra na lista de referências.
  const [title, solves, why, use] = (lang === 'pt' ? pt : en)()
  return { title, solves, why, use }
}
const R = rich

/** Introdução de cada análise feita só com os dados. */
export function dataIntro(id: DataAnalysisId, lang: Lang, c: Cite): Intro {
  const all: Record<DataAnalysisId, () => Intro> = {
    inspect: () => intro(lang, () => [
      'Exame dos dados',
      R`Este passo procura, antes do cálculo, respostas em branco, distribuições tortas e casos estranhos.`,
      R`Colunas com mais de 5% de respostas em branco e com assimetria ou curtose além de ±2 foram marcadas ${c(['hair2022'])}. O teste de Little indica se as respostas em branco parecem ser por acaso ${c(['little1988'])}, a distância de Mahalanobis aponta combinações raras de respostas ${c(['leys2018'])} e o teste de Mardia verifica a normalidade do conjunto ${c(['mardia1970'])}.`,
      R`No trabalho, sustenta o tratamento dado aos ausentes e aos casos extremos, na seção de método.`,
    ], () => [
      'Data check',
      R`This step looks, before the calculation, for blank answers, skewed distributions and odd cases.`,
      R`Columns with more than 5% of blank answers and with skewness or kurtosis beyond ±2 were flagged ${c(['hair2022'])}. Little's test tells whether the blank answers seem to be random ${c(['little1988'])}, the Mahalanobis distance points to rare combinations of answers ${c(['leys2018'])} and the Mardia test checks the normality of the set ${c(['mardia1970'])}.`,
      R`In the paper, it supports the treatment given to missing values and extreme cases, in the method section.`,
    ]),
    reliability: () => intro(lang, () => [
      'Confiabilidade da escala',
      R`Este passo verifica se as perguntas de um conceito são respondidas de forma coerente.`,
      R`O ômega de McDonald foi preferido ao alfa de Cronbach, que supõe perguntas de mesma força ${c(['mcneish2018'])}. Foram aceitos valores de 0,70 a 0,95 ${c(['hair2019'])}.`,
      R`No trabalho, sustenta a soma ou a média das perguntas em uma medida única.`,
    ], () => [
      'Reliability of the scale',
      R`This step checks whether the questions of a concept are answered consistently.`,
      R`McDonald's omega was preferred to Cronbach's alpha, which assumes questions of equal strength ${c(['mcneish2018'])}. Values from 0.70 to 0.95 were accepted ${c(['hair2019'])}.`,
      R`In the paper, it supports adding or averaging the questions into a single measure.`,
    ]),
    factor: () => intro(lang, () => [
      'Análise fatorial exploratória',
      R`Este passo descobre quantos conceitos existem por trás das perguntas, e quais perguntas pertencem a cada um.`,
      R`A adequação dos dados foi avaliada pelo KMO ${c(['kaiser1974'])} e o número de fatores veio da análise paralela, que compara os autovalores com os de dados embaralhados ${c(['horn1965'])}. Os fatores foram extraídos por resíduos mínimos e, salvo indicação, girados por um método que permite relação entre eles ${c(['fabrigar1999'])}.`,
      R`No trabalho, sustenta o agrupamento das perguntas quando não há uma escala já validada.`,
    ], () => [
      'Exploratory factor analysis',
      R`This step finds out how many concepts lie behind the questions, and which questions belong to each.`,
      R`The adequacy of the data was assessed with the KMO ${c(['kaiser1974'])} and the number of factors came from parallel analysis, which compares the eigenvalues with those of shuffled data ${c(['horn1965'])}. The factors were extracted by minimum residuals and, unless stated otherwise, rotated with a method that allows them to be related ${c(['fabrigar1999'])}.`,
      R`In the paper, it supports the grouping of the questions when there is no validated scale.`,
    ]),
    compare: () => intro(lang, () => [
      'Comparação de médias',
      R`Este passo verifica se a média de um resultado muda de um grupo para outro.`,
      R`Sem controles, foi usado o teste de Welch, que não exige variações iguais ${c(['welch1951', 'delacre2017'])}, acompanhado do teste pela ordem dos valores ${c(['kruskal1952'])} e do fator de Bayes ${c(['rouder2009', 'rouder2012'])}. Com controles ou dois fatores, foi usada a análise de variância com somas de quadrados do tipo II. O tamanho do efeito segue os cortes usuais ${c(['cohen1988'])}.`,
      R`No trabalho, responde se os grupos diferem, quanto e quais deles.`,
    ], () => [
      'Comparison of means',
      R`This step checks whether the mean of an outcome changes from one group to another.`,
      R`Without controls, Welch's test was used, which does not require equal spreads ${c(['welch1951', 'delacre2017'])}, together with the test by the order of the values ${c(['kruskal1952'])} and the Bayes factor ${c(['rouder2009', 'rouder2012'])}. With controls or two factors, the analysis of variance with type II sums of squares was used. The effect size follows the usual cut-offs ${c(['cohen1988'])}.`,
      R`In the paper, it answers whether the groups differ, by how much and which of them.`,
    ]),
    repeated: () => intro(lang, () => [
      'Medidas repetidas',
      R`Este passo compara as mesmas pessoas em momentos diferentes.`,
      R`Cada pessoa é comparada consigo mesma, o que retira da conta as diferenças entre pessoas. Com três ou mais momentos, os valores-p levam a correção de Greenhouse-Geisser ${c(['greenhouse1959'])}. O tamanho do efeito segue os cortes usuais ${c(['cohen1988'])}.`,
      R`No trabalho, responde se houve mudança e, com um grupo de comparação, se ela se deve ao que foi feito.`,
    ], () => [
      'Repeated measures',
      R`This step compares the same people at different moments.`,
      R`Each person is compared with themselves, which removes the differences between people. With three or more moments, the p-values carry the Greenhouse-Geisser correction ${c(['greenhouse1959'])}. The effect size follows the usual cut-offs ${c(['cohen1988'])}.`,
      R`In the paper, it answers whether there was a change and, with a comparison group, whether it is due to what was done.`,
    ]),
    crosstab: () => intro(lang, () => [
      'Tabela cruzada',
      R`Este passo verifica se duas colunas de categorias estão ligadas.`,
      R`O qui-quadrado compara os casos observados com os esperados pelo acaso. Em tabelas de duas linhas e duas colunas, vale o teste exato de Fisher; quando muitas combinações têm poucos casos, o valor-p vem de sorteios. A força da ligação é o V de Cramér ${c(['cohen1988'])}.`,
      R`No trabalho, responde se a resposta depende do grupo e em quais combinações isso aparece.`,
    ], () => [
      'Cross-tabulation',
      R`This step checks whether two columns of categories are linked.`,
      R`The chi-square compares the observed cases with those expected by chance. In tables with two rows and two columns, Fisher's exact test holds; when many combinations have few cases, the p-value comes from simulation. The strength of the link is Cramér's V ${c(['cohen1988'])}.`,
      R`In the paper, it answers whether the answer depends on the group and in which combinations this shows.`,
    ]),
    discriminant: () => intro(lang, () => [
      'Análise discriminante',
      R`Este passo procura as variáveis que melhor distinguem grupos já conhecidos.`,
      R`A função discriminante linear é a combinação que mais afasta os grupos ${c(['fisher1936'])}. O acerto foi medido deixando de fora um caso por vez, para não ser otimista.`,
      R`No trabalho, responde quais características distinguem os grupos e se servem para classificar casos novos.`,
    ], () => [
      'Discriminant analysis',
      R`This step looks for the variables that best distinguish groups already known.`,
      R`The linear discriminant function is the combination that moves the groups farthest apart ${c(['fisher1936'])}. The hit rate was measured leaving out one case at a time, so as not to be optimistic.`,
      R`In the paper, it answers which characteristics distinguish the groups and whether they serve to classify new cases.`,
    ]),
    relate: () => intro(lang, () => [
      'Correlação',
      R`Este passo mede a força e o sentido da relação entre pares de variáveis.`,
      R`Os valores-p foram ajustados pelo número de pares, e a força segue os cortes usuais ${c(['cohen1988'])}. Na correlação de Pearson, o fator de Bayes mostra se os dados apoiam a relação ou a falta dela ${c(['ly2016', 'kass1995'])}.`,
      R`No trabalho, descreve as relações entre as variáveis antes dos modelos. Não prova causa.`,
    ], () => [
      'Correlation',
      R`This step measures the strength and direction of the relationship between pairs of variables.`,
      R`The p-values were adjusted for the number of pairs, and the strength follows the usual cut-offs ${c(['cohen1988'])}. In the Pearson correlation, the Bayes factor shows whether the data support the relationship or its absence ${c(['ly2016', 'kass1995'])}.`,
      R`In the paper, it describes the relationships between the variables before the models. It does not prove cause.`,
    ]),
    canonical: () => intro(lang, () => [
      'Correlação canônica',
      R`Este passo mede a ligação entre dois conjuntos de variáveis de uma vez.`,
      R`O método procura, em cada conjunto, a combinação que mais se relaciona com a do outro ${c(['hotelling1936'])}. A redundância mostra quanto um conjunto explica do outro.`,
      R`No trabalho, responde se os dois conjuntos se relacionam e por quais variáveis.`,
    ], () => [
      'Canonical correlation',
      R`This step measures the link between two sets of variables at once.`,
      R`The method looks, in each set, for the combination most related to that of the other ${c(['hotelling1936'])}. Redundancy shows how much one set explains of the other.`,
      R`In the paper, it answers whether the two sets are related and through which variables.`,
    ]),
    agreement: () => intro(lang, () => [
      'Concordância entre avaliadores',
      R`Este passo verifica se avaliadores diferentes chegam ao mesmo resultado.`,
      R`Para notas, foi usado o coeficiente de correlação intraclasse de concordância absoluta ${c(['koo2016'])} e, com dois avaliadores, o gráfico de Bland-Altman ${c(['bland1986'])}. Para categorias, o kappa, que desconta a concordância por acaso ${c(['landis1977'])}.`,
      R`No trabalho, sustenta que as avaliações não dependem de quem as fez.`,
    ], () => [
      'Agreement between raters',
      R`This step checks whether different raters reach the same result.`,
      R`For scores, the absolute-agreement intraclass correlation coefficient was used ${c(['koo2016'])} and, with two raters, the Bland-Altman plot ${c(['bland1986'])}. For categories, kappa, which discounts agreement by chance ${c(['landis1977'])}.`,
      R`In the paper, it supports that the ratings do not depend on who made them.`,
    ]),
    roc: () => intro(lang, () => [
      'Curva ROC',
      R`Este passo mede quanto um número separa dois grupos e sugere um valor de corte.`,
      R`A área sob a curva resume a separação em todos os cortes possíveis ${c(['hosmer2013'])}, com intervalo pelo método de DeLong ${c(['delong1988'])}. O corte sugerido maximiza o índice de Youden ${c(['youden1950'])}.`,
      R`No trabalho, justifica o uso de um valor de corte para decidir.`,
    ], () => [
      'ROC curve',
      R`This step measures how well a number separates two groups and suggests a cut-off value.`,
      R`The area under the curve sums up the separation over all possible cut-offs ${c(['hosmer2013'])}, with an interval by DeLong's method ${c(['delong1988'])}. The suggested cut-off maximizes Youden's index ${c(['youden1950'])}.`,
      R`In the paper, it justifies the use of a cut-off value to decide.`,
    ]),
    survival: () => intro(lang, () => [
      'Tempo até um acontecimento',
      R`Este passo descreve quanto tempo passa até um acontecimento, contando quem ainda não chegou a ele.`,
      R`A curva foi estimada pelo método de Kaplan-Meier ${c(['kaplan1958'])}. A regressão de Cox mede quanto cada variável apressa ou atrasa o acontecimento ${c(['cox1972'])}.`,
      R`No trabalho, responde quando o acontecimento ocorre e o que muda esse tempo.`,
    ], () => [
      'Time until an event',
      R`This step describes how long it takes until an event, counting those who have not reached it.`,
      R`The curve was estimated with the Kaplan-Meier method ${c(['kaplan1958'])}. The Cox regression measures how much each variable speeds up or delays the event ${c(['cox1972'])}.`,
      R`In the paper, it answers when the event occurs and what changes that time.`,
    ]),
    series: () => intro(lang, () => [
      'Série no tempo',
      R`Este passo descreve a tendência de uma medida ao longo do tempo e estima os próximos valores.`,
      R`A tendência foi medida pela inclinação de Sen ${c(['sen1968'])} e a previsão, pela suavização de Holt-Winters ${c(['winters1960'])}. O teste de Ljung-Box verifica se sobrou padrão nos erros ${c(['ljung1978'])}.`,
      R`No trabalho, sustenta a leitura da tendência e uma projeção com margem de erro.`,
    ], () => [
      'Time series',
      R`This step describes the trend of a measure over time and estimates the next values.`,
      R`The trend was measured with Sen's slope ${c(['sen1968'])} and the forecast with Holt-Winters smoothing ${c(['winters1960'])}. The Ljung-Box test checks whether some pattern was left in the errors ${c(['ljung1978'])}.`,
      R`In the paper, it supports the reading of the trend and a projection with a margin of error.`,
    ]),
    meta: () => intro(lang, () => [
      'Meta-análise',
      R`Este passo resume em um só número os resultados de vários estudos sobre a mesma pergunta.`,
      R`Foi usado o modelo de efeitos aleatórios, por máxima verossimilhança restrita, com o ajuste de Hartung-Knapp ${c(['inthout2014'])}. O I² mede quanto da diferença entre os estudos não é acaso ${c(['higgins2003'])}, e o teste de Egger procura sinais de estudos que faltam ${c(['egger1997'])}.`,
      R`No trabalho, sustenta a síntese quantitativa da literatura.`,
    ], () => [
      'Meta-analysis',
      R`This step sums up in a single number the results of several studies on the same question.`,
      R`The random-effects model was used, by restricted maximum likelihood, with the Hartung-Knapp adjustment ${c(['inthout2014'])}. The I² measures how much of the difference between studies is not chance ${c(['higgins2003'])}, and Egger's test looks for signs of missing studies ${c(['egger1997'])}.`,
      R`In the paper, it supports the quantitative synthesis of the literature.`,
    ]),
    network: () => intro(lang, () => [
      'Rede psicológica',
      R`Este passo estima as ligações diretas entre as perguntas e mostra quais ocupam o centro da rede.`,
      R`A rede foi estimada com o corte das ligações fracas, escolhido pelo critério EBIC ${c(['epskamp2018a'])}; com respostas de dois valores, foi usado o modelo de Ising ${c(['vanborkulo2014'])}. A centralidade foi lida pela força e pela influência esperada ${c(['robinaugh2016'])}, e a precisão, por reamostragem e retirada de casos ${c(['epskamp2018b'])}. As comunidades vêm de passeios aleatórios na rede ${c(['pons2006', 'golino2017'])}. Proximidade e intermediação são pouco estáveis e só aparecem para consulta ${c(['bringmann2019'])}.`,
      R`No trabalho, responde como as perguntas ou os sintomas se ligam. Não prova causa e não substitui o modelo com constructos.`,
    ], () => [
      'Psychological network',
      R`This step estimates the direct links between the questions and shows which ones occupy the centre of the network.`,
      R`The network was estimated by cutting the weak links, chosen with the EBIC criterion ${c(['epskamp2018a'])}; with answers of two values, the Ising model was used ${c(['vanborkulo2014'])}. Centrality was read through strength and expected influence ${c(['robinaugh2016'])}, and accuracy through resampling and case removal ${c(['epskamp2018b'])}. The communities come from random walks on the network ${c(['pons2006', 'golino2017'])}. Closeness and betweenness are not very stable and appear only for reference ${c(['bringmann2019'])}.`,
      R`In the paper, it answers how the questions or symptoms are linked. It does not prove cause and does not replace the model with constructs.`,
    ]),
    networks: () => intro(lang, () => [
      'Comparação de redes',
      R`Este passo verifica se a rede de perguntas muda de um grupo para o outro.`,
      R`Os grupos foram embaralhados muitas vezes, para saber que diferença surgiria por acaso. O teste compara a estrutura, a força global e cada ligação ${c(['vanborkulo2022'])}.`,
      R`No trabalho, responde se a organização das respostas é a mesma nos dois grupos.`,
    ], () => [
      'Network comparison',
      R`This step checks whether the network of questions changes from one group to the other.`,
      R`The groups were shuffled many times, to find out what difference would arise by chance. The test compares the structure, the global strength and each link ${c(['vanborkulo2022'])}.`,
      R`In the paper, it answers whether the organization of the answers is the same in both groups.`,
    ]),
    multilevel: () => intro(lang, () => [
      'Regressão multinível',
      R`Este passo explica um resultado quando as pessoas estão dentro de grupos.`,
      R`O modelo dá a cada grupo o próprio ponto de partida e foi estimado por máxima verossimilhança restrita. Os valores-p usam os graus de liberdade de Satterthwaite ${c(['kuznetsova2017'])}, e o R² separa o que vem das variáveis e o que vem dos grupos ${c(['nakagawa2013'])}. O número de grupos importa mais que o de pessoas ${c(['maas2005'])}.`,
      R`No trabalho, substitui a regressão comum sempre que a coleta foi feita por turmas, equipes ou lojas.`,
    ], () => [
      'Multilevel regression',
      R`This step explains an outcome when people are within groups.`,
      R`The model gives each group its own starting point and was estimated by restricted maximum likelihood. The p-values use Satterthwaite degrees of freedom ${c(['kuznetsova2017'])}, and the R² separates what comes from the variables and what comes from the groups ${c(['nakagawa2013'])}. The number of groups matters more than the number of people ${c(['maas2005'])}.`,
      R`In the paper, it replaces the ordinary regression whenever data were collected by classes, teams or stores.`,
    ]),
    growth: () => intro(lang, () => [
      'Curva de crescimento',
      R`Este passo descreve como um valor muda ao longo do tempo, pessoa por pessoa.`,
      R`Cada pessoa tem o próprio ponto de partida e o próprio ritmo, estimados como fatores latentes por máxima verossimilhança com correção para dados não normais. São precisos pelo menos três momentos ${c(['curran2010'])}. A curva só substitui a reta quando melhora o ajuste ${c(['satorra2001'])}.`,
      R`No trabalho, responde se houve mudança, se ela foi igual para todos e o que a explica.`,
    ], () => [
      'Growth curve',
      R`This step describes how a value changes over time, person by person.`,
      R`Each person has their own starting point and their own rate, estimated as latent factors by maximum likelihood with correction for nonnormal data. At least three moments are needed ${c(['curran2010'])}. The curve only replaces the straight line when it improves the fit ${c(['satorra2001'])}.`,
      R`In the paper, it answers whether there was change, whether it was the same for everyone and what explains it.`,
    ]),
    panel: () => intro(lang, () => [
      'Painel cruzado',
      R`Este passo verifica qual de duas medidas antecipa a mudança da outra.`,
      R`Com três momentos ou mais, o modelo separa o nível estável de cada pessoa das variações dela em torno desse nível ${c(['hamaker2015'])}. Os efeitos ficam iguais em todos os intervalos quando o teste não mostra diferença entre eles. Os tamanhos de referência são próprios para efeitos cruzados ${c(['orth2024'])}.`,
      R`No trabalho, apoia a direção de uma relação melhor que uma coleta única, sem provar a causa.`,
    ], () => [
      'Cross-lagged panel',
      R`This step checks which of two measures anticipates the change of the other.`,
      R`With three moments or more, the model separates the stable level of each person from their variations around that level ${c(['hamaker2015'])}. The effects are equal in all intervals when the test shows no difference between them. The reference sizes are specific to crossed effects ${c(['orth2024'])}.`,
      R`In the paper, it supports the direction of a relationship better than a single collection, without proving the cause.`,
    ]),
    stability: () => intro(lang, () => [
      'Mesma medida no tempo',
      R`Este passo verifica se as perguntas têm o mesmo sentido em todos os momentos.`,
      R`Os passos seguem a invariância longitudinal: mesma forma, mesmas cargas, mesmos interceptos e mesmos resíduos, com os resíduos da mesma pergunta ligados entre os momentos ${c(['putnick2016'])}. Cada passo se sustenta quando o ajuste quase não piora ${c(['cheung2002'])}.`,
      R`No trabalho, vem antes de qualquer comparação de médias entre momentos.`,
    ], () => [
      'Same measure over time',
      R`This step checks whether the questions have the same meaning at all moments.`,
      R`The steps follow longitudinal invariance: same form, same loadings, same intercepts and same residuals, with the residuals of the same question linked between moments ${c(['putnick2016'])}. Each step holds when the fit barely worsens ${c(['cheung2002'])}.`,
      R`In the paper, it comes before any comparison of means between moments.`,
    ]),
    causal: () => intro(lang, () => [
      'Comparação de pessoas parecidas',
      R`Este passo estima o efeito de participar quando não houve sorteio.`,
      R`Cada pessoa que participou foi comparada com outra de chance parecida de participar, sem repetir ninguém, com distância máxima de 0,2 desvio-padrão ${c(['austin2011'])}, no mesmo procedimento do MatchIt ${c(['ho2011'])}. O equilíbrio foi avaliado pela diferença padronizada ${c(['austin2009'])}, e a fragilidade a algo não medido, pelo valor de robustez ${c(['cinelli2020'])}.`,
      R`No trabalho, sustenta uma conclusão de efeito com mais cuidado que a simples diferença de médias.`,
    ], () => [
      'Comparison of similar people',
      R`This step estimates the effect of participating when there was no random assignment.`,
      R`Each person who participated was compared with another with a similar chance of participating, without repeating anyone, with a maximum distance of 0.2 standard deviations ${c(['austin2011'])}, in the same procedure as MatchIt ${c(['ho2011'])}. Balance was assessed by the standardized difference ${c(['austin2009'])}, and fragility to something unmeasured, by the robustness value ${c(['cinelli2020'])}.`,
      R`In the paper, it supports a conclusion about an effect more carefully than the simple difference of means.`,
    ]),
    did: () => intro(lang, () => [
      'Diferenças em diferenças',
      R`Este passo compara a mudança de quem participou com a de quem não participou.`,
      R`O efeito é a diferença entre as mudanças dos dois grupos, com erro-padrão robusto. Ele supõe que, sem a participação, os grupos andariam em paralelo ${c(['angrist2009'])}. Quando a participação é decidida por turma ou cidade, o erro-padrão por pessoa subestima a incerteza ${c(['bertrand2004'])}.`,
      R`No trabalho, separa o efeito da participação do que mudou para todos no período.`,
    ], () => [
      'Difference in differences',
      R`This step compares the change of those who participated with that of those who did not.`,
      R`The effect is the difference between the changes of the two groups, with a robust standard error. It assumes that, without the participation, the groups would move in parallel ${c(['angrist2009'])}. When the participation is decided by class or city, the standard error by person underestimates the uncertainty ${c(['bertrand2004'])}.`,
      R`In the paper, it separates the effect of the participation from what changed for everyone over the period.`,
    ]),
    types: () => intro(lang, () => [
      'Tipos de pessoas',
      R`Este passo procura grupos que não estão marcados nos dados.`,
      R`Com números, usa perfis latentes ${c(['scrucca2016'])}; com categorias, classes latentes ${c(['linzer2011'])}. O número de tipos é o de menor BIC, critério que se saiu melhor entre os de informação em simulações ${c(['nylund2007'])}. Cada solução é a melhor entre várias partidas ao acaso.`,
      R`No trabalho, permite descrever os tipos e compará-los em perguntas que não ajudaram a formá-los.`,
    ], () => [
      'Types of people',
      R`This step looks for groups that are not marked in the data.`,
      R`With numbers, it uses latent profiles ${c(['scrucca2016'])}; with categories, latent classes ${c(['linzer2011'])}. The number of types is that with the lowest BIC, which did best among the information criteria in simulations ${c(['nylund2007'])}. Each solution is the best among several random starts.`,
      R`In the paper, it allows describing the types and comparing them on questions that did not help to form them.`,
    ]),
    items: () => intro(lang, () => [
      'Teoria de resposta ao item',
      R`Este passo avalia cada pergunta em separado, e não só o conjunto.`,
      R`Com duas respostas, usa o modelo logístico ${c(['rizopoulos2006'])}; com mais, o de resposta graduada ${c(['samejima1969'])}. A discriminação recebe os rótulos de Baker ${c(['baker2001'])}. Um teste decide se cada pergunta precisa da própria discriminação.`,
      R`No trabalho, justifica manter, reescrever ou retirar perguntas e mostra para quem o instrumento é preciso.`,
    ], () => [
      'Item response theory',
      R`This step assesses each question separately, not only the set.`,
      R`With two answers, it uses the logistic model ${c(['rizopoulos2006'])}; with more, the graded response model ${c(['samejima1969'])}. Discrimination receives the labels of Baker ${c(['baker2001'])}. A test decides whether each question needs its own discrimination.`,
      R`In the paper, it justifies keeping, rewording or removing questions and shows for whom the instrument is precise.`,
    ]),
    dif: () => intro(lang, () => [
      'Funcionamento das perguntas entre grupos',
      R`Este passo procura perguntas que mudam de sentido conforme o grupo.`,
      R`Compara pessoas com a mesma pontuação, por regressão logística ${c(['swaminathan1990'])}, simples ou ordinal. O tamanho segue os cortes de Jodoin e Gierl ${c(['jodoin2001'])}. A pontuação é refeita sem as perguntas que mudam. Com três grupos ou mais, as médias são alinhadas ${c(['asparouhov2014'])}.`,
      R`No trabalho, sustenta que a diferença entre os grupos está nas pessoas, e não nas perguntas.`,
    ], () => [
      'Working of the questions across groups',
      R`This step looks for questions that change meaning with the group.`,
      R`It compares people with the same score, by logistic regression ${c(['swaminathan1990'])}, simple or ordinal. The size follows the cut-offs of Jodoin and Gierl ${c(['jodoin2001'])}. The score is recomputed without the questions that change. With three groups or more, the means are aligned ${c(['asparouhov2014'])}.`,
      R`In the paper, it supports that the difference between the groups lies in the people, not in the questions.`,
    ]),
    surface: () => intro(lang, () => [
      'Acordo e diferença',
      R`Este passo verifica se o resultado depende de duas medidas combinarem.`,
      R`Usa a regressão polinomial no lugar da subtração ${c(['edwards1993'])}, com a leitura pela linha da igualdade e pela linha da diferença ${c(['shanock2010'])}. O parâmetro a5 diz se o topo sai da igualdade ${c(['schonbrodt2018'])}.`,
      R`No trabalho, sustenta uma hipótese de acordo com mais rigor que a diferença entre as notas.`,
    ], () => [
      'Agreement and difference',
      R`This step checks whether the outcome depends on two measures matching.`,
      R`It uses polynomial regression instead of subtraction ${c(['edwards1993'])}, read along the line of equality and the line of difference ${c(['shanock2010'])}. The parameter a5 tells whether the top leaves equality ${c(['schonbrodt2018'])}.`,
      R`In the paper, it supports an agreement hypothesis more rigorously than the difference between scores.`,
    ]),
    dyads: () => intro(lang, () => [
      'Análise de duplas',
      R`Este passo separa o efeito da própria pessoa do efeito da outra pessoa da dupla.`,
      R`Usa o modelo de interdependência ator-parceiro ${c(['cook2005'])}, por máxima verossimilhança com erros-padrão robustos. Um teste compara os dois papéis ou, em duplas trocáveis, confere essa suposição.`,
      R`No trabalho, respeita a ligação entre as respostas da dupla, que a regressão comum ignora.`,
    ], () => [
      'Analysis of pairs',
      R`This step separates the person's own effect from that of the other person in the pair.`,
      R`It uses the actor-partner interdependence model ${c(['cook2005'])}, by maximum likelihood with robust standard errors. A test compares the two roles or, for interchangeable pairs, checks this assumption.`,
      R`In the paper, it respects the link between the answers of the pair, which ordinary regression ignores.`,
    ]),
    regression: () => intro(lang, () => [
      'Regressão',
      R`Este passo mede quanto cada variável explica um resultado, com o efeito das outras já descontado.`,
      R`O tipo de regressão acompanha o resultado: linear para números, logística para duas categorias, ordinal ou multinomial para várias e de contagem para número de vezes. Na linear, quando o teste de Breusch-Pagan ${c(['breusch1979'])}, na versão de Koenker ${c(['koenker1981'])}, acusa variação desigual, a leitura passa aos erros-padrão robustos ${c(['hayes2007'])}. A curva normal dos resíduos é verificada pelo teste de Shapiro-Wilk ${c(['shapiro1965'])}.`,
      R`No trabalho, responde quais variáveis se associam ao resultado, em que direção e com que força.`,
    ], () => [
      'Regression',
      R`This step measures how much each variable explains an outcome, with the effect of the others already discounted.`,
      R`The type of regression follows the outcome: linear for numbers, logistic for two categories, ordinal or multinomial for several and count regression for number of times. In the linear one, when the Breusch-Pagan test ${c(['breusch1979'])}, in the version by Koenker ${c(['koenker1981'])}, flags unequal spread, the reading moves to robust standard errors ${c(['hayes2007'])}. The normal curve of the residuals is checked with the Shapiro-Wilk test ${c(['shapiro1965'])}.`,
      R`In the paper, it answers which variables are associated with the outcome, in which direction and how strongly.`,
    ]),
    process: () => intro(lang, () => [
      'Mediação e moderação',
      R`Este passo verifica por que caminho uma variável afeta outra, e se esse efeito muda conforme uma terceira.`,
      R`Cada mediador e o resultado têm sua própria regressão. O efeito indireto é o produto dos coeficientes ao longo do caminho; como a distribuição desse produto não é normal, a conclusão vem da faixa de 95% das subamostras ${c(['preacher2008'])}. Quando um moderador altera o caminho, o índice da mediação moderada diz se a mudança se sustenta ${c(['hayes2015'])}. Na moderação simples, a técnica de Johnson-Neyman mostra em que valores do moderador o efeito existe ${c(['spiller2013'])}.`,
      R`No trabalho, responde como, para quem ou em que condições o efeito acontece.`,
    ], () => [
      'Mediation and moderation',
      R`This step checks through which path one variable affects another, and whether that effect changes with a third one.`,
      R`Each mediator and the outcome have their own regression. The indirect effect is the product of the coefficients along the path; since the distribution of that product is not normal, the conclusion comes from the 95% range of the subsamples ${c(['preacher2008'])}. When a moderator changes the path, the index of moderated mediation tells whether the change holds ${c(['hayes2015'])}. In simple moderation, the Johnson-Neyman technique shows at which values of the moderator the effect exists ${c(['spiller2013'])}.`,
      R`In the paper, it answers how, for whom or under which conditions the effect happens.`,
    ]),
  }
  return all[id]()
}
export function topicIntro(topic: Exclude<Topic, 'section' | 'data-analysis'>, lang: Lang, c: Cite): Intro {
  const all: Record<Exclude<Topic, 'section' | 'data-analysis'>, () => Intro> = {
    open: () => intro(lang, () => [
      'Abertura do projeto',
      R`Este passo reúne em um só lugar os dados, o modelo e os resultados da pesquisa.`,
      R`Toda análise precisa de um ponto de partida identificado: sem ele, não se sabe sobre quais dados e sobre qual versão do modelo os passos seguintes foram feitos. Deixar dados e procedimentos disponíveis é o que permite a outra pessoa refazer o caminho ${c(['peng2011'])}.`,
      R`No trabalho, sustenta a descrição do material analisado, na seção de método.`,
    ], () => [
      'Opening the project',
      R`This step gathers the data, the model and the results of the research in one place.`,
      R`Every analysis needs an identified starting point: without it, there is no telling on which data and on which version of the model the following steps were taken. Making data and procedures available is what allows someone else to retrace the path ${c(['peng2011'])}.`,
      R`In the paper, it supports the description of the material analyzed, in the method section.`,
    ]),
    data: () => intro(lang, () => [
      'Importação dos dados',
      R`Este passo leva para a ferramenta a base da pesquisa, com um caso por linha e um indicador por coluna.`,
      R`A modelagem de equações estruturais por mínimos quadrados parciais (PLS-SEM) parte da matriz de dados: cada coluna traz as respostas a um indicador. Conferir o número de casos e de colunas evita que cabeçalhos, totais ou colunas trocadas entrem no cálculo.`,
      R`No trabalho, informa o tamanho da amostra e a origem da base, dados esperados na seção de método.`,
    ], () => [
      'Importing the data',
      R`This step brings the research data into the tool, with one case per row and one indicator per column.`,
      R`Partial least squares structural equation modeling (PLS-SEM) starts from the data matrix: each column holds the answers to one indicator. Checking the number of cases and columns prevents headers, totals or swapped columns from entering the calculation.`,
      R`In the paper, it provides the sample size and the origin of the data, both expected in the method section.`,
    ]),
    column: () => intro(lang, () => [
      'Coluna nova nos dados',
      R`Este passo guardou nos dados o segmento de cada caso.`,
      R`Com a coluna, os segmentos podem ser comparados ou descritos como qualquer outro grupo.`,
      R`No trabalho, permite dizer quem está em cada segmento.`,
    ], () => [
      'New column in the data',
      R`This step stored the segment of each case in the data.`,
      R`With the column, the segments can be compared or described like any other group.`,
      R`In the paper, it allows saying who is in each segment.`,
    ]),
    prepare: () => intro(lang, () => [
      'Preparo dos dados',
      R`Este passo ajustou as colunas ou escolheu os casos antes do cálculo. O arquivo original não mudou.`,
      R`Perguntas escritas ao contrário precisam ter a escala invertida, para que todas apontem para o mesmo lado. O preenchimento previsto usa as outras respostas do mesmo caso, pelo algoritmo EM ${c(['dempster1977'])}, e preserva melhor as relações do que a média da coluna; ainda assim, trata o valor previsto como se fosse observado, o que diminui um pouco os erros-padrão ${c(['schafer2002'])}.`,
      R`No trabalho, a seção de método deve contar cada preparo, quantos casos saíram e por quê.`,
    ], () => [
      'Preparing the data',
      R`This step adjusted the columns or chose the cases before the calculation. The original file did not change.`,
      R`Questions worded in reverse need a reversed scale, so that they all point the same way. The predicted filling uses the other answers of the same case, with the EM algorithm ${c(['dempster1977'])}, and preserves the relationships better than the column mean; even so, it treats the predicted value as if it had been observed, which slightly reduces the standard errors ${c(['schafer2002'])}.`,
      R`In the paper, the method section should tell each preparation, how many cases left and why.`,
    ]),
    codes: () => intro(lang, () => [
      'Definição dos códigos de valor ausente',
      R`Este passo indica quais números da base significam falta de resposta.`,
      R`Questionários costumam registrar a falta de resposta com um código, como −99. Lido como valor, ele distorce médias, variâncias e correlações. Com menos de 5% de ausentes por indicador, as formas usuais de tratamento, como a substituição pela média, mudam pouco o resultado ${c(['hair2021', '18'])}.`,
      R`No trabalho, responde à pergunta sobre como os dados ausentes foram tratados.`,
    ], () => [
      'Setting the missing value codes',
      R`This step states which numbers in the data mean that there was no answer.`,
      R`Questionnaires often record a missing answer with a code, such as −99. Read as a value, it distorts means, variances and correlations. With less than 5% missing per indicator, the usual treatments, such as mean replacement, change the result very little ${c(['hair2021', '18'])}.`,
      R`In the paper, it answers the question of how missing data were treated.`,
    ]),
    cells: () => intro(lang, () => [
      'Correção de valores da base',
      R`Este passo altera, um a um, valores da base já importada.`,
      R`Erros de digitação e valores fora da escala afetam diretamente as estimativas. A correção precisa ficar documentada, com o valor antigo e o novo, para que a base final possa ser refeita a partir da original.`,
      R`No trabalho, permite declarar quais respostas foram alteradas. O motivo de cada alteração deve ser informado pelo autor, porque a ferramenta registra só o que mudou.`,
    ], () => [
      'Correcting values in the data',
      R`This step changes, one by one, values in the data already imported.`,
      R`Typing errors and values outside the scale directly affect the estimates. The correction must be documented, with the old and the new value, so that the final data can be rebuilt from the original.`,
      R`In the paper, it makes it possible to state which answers were changed. The reason for each change must be given by the author, because the tool records only what changed.`,
    ]),
    explore: () => intro(lang, () => [
      'Exame das estatísticas descritivas',
      R`Este passo resume cada coluna da base: casos válidos, ausentes, média, desvio-padrão, mínimo, máximo, assimetria e curtose.`,
      R`O exame permite achar valores impossíveis, colunas sem variação e excesso de respostas ausentes antes da estimação. A PLS-SEM não supõe distribuição normal dos dados ${c(['hair2021', '20'])}, mas conhecer a distribuição ajuda a interpretar os resultados.`,
      R`No trabalho, alimenta a tabela descritiva da amostra.`,
    ], () => [
      'Examining the descriptive statistics',
      R`This step summarizes each column of the data: valid and missing cases, mean, standard deviation, minimum, maximum, skewness and kurtosis.`,
      R`The examination helps find impossible values, columns with no variation and too many missing answers before estimation. PLS-SEM does not assume normally distributed data ${c(['hair2021', '20'])}, but knowing the distribution helps interpret the results.`,
      R`In the paper, it feeds the descriptive table of the sample.`,
    ]),
    model: () => intro(lang, () => [
      'Especificação do modelo',
      R`Este passo traduz as hipóteses em um diagrama. O modelo estrutural liga os constructos entre si, e o modelo de mensuração liga cada constructo aos seus indicadores.`,
      R`O método só estima as relações desenhadas; por isso, a teoria vem antes do cálculo. O sentido da mensuração também é uma decisão teórica: em um constructo reflexivo, os indicadores são manifestações dele; em um formativo, são as suas causas ${c(['jarvis2003'])}.`,
      R`No trabalho, corresponde ao modelo conceitual, às hipóteses e à figura que as representa.`,
    ], () => [
      'Specifying the model',
      R`This step translates the hypotheses into a diagram. The structural model links the constructs to each other, and the measurement model links each construct to its indicators.`,
      R`The method estimates only the relationships that were drawn; that is why theory comes before calculation. The direction of measurement is also a theoretical decision: in a reflective construct, the indicators are its manifestations; in a formative one, they are its causes ${c(['jarvis2003'])}.`,
      R`In the paper, it corresponds to the conceptual model, the hypotheses and the figure that represents them.`,
    ]),
    revision: () => intro(lang, () => [
      'Revisão do modelo',
      R`Este passo altera o desenho depois de já ter havido cálculo.`,
      R`Um modelo pode mudar por razões teóricas ou depois do exame dos critérios de qualidade. Cada mudança produz outro modelo, com outros resultados: os números obtidos antes deixam de valer para o novo desenho.`,
      R`No trabalho, permite relatar a sequência de versões e distinguir o que foi planejado do que foi ajustado com base nos dados.`,
    ], () => [
      'Revising the model',
      R`This step changes the drawing after a calculation has already taken place.`,
      R`A model may change for theoretical reasons or after the quality criteria are examined. Each change produces another model, with other results: the numbers obtained before no longer apply to the new drawing.`,
      R`In the paper, it makes it possible to report the sequence of versions and to tell what was planned from what was adjusted based on the data.`,
    ]),
    settings: () => intro(lang, () => [
      'Definição das opções do algoritmo',
      R`Este passo fixa o esquema de ponderação, o tratamento de ausentes, o número máximo de iterações e o critério de parada.`,
      R`As opções interferem no resultado numérico. Informá-las é parte do que permite a outra pessoa repetir o cálculo ${c(['peng2011'])}.`,
      R`No trabalho, completa a descrição do procedimento de estimação.`,
    ], () => [
      'Setting the algorithm options',
      R`This step fixes the weighting scheme, the treatment of missing values, the maximum number of iterations and the stop criterion.`,
      R`The options affect the numerical result. Reporting them is part of what allows someone else to repeat the calculation ${c(['peng2011'])}.`,
      R`In the paper, it completes the description of the estimation procedure.`,
    ]),
    engine: () => intro(lang, () => [
      'Escolha do motor de cálculo',
      R`Este passo define qual programa faz as contas: o núcleo da própria ferramenta ou o pacote _seminr_, do R, executado no navegador ou no computador do usuário.`,
      R`Os motores executam o mesmo método. Usar o _seminr_ ${c(['ray2026'])} serve de conferência independente.`,
      R`No trabalho, identifica o programa que produziu os números relatados.`,
    ], () => [
      'Choosing the calculation engine',
      R`This step defines which program does the math: the core of the tool itself or the R package _seminr_, run in the browser or on the user’s computer.`,
      R`The engines run the same method. Using _seminr_ ${c(['ray2026'])} serves as an independent check.`,
      R`In the paper, it identifies the program that produced the reported numbers.`,
    ]),
    estimate: () => intro(lang, () => [
      'Estimação pelo algoritmo PLS-SEM',
      R`Este passo calcula os escores dos constructos e, a partir deles, os pesos, as cargas, os coeficientes de caminho e a variância explicada.`,
      R`O algoritmo alterna, até convergir, entre a aproximação dos escores pelo modelo de mensuração e pelo modelo estrutural. Depois, estima os caminhos por regressões de mínimos quadrados ${c(['tenenhaus2005'])}. É o passo que transforma o desenho em números que podem ser avaliados.`,
      R`No trabalho, os coeficientes e o R² entram na figura do modelo estimado e abrem a seção de resultados.`,
    ], () => [
      'Estimation with the PLS-SEM algorithm',
      R`This step calculates the construct scores and, from them, the weights, the loadings, the path coefficients and the explained variance.`,
      R`The algorithm alternates, until it converges, between approximating the scores through the measurement model and through the structural model. It then estimates the paths with least squares regressions ${c(['tenenhaus2005'])}. It is the step that turns the drawing into numbers that can be assessed.`,
      R`In the paper, the coefficients and the R² appear in the figure of the estimated model and open the results section.`,
    ]),
    bootstrap: () => intro(lang, () => [
      'Bootstrapping',
      R`Este passo testa a significância estatística dos caminhos, dos pesos, das cargas e dos efeitos indiretos.`,
      R`A PLS-SEM não supõe uma distribuição conhecida para as estimativas. O erro-padrão vem da reamostragem: sorteiam-se subamostras com reposição, estima-se o modelo em cada uma e mede-se a variação entre elas ${c(['streukens2016'])}. O resultado final deve usar 10.000 subamostras ${c(['hair2021', '65'])}.`,
      R`No trabalho, fornece o valor t, o valor-p e o intervalo de confiança que dão ou não apoio a cada hipótese.`,
    ], () => [
      'Bootstrapping',
      R`This step tests the statistical significance of the paths, the weights, the loadings and the indirect effects.`,
      R`PLS-SEM does not assume a known distribution for the estimates. The standard error comes from resampling: subsamples are drawn with replacement, the model is estimated in each one and the variation among them is measured ${c(['streukens2016'])}. The final result should use 10,000 subsamples ${c(['hair2021', '65'])}.`,
      R`In the paper, it provides the t value, the p value and the confidence interval that support each hypothesis or not.`,
    ]),
    predict: () => intro(lang, () => [
      'PLSpredict',
      R`Este passo mede se o modelo prevê casos que não participaram da estimação.`,
      R`O R² descreve o ajuste à própria amostra; o poder preditivo precisa ser verificado fora dela. O procedimento divide a amostra em grupos, estima o modelo sem um deles e prevê os casos que ficaram de fora ${c(['shmueli2019'])}.`,
      R`No trabalho, apoia afirmações sobre a capacidade do modelo de prever, e não só de explicar.`,
    ], () => [
      'PLSpredict',
      R`This step measures whether the model predicts cases that did not take part in the estimation.`,
      R`The R² describes the fit to the sample itself; predictive power must be checked outside it. The procedure splits the sample into folds, estimates the model without one of them and predicts the cases left out ${c(['shmueli2019'])}.`,
      R`In the paper, it supports statements about the ability of the model to predict, not only to explain.`,
    ]),
    analysis: () => intro(lang, () => [
      'Análise complementar',
      R`Este passo roda uma análise além da estimação, do bootstrapping e do PLSpredict.`,
      R`Análises complementares respondem a perguntas específicas sobre o modelo e reforçam, ou relativizam, os resultados principais.`,
      R`No trabalho, entra quando a pergunta de pesquisa ou os avaliadores pedirem essa verificação.`,
    ], () => [
      'Additional analysis',
      R`This step runs an analysis beyond estimation, bootstrapping and PLSpredict.`,
      R`Additional analyses answer specific questions about the model and strengthen, or put into perspective, the main results.`,
      R`In the paper, it is included when the research question or the reviewers call for this check.`,
    ]),
    stopped: () => intro(lang, () => [
      'Cálculo interrompido',
      R`Este passo registra um cálculo que não chegou ao fim.`,
      R`Um cálculo interrompido não produz resultado, mas faz parte do percurso e explica as repetições que vêm depois.`,
      R`No trabalho, em geral não é relatado; consta aqui para que o percurso fique completo.`,
    ], () => [
      'Interrupted calculation',
      R`This step records a calculation that did not reach the end.`,
      R`An interrupted calculation produces no result, but it is part of the path and explains the repetitions that follow.`,
      R`In the paper, it is usually not reported; it is included here so that the path is complete.`,
    ]),
    files: () => intro(lang, () => [
      'Exportação de resultados',
      R`Este passo leva tabelas, figuras e dados para fora da ferramenta.`,
      R`Guardar os arquivos gerados permite conferir, mais tarde, se os números do texto são os mesmos do cálculo.`,
      R`No trabalho, esses arquivos são a fonte das tabelas, das figuras e dos apêndices.`,
    ], () => [
      'Exporting results',
      R`This step takes tables, figures and data out of the tool.`,
      R`Keeping the generated files makes it possible to check, later on, whether the numbers in the text are the same as those of the calculation.`,
      R`In the paper, these files are the source of the tables, the figures and the appendices.`,
    ]),
    code: () => intro(lang, () => [
      'Geração do código R',
      R`Este passo escreve o modelo na linguagem do pacote _seminr_ ${c(['ray2026'])}.`,
      R`O código é uma descrição exata do procedimento e permite que outra pessoa o execute fora da ferramenta, condição da pesquisa reprodutível ${c(['peng2011'])}.`,
      R`No trabalho, pode entrar como apêndice ou como material suplementar.`,
    ], () => [
      'Generating the R code',
      R`This step writes the model in the language of the _seminr_ package ${c(['ray2026'])}.`,
      R`The code is an exact description of the procedure and allows someone else to run it outside the tool, a condition of reproducible research ${c(['peng2011'])}.`,
      R`In the paper, it can be included as an appendix or as supplementary material.`,
    ]),
    console: () => intro(lang, () => [
      'Execução de código R',
      R`Este passo executa comandos escritos pelo usuário, com os dados e o modelo do projeto à disposição.`,
      R`O console atende a análises que as telas da ferramenta não cobrem. O código e a resposta ficam registrados porque não há outra forma de saber o que foi pedido.`,
      R`No trabalho, documenta análises complementares.`,
    ], () => [
      'Running R code',
      R`This step runs commands written by the user, with the data and the model of the project at hand.`,
      R`The console serves analyses that the screens of the tool do not cover. The code and the answer are recorded because there is no other way of knowing what was asked.`,
      R`In the paper, it documents complementary analyses.`,
    ]),
    verify: () => intro(lang, () => [
      'Conferência com o pacote seminr',
      R`Este passo recalcula o modelo em R, com o pacote _seminr_ ${c(['ray2026'])}, e compara cada número com o da ferramenta.`,
      R`A coincidência entre dois programas escritos de forma independente reduz o risco de erro de implementação.`,
      R`No trabalho, sustenta a confiança nos números relatados.`,
    ], () => [
      'Checking against the seminr package',
      R`This step recalculates the model in R, with the _seminr_ package ${c(['ray2026'])}, and compares each number with that of the tool.`,
      R`Agreement between two independently written programs reduces the risk of implementation errors.`,
      R`In the paper, it supports confidence in the reported numbers.`,
    ]),
  }
  return all[topic]()
}

export function sectionIntro(id: string, lang: Lang, c: Cite): Intro | null {
  const all: Record<SectionId, () => Intro> = {
    summary: () => intro(lang, () => [
      'Leitura do resumo dos resultados',
      R`Este passo mostra a variância explicada e quantos valores atendem a cada critério.`,
      R`O resumo orienta por onde começar. A avaliação parte do modelo de mensuração e só depois passa ao modelo estrutural, porque caminhos entre constructos mal medidos não têm interpretação segura ${c(['hair2021'])}.`,
      R`No trabalho, ajuda a definir a ordem da seção de resultados.`,
    ], () => [
      'Reading the summary of results',
      R`This step shows the explained variance and how many values meet each criterion.`,
      R`The summary guides where to start. The assessment begins with the measurement model and only then moves on to the structural model, because paths between poorly measured constructs cannot be safely interpreted ${c(['hair2021'])}.`,
      R`In the paper, it helps define the order of the results section.`,
    ]),
    paths: () => intro(lang, () => [
      'Exame dos coeficientes de caminho',
      R`Este passo mostra a força e o sentido de cada relação direta entre constructos.`,
      R`O coeficiente informa quantos desvios-padrão o constructo de destino muda, em média, quando o de origem sobe um desvio-padrão e os demais preditores ficam constantes ${c(['hair2021', '118'])}. O tamanho do coeficiente, sozinho, não diz se ele é estatisticamente significativo.`,
      R`No trabalho, é a primeira resposta a cada hipótese.`,
    ], () => [
      'Examining the path coefficients',
      R`This step shows the strength and the direction of each direct relationship between constructs.`,
      R`The coefficient tells by how many standard deviations the target construct changes, on average, when the source construct rises by one standard deviation and the other predictors stay constant ${c(['hair2021', '118'])}. The size of the coefficient alone does not tell whether it is statistically significant.`,
      R`In the paper, it is the first answer to each hypothesis.`,
    ]),
    indirect: () => intro(lang, () => [
      'Exame dos efeitos indiretos',
      R`Este passo calcula os efeitos que passam por um ou mais constructos intermediários.`,
      R`Um constructo pode influenciar outro sem que haja seta direta entre os dois. O efeito indireto é o produto dos coeficientes do trajeto e é a base da análise de mediação ${c(['hair2021', '144'])}.`,
      R`No trabalho, apoia as hipóteses de mediação.`,
    ], () => [
      'Examining the indirect effects',
      R`This step calculates the effects that go through one or more intermediate constructs.`,
      R`A construct may influence another with no direct arrow between them. The indirect effect is the product of the coefficients along the route and is the basis of mediation analysis ${c(['hair2021', '144'])}.`,
      R`In the paper, it supports the mediation hypotheses.`,
    ]),
    totals: () => intro(lang, () => [
      'Exame dos efeitos totais',
      R`Este passo soma o efeito direto e todos os indiretos de um constructo sobre outro.`,
      R`O efeito total dá um retrato mais completo da importância de cada constructo do que o coeficiente direto ${c(['hair2021', '118'])}.`,
      R`No trabalho, ajuda a discutir quais constructos mais pesam sobre o resultado de interesse.`,
    ], () => [
      'Examining the total effects',
      R`This step adds the direct effect and all the indirect effects of one construct on another.`,
      R`The total effect gives a more complete picture of the importance of each construct than the direct coefficient ${c(['hair2021', '118'])}.`,
      R`In the paper, it helps discuss which constructs weigh most on the outcome of interest.`,
    ]),
    loadings: () => intro(lang, () => [
      'Exame das cargas externas',
      R`Este passo mede a correlação de cada indicador com o seu constructo.`,
      R`A carga ao quadrado é a parte da variância do indicador que o constructo explica. É o primeiro exame dos constructos reflexivos: indicadores com carga baixa medem pouco do conceito ${c(['hair2021', '77'])}.`,
      R`No trabalho, compõe a tabela de avaliação do modelo de mensuração e justifica a permanência ou a retirada de indicadores.`,
    ], () => [
      'Examining the outer loadings',
      R`This step measures the correlation of each indicator with its construct.`,
      R`The squared loading is the share of the variance of the indicator that the construct explains. It is the first examination of reflective constructs: indicators with low loadings measure little of the concept ${c(['hair2021', '77'])}.`,
      R`In the paper, it is part of the measurement model assessment table and justifies keeping or removing indicators.`,
    ]),
    weights: () => intro(lang, () => [
      'Exame dos pesos externos',
      R`Este passo mostra quanto cada indicador contribui para o escore do constructo.`,
      R`Em constructos formativos, cada indicador responde por uma parte do conceito. O peso indica a importância relativa dessa parte, descontados os demais indicadores ${c(['hair2021', '95-96'])}.`,
      R`No trabalho, é a base da avaliação dos constructos formativos.`,
    ], () => [
      'Examining the outer weights',
      R`This step shows how much each indicator contributes to the construct score.`,
      R`In formative constructs, each indicator accounts for a part of the concept. The weight indicates the relative importance of that part, net of the other indicators ${c(['hair2021', '95-96'])}.`,
      R`In the paper, it is the basis for assessing formative constructs.`,
    ]),
    moderation: () => intro(lang, () => [
      'Exame da moderação',
      R`Este passo verifica se um constructo muda a força da relação entre outros dois.`,
      R`A moderação aparece como um termo de interação, produto do preditor pelo moderador. Na abordagem de dois estágios, usada aqui, os escores são estimados primeiro e o produto entra depois ${c(['becker2018'])}.`,
      R`No trabalho, responde a hipóteses do tipo “o efeito depende de”.`,
    ], () => [
      'Examining moderation',
      R`This step checks whether a construct changes the strength of the relationship between two others.`,
      R`Moderation appears as an interaction term, the product of the predictor and the moderator. In the two-stage approach, used here, the scores are estimated first and the product comes in afterwards ${c(['becker2018'])}.`,
      R`In the paper, it answers hypotheses of the “the effect depends on” kind.`,
    ]),
    r2: () => intro(lang, () => [
      'Exame do R²',
      R`Este passo mostra que parte da variância de cada constructo endógeno o modelo explica.`,
      R`O R² mede o poder explicativo dentro da amostra. Ele cresce com o número de preditores; por isso, deve ser lido no contexto do estudo e ao lado do R² ajustado ${c(['hair2021', '118-119'])}.`,
      R`No trabalho, indica quanto do fenômeno o modelo consegue explicar.`,
    ], () => [
      'Examining the R²',
      R`This step shows what share of the variance of each endogenous construct the model explains.`,
      R`The R² measures explanatory power within the sample. It grows with the number of predictors; it must therefore be read in the context of the study and next to the adjusted R² ${c(['hair2021', '118-119'])}.`,
      R`In the paper, it indicates how much of the phenomenon the model can explain.`,
    ]),
    f2: () => intro(lang, () => [
      'Exame do tamanho do efeito (f²)',
      R`Este passo mede quanto o R² de um constructo cai quando um dos seus preditores é retirado.`,
      R`O f² mostra a importância de cada preditor para explicar o constructo. Em geral, segue a ordem de tamanho dos coeficientes; quando não segue, traz informação nova e merece ser relatado ${c(['hair2021', '119'])}.`,
      R`No trabalho, qualifica a discussão de cada hipótese apoiada.`,
    ], () => [
      'Examining the effect size (f²)',
      R`This step measures how much the R² of a construct drops when one of its predictors is removed.`,
      R`The f² shows the importance of each predictor in explaining the construct. It usually follows the ranking of the coefficients; when it does not, it brings new information and deserves to be reported ${c(['hair2021', '119'])}.`,
      R`In the paper, it qualifies the discussion of each supported hypothesis.`,
    ]),
    reliability: () => intro(lang, () => [
      'Exame da confiabilidade e da validade convergente',
      R`Este passo verifica se os indicadores de um constructo reflexivo medem a mesma coisa, de forma consistente.`,
      R`A confiabilidade mostra o quanto os indicadores se associam entre si, e a variância média extraída (AVE) mostra quanto da variância deles o constructo explica ${c(['hair2021', '77-78'])}. Sem isso, não se sabe o que os caminhos do modelo estão relacionando.`,
      R`No trabalho, compõe a tabela de avaliação do modelo de mensuração.`,
    ], () => [
      'Examining reliability and convergent validity',
      R`This step checks whether the indicators of a reflective construct consistently measure the same thing.`,
      R`Reliability shows how strongly the indicators are associated with each other, and the average variance extracted (AVE) shows how much of their variance the construct explains ${c(['hair2021', '77-78'])}. Without it, there is no telling what the paths of the model are relating.`,
      R`In the paper, it is part of the measurement model assessment table.`,
    ]),
    dimensions: () => intro(lang, () => [
      'Exame das dimensões dos constructos de ordem superior',
      R`Este passo avalia as partes que medem um conceito mais amplo, chamado constructo de ordem superior.`,
      R`O constructo de ordem superior só é bem medido se cada dimensão também for. Por isso as dimensões são avaliadas primeiro, com os seus próprios indicadores, e depois os escores delas entram como indicadores do constructo mais amplo ${c(['sarstedt2019'])}.`,
      R`No trabalho, vem antes da avaliação do constructo de ordem superior, na seção do modelo de mensuração.`,
    ], () => [
      'Examining the dimensions of the higher-order constructs',
      R`This step assesses the parts that measure a broader concept, called a higher-order construct.`,
      R`A higher-order construct is well measured only if each dimension is too. The dimensions are therefore assessed first, with their own indicators, and then their scores become indicators of the broader construct ${c(['sarstedt2019'])}.`,
      R`In the paper, it comes before the assessment of the higher-order construct, in the measurement model section.`,
    ]),
    discriminant: () => intro(lang, () => [
      'Exame da validade discriminante',
      R`Este passo verifica se cada constructo é, de fato, diferente dos outros.`,
      R`Dois constructos que medem quase a mesma coisa confundem a leitura dos caminhos. A razão HTMT compara as correlações entre indicadores de constructos diferentes com as de um mesmo constructo e é o critério recomendado ${c(['henseler2015'], ['hair2021', '79'])}.`,
      R`No trabalho, compõe a tabela de avaliação do modelo de mensuração.`,
    ], () => [
      'Examining discriminant validity',
      R`This step checks whether each construct is truly different from the others.`,
      R`Two constructs that measure almost the same thing confuse the reading of the paths. The HTMT ratio compares the correlations between indicators of different constructs with those of the same construct and is the recommended criterion ${c(['henseler2015'], ['hair2021', '79'])}.`,
      R`In the paper, it is part of the measurement model assessment table.`,
    ]),
    vif: () => intro(lang, () => [
      'Exame da colinearidade',
      R`Este passo mostra se preditores ou indicadores repetem a mesma informação.`,
      R`Preditores muito correlacionados distorcem os pesos e os coeficientes e aumentam o erro-padrão. O fator de inflação da variância (VIF) mede esse excesso ${c(['hair2021', '117'])}.`,
      R`No trabalho, antecede a leitura dos coeficientes e dá segurança a ela.`,
    ], () => [
      'Examining collinearity',
      R`This step shows whether predictors or indicators carry the same information.`,
      R`Highly correlated predictors distort the weights and the coefficients and increase the standard error. The variance inflation factor (VIF) measures this excess ${c(['hair2021', '117'])}.`,
      R`In the paper, it comes before the reading of the coefficients and makes it safer.`,
    ]),
    fit: () => intro(lang, () => [
      'Exame do ajuste do modelo',
      R`Este passo mede a distância entre as correlações observadas e as que o modelo implica.`,
      R`Um modelo pode explicar boa parte da variância e, ainda assim, deixar de fora relações presentes nos dados. O SRMR resume essa discrepância em uma só medida ${c(['henseler2014'])}; valores de até 0,08 costumam indicar bom ajuste ${c(['hu1999'])}.`,
      R`No trabalho, acompanha a avaliação do modelo como sinal de alerta contra má especificação.`,
    ], () => [
      'Examining the model fit',
      R`This step measures the distance between the observed correlations and those implied by the model.`,
      R`A model may explain a good share of the variance and still leave out relationships present in the data. The SRMR summarizes this discrepancy in a single measure ${c(['henseler2014'])}; values up to 0.08 usually indicate good fit ${c(['hu1999'])}.`,
      R`In the paper, it goes with the model assessment as a warning sign against misspecification.`,
    ]),
    'exact-fit': () => intro(lang, () => [
      'Teste de ajuste exato',
      R`Este passo verifica se a distância entre o modelo e os dados cabe no que o acaso da amostra produziria.`,
      R`Os dados são transformados para que o modelo seja verdadeiro neles e, em seguida, reamostrados muitas vezes. Assim se obtém a distribuição do desajuste sob um modelo correto; se o desajuste observado passa do limite de 95%, o modelo é rejeitado ${c(['dijkstra2015'])}.`,
      R`No trabalho, complementa o SRMR com um teste estatístico do ajuste.`,
    ], () => [
      'Exact fit test',
      R`This step checks whether the distance between the model and the data fits within what sampling chance would produce.`,
      R`The data are transformed so that the model is true in them, and then resampled many times. This gives the distribution of the misfit under a correct model; if the observed misfit exceeds the 95% bound, the model is rejected ${c(['dijkstra2015'])}.`,
      R`In the paper, it complements the SRMR with a statistical test of fit.`,
    ]),
    ipma: () => intro(lang, () => [
      'Mapa de importância e desempenho',
      R`Este passo cruza a influência de cada constructo sobre o resultado com o desempenho médio que ele tem hoje.`,
      R`Um caminho forte diz o que importa, mas não diz onde há espaço para melhorar. Ao pôr os escores em uma escala de 0 a 100, o mapa mostra os constructos de grande influência e desempenho baixo, que são os primeiros candidatos à ação ${c(['ringle2016'])}.`,
      R`No trabalho, apoia as implicações práticas, na discussão dos resultados.`,
    ], () => [
      'Importance-performance map',
      R`This step crosses the influence of each construct on the outcome with its current average performance.`,
      R`A strong path tells what matters, but not where there is room for improvement. By putting the scores on a 0 to 100 scale, the map shows the constructs with great influence and low performance, which are the first candidates for action ${c(['ringle2016'])}.`,
      R`In the paper, it supports the practical implications, in the discussion of the results.`,
    ]),
    cta: () => intro(lang, () => [
      'Teste do tipo de mensuração (CTA-PLS)',
      R`Este passo verifica se os dados contrariam a mensuração reflexiva dos constructos.`,
      R`Quando os itens refletem uma só causa, certas diferenças entre produtos de covariâncias, as tétrades, são zero. O bootstrapping mostra se alguma delas se afasta de zero ${c(['gudergan2008'])}. O teste não substitui a teoria, que decide entre reflexivo e formativo ${c(['bollen2000'])}.`,
      R`No trabalho, sustenta a escolha do modelo de mensuração.`,
    ], () => [
      'Test of the measurement type (CTA-PLS)',
      R`This step checks whether the data contradict the reflective measurement of the constructs.`,
      R`When items reflect a single cause, certain differences between products of covariances, the tetrads, are zero. Bootstrapping shows whether any of them departs from zero ${c(['gudergan2008'])}. The test does not replace theory, which decides between reflective and formative ${c(['bollen2000'])}.`,
      R`In the paper, it supports the choice of the measurement model.`,
    ]),
    bias: () => intro(lang, () => [
      'Viés do método comum',
      R`Este passo procura sinais de que a forma de coleta, e não os constructos, criou parte das relações.`,
      R`Quando preditores e resultados vêm da mesma pessoa e do mesmo instrumento, as correlações podem ficar infladas ${c(['podsakoff2003'])}. O VIF de cada constructo contra todos os outros, com limite de 3,3, serve de alerta ${c(['kock2015'])}.`,
      R`No trabalho, entra na seção de método, junto com os cuidados tomados na coleta.`,
    ], () => [
      'Common method bias',
      R`This step looks for signs that the way of collecting the data, rather than the constructs, created part of the relationships.`,
      R`When predictors and outcomes come from the same person and the same instrument, correlations may be inflated ${c(['podsakoff2003'])}. The VIF of each construct against all others, with a cutoff of 3.3, serves as a warning ${c(['kock2015'])}.`,
      R`In the paper, it belongs in the method section, together with the care taken in data collection.`,
    ]),
    copula: () => intro(lang, () => [
      'Endogeneidade',
      R`Este passo procura sinais de que uma causa não medida distorce algum caminho.`,
      R`Se algo fora do modelo influencia a origem e o destino, o coeficiente mistura os dois efeitos. A cópula gaussiana acrescenta à regressão um termo que representa essa ligação ${c(['hult2018'])}. O teste depende de amostra grande e de origem sem distribuição normal ${c(['becker2022'])}; por isso o relatório diz antes se ele tem força.`,
      R`No trabalho, entra entre as verificações de robustez.`,
    ], () => [
      'Endogeneity',
      R`This step looks for signs that an unmeasured cause distorts some path.`,
      R`If something outside the model influences the source and the target, the coefficient mixes both effects. The Gaussian copula adds to the regression a term that represents that link ${c(['hult2018'])}. The test depends on a large sample and on a non-normal source ${c(['becker2022'])}; so the report first tells whether it has strength.`,
      R`In the paper, it belongs among the robustness checks.`,
    ]),
    fimix: () => intro(lang, () => [
      'Grupos escondidos (FIMIX-PLS)',
      R`Este passo verifica se os casos vêm de grupos com caminhos diferentes, que ninguém apontou de antemão.`,
      R`Um só modelo para pessoas muito diferentes pode esconder efeitos opostos. O método estima de um a cinco segmentos e compara as soluções por critérios de informação; o AIC3 e o CAIC são lidos juntos ${c(['sarstedt2011'])}.`,
      R`No trabalho, mostra que a heterogeneidade não observada foi verificada.`,
    ], () => [
      'Hidden groups (FIMIX-PLS)',
      R`This step checks whether the cases come from groups with different paths, which nobody pointed out beforehand.`,
      R`A single model for very different people may hide opposite effects. The method estimates from one to five segments and compares the solutions with information criteria; AIC3 and CAIC are read together ${c(['sarstedt2011'])}.`,
      R`In the paper, it shows that unobserved heterogeneity was checked.`,
    ]),
    pos: () => intro(lang, () => [
      'Segmentos pela predição (PLS-POS)',
      R`Este passo divide os casos nos segmentos em que o modelo mais explica.`,
      R`A busca troca um caso de segmento por vez enquanto a soma dos R² subir, e reestima o modelo a cada troca, inclusive a mensuração ${c(['becker2013'])}.`,
      R`No trabalho, ajuda a descrever tipos de pessoas, sempre como achado exploratório.`,
    ], () => [
      'Prediction-oriented segments (PLS-POS)',
      R`This step splits the cases into the segments in which the model explains the most.`,
      R`The search moves one case at a time as long as the sum of the R² values rises, and re-estimates the model at each move, measurement included ${c(['becker2013'])}.`,
      R`In the paper, it helps describe types of people, always as an exploratory finding.`,
    ]),
    simulation: () => intro(lang, () => [
      'Simulação de poder',
      R`Este passo mostra quantas pessoas são necessárias para que cada caminho do modelo apareça.`,
      R`Pesquisas inteiras foram sorteadas dos dados, com vários tamanhos, e cada uma foi testada com bootstrapping. O poder, o desvio da média e a cobertura do intervalo seguem os limites usuais para esse tipo de estudo ${c(['muthen2002'])}.`,
      R`No trabalho, justifica o tamanho planejado para a próxima coleta. Não explica por que um caminho não saiu significativo nesta ${c(['hoenig2001'])}.`,
    ], () => [
      'Power simulation',
      R`This step shows how many people are needed for each path of the model to show up.`,
      R`Whole studies were drawn from the data, with several sizes, and each one was tested with bootstrapping. Power, the deviation of the mean and the coverage of the interval follow the usual cutoffs for this type of study ${c(['muthen2002'])}.`,
      R`In the paper, it justifies the size planned for the next data collection. It does not explain why a path was not significant in this one ${c(['hoenig2001'])}.`,
    ]),
    nested: () => intro(lang, () => [
      'Pessoas dentro de grupos',
      R`Este passo verifica se os caminhos se mantêm quando se considera que pessoas do mesmo grupo se parecem.`,
      R`Os escores vêm do PLS-SEM com todos os casos, e cada equação interna foi refeita como regressão multinível, com os graus de liberdade de Satterthwaite ${c(['kuznetsova2017'])}. A mensuração é a mesma para todos os grupos. Quando há constructos sem seta entre si, a separação dirigida testa se falta alguma ${c(['shipley2009'])}.`,
      R`No trabalho, responde à pergunta do revisor sobre a dependência entre pessoas do mesmo grupo.`,
    ], () => [
      'People within groups',
      R`This step checks whether the paths hold when one considers that people in the same group are alike.`,
      R`The scores come from the PLS-SEM with all cases, and each inner equation was redone as a multilevel regression, with Satterthwaite degrees of freedom ${c(['kuznetsova2017'])}. The measurement is the same for all groups. When there are constructs with no arrow between them, directed separation tests whether any is missing ${c(['shipley2009'])}.`,
      R`In the paper, it answers the reviewer’s question about the dependence between people in the same group.`,
    ]),
    redundancy: () => intro(lang, () => [
      'Análise de redundância',
      R`Este passo verifica se os itens de um constructo formativo cobrem o conceito inteiro.`,
      R`O constructo formativo precisa explicar bem uma medida global do mesmo conceito, que pode ser uma só pergunta ${c(['cheah2018'])}. Um caminho de 0,70 ou mais indica validade convergente.`,
      R`No trabalho, é o primeiro critério da avaliação de constructos formativos.`,
    ], () => [
      'Redundancy analysis',
      R`This step checks whether the items of a formative construct cover the whole concept.`,
      R`The formative construct must explain well a global measure of the same concept, which may be a single question ${c(['cheah2018'])}. A path of 0.70 or more indicates convergent validity.`,
      R`In the paper, it is the first criterion in the assessment of formative constructs.`,
    ]),
    tree: () => intro(lang, () => [
      'Árvore de grupos (PATHMOX)',
      R`Este passo procura, entre as colunas que descrevem as pessoas, as que separam grupos com caminhos diferentes.`,
      R`A cada divisão, um teste F compara o modelo único com um modelo para cada lado, e fica a divisão em que os caminhos mais diferem ${c(['lamberti2016'])}. O valor-p foi corrigido pelo número de divisões testadas.`,
      R`No trabalho, indica com que coluna vale comparar grupos.`,
    ], () => [
      'Group tree (PATHMOX)',
      R`This step looks, among the columns that describe the people, for those that separate groups with different paths.`,
      R`At each split, an F test compares the single model with one model for each side, and the split in which the paths differ the most is kept ${c(['lamberti2016'])}. The p-value was corrected for the number of splits tested.`,
      R`In the paper, it shows which column is worth using to compare groups.`,
    ]),
    cbsem: () => intro(lang, () => [
      'PLS-SEM e CB-SEM lado a lado',
      R`Este passo calcula o mesmo modelo pelo método baseado em covariância e compara os resultados.`,
      R`O CB-SEM trata os constructos como fatores comuns e mede se o modelo reproduz as covariâncias dos dados. A estimação foi por máxima verossimilhança, com erros-padrão robustos e qui-quadrado corrigido para dados não normais ${c(['yuan2000'])}, como no pacote lavaan ${c(['rosseel2012'])}. O ajuste foi lido pelas referências usuais ${c(['hu1999'])}. Quando o modelo permite, os caminhos são conferidos por outras duas contas: em duas etapas ${c(['rosseel2024'])} e por instrumentos ${c(['bollen1996'])}. Com três ou mais setas para o mesmo destino, uma penalidade adaptativa ${c(['zou2006', 'jacobucci2016'])} mostra quais se sustentam. Quando há moderação, ela entra por produtos de itens ${c(['marsh2004'])}.`,
      R`No trabalho, mostra se as conclusões dependem do método escolhido.`,
    ], () => [
      'PLS-SEM and CB-SEM side by side',
      R`This step calculates the same model with the covariance-based method and compares the results.`,
      R`CB-SEM treats the constructs as common factors and measures whether the model reproduces the covariances of the data. The estimation was by maximum likelihood, with robust standard errors and a chi-square corrected for nonnormal data ${c(['yuan2000'])}, as in the lavaan package ${c(['rosseel2012'])}. The fit was read with the usual references ${c(['hu1999'])}. When the model allows it, the paths are checked with two other calculations: in two steps ${c(['rosseel2024'])} and by instruments ${c(['bollen1996'])}. With three or more arrows to the same target, an adaptive penalty ${c(['zou2006', 'jacobucci2016'])} shows which ones hold. When there is moderation, it enters through products of items ${c(['marsh2004'])}.`,
      R`In the paper, it shows whether the conclusions depend on the chosen method.`,
    ]),
    invariance: () => intro(lang, () => [
      'Invariância da mensuração',
      R`Este passo verifica se os itens medem os constructos do mesmo jeito nos dois grupos.`,
      R`Quatro modelos de fatores comuns foram comparados em sequência: mesma forma, mesmas cargas, mesmos interceptos e mesmos resíduos. O primeiro precisa ter bom ajuste ${c(['hu1999'])}. Cada passo seguinte se sustenta se o CFI não cai mais que 0,01 ${c(['cheung2002'])} e o RMSEA não sobe mais que 0,015; com até 300 casos, os limites são 0,005 e 0,010 ${c(['chen2007'])}.`,
      R`No trabalho, autoriza a comparar caminhos (mesmas cargas) e médias (mesmos interceptos) entre os grupos.`,
    ], () => [
      'Measurement invariance',
      R`This step checks whether the items measure the constructs in the same way in both groups.`,
      R`Four common factor models were compared in sequence: same form, same loadings, same intercepts and same residuals. The first needs good fit ${c(['hu1999'])}. Each following step holds if the CFI does not drop more than 0.01 ${c(['cheung2002'])} and the RMSEA does not rise more than 0.015; with up to 300 cases, the limits are 0.005 and 0.010 ${c(['chen2007'])}.`,
      R`In the paper, it allows comparing paths (same loadings) and means (same intercepts) between the groups.`,
    ]),
    qca: () => intro(lang, () => [
      'Combinações que bastam (fsQCA)',
      R`Este passo procura combinações de condições que, juntas, bastam para o resultado.`,
      R`Os escores do PLS-SEM foram transformados em graus de pertinência, de 0 a 1, com os percentis 95, 50 e 5 como referência ${c(['cangialosi2023'])}. As receitas são da solução complexa, que usa só combinações com casos nos dados; as condições centrais são as que aparecem também na solução parcimoniosa ${c(['cangialosi2023'])}.`,
      R`No trabalho, complementa os coeficientes de caminho: eles medem o efeito de cada constructo; as receitas mostram o que funciona em conjunto ${c(['rasoolimanesh2021'])}.`,
    ], () => [
      'Combinations that are enough (fsQCA)',
      R`This step looks for combinations of conditions that, together, are enough for the outcome.`,
      R`The PLS-SEM scores were turned into degrees of membership, from 0 to 1, with percentiles 95, 50 and 5 as anchors ${c(['cangialosi2023'])}. The recipes come from the complex solution, which uses only combinations with cases in the data; the core conditions are those that also appear in the parsimonious solution ${c(['cangialosi2023'])}.`,
      R`In the paper, it complements the path coefficients: they measure the effect of each construct; the recipes show what works together ${c(['rasoolimanesh2021'])}.`,
    ]),
    pcm: () => intro(lang, () => [
      'Contribuição do mediador (PCM)',
      R`Este passo verifica se o mediador ajuda a prever o resultado de casos novos.`,
      R`Um efeito indireto significativo descreve a amostra, mas não garante predição. O PCM compara, por validação cruzada, o erro de prever sem e com os valores do mediador ${c(['danks2021'])}.`,
      R`No trabalho, complementa a análise de mediação.`,
    ], () => [
      'Contribution of the mediator (PCM)',
      R`This step checks whether the mediator helps predict the outcome for new cases.`,
      R`A significant indirect effect describes the sample but does not guarantee prediction. The PCM compares, by cross-validation, the error of predicting without and with the mediator values ${c(['danks2021'])}.`,
      R`In the paper, it complements the mediation analysis.`,
    ]),
    curves: () => intro(lang, () => [
      'Relações em curva',
      R`Este passo testa se algum caminho faz curva em vez de seguir uma reta.`,
      R`Um efeito pode perder força quando a origem já é alta. Para testar isso, acrescenta-se ao modelo o quadrado da origem, um caminho por vez, e verifica-se a sua significância por bootstrapping ${c(['sarstedt2020'])}.`,
      R`No trabalho, serve de verificação de robustez do modelo linear.`,
    ], () => [
      'Curved relationships',
      R`This step tests whether any path bends instead of following a straight line.`,
      R`An effect may weaken when the source is already high. To test this, the square of the source is added to the model, one path at a time, and its significance is checked by bootstrapping ${c(['sarstedt2020'])}.`,
      R`In the paper, it serves as a robustness check of the linear model.`,
    ]),
    sample: () => intro(lang, () => [
      'Tamanho da amostra',
      R`Este passo mostra o menor caminho que a amostra permite perceber.`,
      R`Quanto menor o efeito, mais casos são necessários para distingui-lo do acaso. O método da raiz quadrada inversa liga o número de casos ao menor caminho detectável ${c(['kock2018'])}.`,
      R`No trabalho, justifica o tamanho da amostra e dá a medida certa para falar de resultados não significativos.`,
    ], () => [
      'Sample size',
      R`This step shows the smallest path that the sample can detect.`,
      R`The smaller the effect, the more cases are needed to tell it apart from chance. The inverse square root method links the number of cases to the smallest detectable path ${c(['kock2018'])}.`,
      R`In the paper, it justifies the sample size and gives the right measure for discussing non-significant results.`,
    ]),
    models: () => intro(lang, () => [
      'Comparação de modelos',
      R`Este passo confronta modelos rivais que explicam o mesmo resultado.`,
      R`O R² quase sempre sobe quando se acrescenta um caminho; por isso, não serve para escolher. O BIC desconta a complexidade e recupera melhor o modelo verdadeiro ${c(['sharma2019'])}. Os pesos mostram o quanto a escolha é segura ${c(['danks2020'])}, e o CVPAT testa se um modelo prevê melhor que o outro ${c(['liengaard2021'])}. A busca por setas a mais ou a menos é exploratória ${c(['maccallum1992'])}, e algumas setas poderiam ser invertidas sem mudar o ajuste ${c(['lee1990'])}.`,
      R`No trabalho, justifica o modelo adotado diante das explicações alternativas.`,
    ], () => [
      'Comparing models',
      R`This step confronts rival models that explain the same outcome.`,
      R`The R² almost always rises when a path is added; that is why it is not suited for choosing. The BIC discounts complexity and is better at recovering the true model ${c(['sharma2019'])}. The weights show how safe the choice is ${c(['danks2020'])}, and CVPAT tests whether one model predicts better than the other ${c(['liengaard2021'])}. The search for arrows to add or remove is exploratory ${c(['maccallum1992'])}, and some arrows could be reversed without changing the fit ${c(['lee1990'])}.`,
      R`In the paper, it justifies the adopted model against the alternative explanations.`,
    ]),
    nca: () => intro(lang, () => [
      'Análise de condição necessária',
      R`Este passo procura o mínimo de cada constructo sem o qual o resultado não ocorre.`,
      R`Um coeficiente alto indica que um constructo ajuda, mas a falta dele pode ser compensada por outros. Uma condição necessária não tem substituto: abaixo de certo nível, nenhum caso alcança o resultado ${c(['dul2016'])}. O tamanho da área vazia mede o efeito, e um teste de permutação verifica se ela poderia surgir por acaso ${c(['dul2020'])}. As duas leituras se completam no PLS-SEM ${c(['richter2020'])}.`,
      R`No trabalho, sustenta hipóteses de necessidade e indica o que garantir antes de investir no resto.`,
    ], () => [
      'Necessary condition analysis',
      R`This step looks for the minimum of each construct without which the outcome does not occur.`,
      R`A high coefficient indicates that a construct helps, but its absence may be offset by others. A necessary condition has no substitute: below a certain level, no case reaches the outcome ${c(['dul2016'])}. The size of the empty area measures the effect, and a permutation test checks whether it could arise by chance ${c(['dul2020'])}. The two readings complement each other in PLS-SEM ${c(['richter2020'])}.`,
      R`In the paper, it supports necessity hypotheses and indicates what to secure before investing in the rest.`,
    ]),
    groups: () => intro(lang, () => [
      'Comparação de grupos',
      R`Este passo separa os casos em dois grupos e verifica se as relações do modelo mudam de um para o outro.`,
      R`Uma média geral pode esconder relações diferentes. A comparação só faz sentido se os constructos forem medidos do mesmo jeito nos dois grupos, o que o procedimento MICOM verifica antes ${c(['henseler2016'])}. A diferença entre os caminhos é então comparada com a que surge ao sortear os casos entre os grupos ${c(['chin2010'])}.`,
      R`No trabalho, sustenta hipóteses sobre diferenças entre grupos ou justifica analisar todos os casos juntos.`,
    ], () => [
      'Comparing groups',
      R`This step splits the cases into two groups and checks whether the relationships of the model change from one to the other.`,
      R`An overall average may hide different relationships. The comparison only makes sense if the constructs are measured in the same way in both groups, which the MICOM procedure checks first ${c(['henseler2016'])}. The difference between the paths is then compared with the one that arises when cases are shuffled between the groups ${c(['chin2010'])}.`,
      R`In the paper, it supports hypotheses about differences between groups or justifies analyzing all cases together.`,
    ]),
    'boot-paths': () => intro(lang, () => [
      'Exame da significância dos caminhos',
      R`Este passo diz se cada coeficiente de caminho difere de zero além do que o acaso da amostra explicaria.`,
      R`O teste usa o erro-padrão obtido no bootstrapping. O intervalo de confiança mostra, além da significância, a precisão da estimativa ${c(['hair2021', '117'])}.`,
      R`No trabalho, é a tabela do teste de hipóteses.`,
    ], () => [
      'Examining the significance of the paths',
      R`This step tells whether each path coefficient differs from zero beyond what sampling chance would explain.`,
      R`The test uses the standard error obtained in bootstrapping. The confidence interval shows, besides significance, the precision of the estimate ${c(['hair2021', '117'])}.`,
      R`In the paper, it is the hypothesis testing table.`,
    ]),
    'boot-indirect': () => intro(lang, () => [
      'Exame da significância dos efeitos indiretos',
      R`Este passo testa os efeitos que passam por constructos intermediários.`,
      R`A reamostragem do próprio efeito indireto não supõe a forma da sua distribuição; por isso, substitui o teste de Sobel ${c(['hair2021', '143'])}.`,
      R`No trabalho, sustenta ou não as hipóteses de mediação.`,
    ], () => [
      'Examining the significance of the indirect effects',
      R`This step tests the effects that go through intermediate constructs.`,
      R`Resampling the indirect effect itself makes no assumption about the shape of its distribution; that is why it replaces the Sobel test ${c(['hair2021', '143'])}.`,
      R`In the paper, it supports the mediation hypotheses or not.`,
    ]),
    'boot-totals': () => intro(lang, () => [
      'Exame da significância dos efeitos totais',
      R`Este passo testa a soma dos efeitos diretos e indiretos.`,
      R`Um efeito direto pode não ser significativo e o total, sim, quando a influência passa por outros constructos.`,
      R`No trabalho, completa a discussão sobre a importância de cada constructo.`,
    ], () => [
      'Examining the significance of the total effects',
      R`This step tests the sum of the direct and indirect effects.`,
      R`A direct effect may not be significant while the total one is, when the influence goes through other constructs.`,
      R`In the paper, it completes the discussion on the importance of each construct.`,
    ]),
    'boot-measurement': () => intro(lang, () => [
      'Exame da significância de pesos e cargas',
      R`Este passo testa se cada indicador contribui de fato para o seu constructo.`,
      R`Nos constructos formativos, a decisão de manter ou retirar um indicador combina a significância do peso, o tamanho da carga e o conteúdo teórico ${c(['hair2021', '95-96'])}.`,
      R`No trabalho, justifica o conjunto final de indicadores.`,
    ], () => [
      'Examining the significance of weights and loadings',
      R`This step tests whether each indicator truly contributes to its construct.`,
      R`In formative constructs, the decision to keep or remove an indicator combines the significance of the weight, the size of the loading and the theoretical content ${c(['hair2021', '95-96'])}.`,
      R`In the paper, it justifies the final set of indicators.`,
    ]),
    'boot-htmt': () => intro(lang, () => [
      'Exame do intervalo do HTMT',
      R`Este passo verifica se a validade discriminante se mantém quando se considera a variação da amostra.`,
      R`Um HTMT abaixo do limite na amostra pode passar dele em outra. O limite superior do intervalo de confiança responde a essa dúvida ${c(['hair2021', '79'])}.`,
      R`No trabalho, reforça a tabela de validade discriminante.`,
    ], () => [
      'Examining the HTMT interval',
      R`This step checks whether discriminant validity holds when sampling variation is considered.`,
      R`An HTMT below the threshold in this sample may exceed it in another. The upper bound of the confidence interval answers this question ${c(['hair2021', '79'])}.`,
      R`In the paper, it reinforces the discriminant validity table.`,
    ]),
    'boot-r2': () => intro(lang, () => [
      'Exame do intervalo do R²',
      R`Este passo mostra a precisão com que o R² foi estimado.`,
      R`O R² calculado vale para a amostra; o intervalo indica entre que valores ele deve variar em amostras parecidas.`,
      R`No trabalho, acompanha o relato da variância explicada.`,
    ], () => [
      'Examining the R² interval',
      R`This step shows how precisely the R² was estimated.`,
      R`The calculated R² applies to the sample; the interval indicates between which values it should vary in similar samples.`,
      R`In the paper, it goes with the report of the explained variance.`,
    ]),
    mediation: () => intro(lang, () => [
      'Análise de mediação',
      R`Este passo classifica cada mediação pela significância do efeito indireto e do direto.`,
      R`Saber que existe efeito indireto não basta: é preciso dizer se ele acompanha o efeito direto, o substitui ou aponta em sentido contrário ${c(['zhao2010'], ['hair2021', '142-143'])}.`,
      R`No trabalho, responde às hipóteses de mediação e indica se ela é parcial ou total.`,
    ], () => [
      'Mediation analysis',
      R`This step classifies each mediation by the significance of the indirect and direct effects.`,
      R`Knowing that an indirect effect exists is not enough: one must tell whether it goes along with the direct effect, replaces it or points in the opposite direction ${c(['zhao2010'], ['hair2021', '142-143'])}.`,
      R`In the paper, it answers the mediation hypotheses and indicates whether mediation is partial or full.`,
    ]),
    'predict-items': () => intro(lang, () => [
      'Exame do poder preditivo',
      R`Este passo compara o erro de previsão do modelo com o de uma regressão linear sobre os mesmos indicadores.`,
      R`A comparação com uma referência simples mostra se a estrutura teórica ajuda a prever casos novos ${c(['shmueli2019'], ['hair2021', '120-121'])}.`,
      R`No trabalho, sustenta recomendações práticas baseadas no modelo.`,
    ], () => [
      'Examining predictive power',
      R`This step compares the prediction error of the model with that of a linear regression on the same indicators.`,
      R`The comparison with a simple benchmark shows whether the theoretical structure helps predict new cases ${c(['shmueli2019'], ['hair2021', '120-121'])}.`,
      R`In the paper, it supports practical recommendations based on the model.`,
    ]),
    config: () => intro(lang, () => [
      'Consulta à configuração do cálculo',
      R`Este passo reúne o que é preciso informar para que outra pessoa repita a análise.`,
      R`Dados, opções, semente aleatória e versão do programa mudam o resultado; relatá-los é condição da pesquisa reprodutível ${c(['peng2011'])}.`,
      R`No trabalho, pode ser transcrito na seção de método.`,
    ], () => [
      'Viewing the calculation settings',
      R`This step gathers what must be reported for someone else to repeat the analysis.`,
      R`Data, options, random seed and program version change the result; reporting them is a condition of reproducible research ${c(['peng2011'])}.`,
      R`In the paper, it can be transcribed in the method section.`,
    ]),
  }
  return id in all ? all[id as SectionId]() : null
}
