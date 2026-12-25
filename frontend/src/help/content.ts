import type { Text } from '../i18n.ts'

/** Passo a passo escrito de cada tela. É o que aparece enquanto não há vídeo. */
export interface HelpTopic {
  title: Text
  intro: Text
  steps: Text[]
  tips?: Text[]
}

export const help: Record<string, HelpTopic> = {
  start: {
    title: { pt: 'Por onde começar', en: 'Where to start' },
    intro: { pt: 'A análise tem quatro passos: dados, modelo, cálculo e interpretação. O rodapé mostra em qual deles você está e o que fazer.', en: 'The analysis has four steps: data, model, calculation and interpretation. The footer shows which one you are in and what to do.' },
    steps: [
      { pt: 'Para conhecer a ferramenta, abra o exemplo do livro: o modelo já vem desenhado.', en: 'To get to know the tool, open the example from the book: the model is already drawn.' },
      { pt: 'Para aprender desenhando, faça o tutorial guiado. Ele acompanha cada clique.', en: 'To learn by drawing, take the guided tutorial. It follows every click.' },
      { pt: 'Para a sua pesquisa, importe o seu arquivo do Excel, CSV, SPSS ou Stata.', en: 'For your research, import your Excel, CSV, SPSS or Stata file.' },
    ],
    tips: [{ pt: 'Os dados ficam no seu navegador. Nada é enviado pela internet.', en: 'The data stay in your browser. Nothing is sent over the internet.' }],
  },
  data: {
    title: { pt: 'Conferir os dados', en: 'Check the data' },
    intro: { pt: 'Cada linha é um respondente e cada coluna, uma pergunta.', en: 'Each row is a respondent and each column, a question.' },
    steps: [
      { pt: 'Confira o número de casos e se as colunas numéricas foram reconhecidas.', en: 'Check the number of cases and whether numeric columns were recognized.' },
      { pt: 'Informe os códigos de ausente, como −99. Eles deixam de entrar nas contas.', en: 'Enter the missing value codes, such as −99. They are left out of the calculations.' },
      { pt: 'Veja nas estatísticas se mínimo e máximo respeitam a escala do questionário.', en: 'In the statistics, check that minimum and maximum match the questionnaire scale.' },
      { pt: 'Achou um valor errado? Na aba Casos, clique nele e corrija. Uma barra laranja marca o que mudou, e Ctrl+Z desfaz.', en: 'Found a wrong value? In the Cases tab, click it and correct it. An orange bar marks what changed, and Ctrl+Z undoes it.' },
      { pt: 'Abra a aba Modelo para desenhar.', en: 'Open the Model tab to draw.' },
    ],
    tips: [
      { pt: 'Assimetria ou curtose em excesso além de ±2 indica distribuição distante da normal. O PLS-SEM tolera, mas vale relatar.', en: 'Skewness or excess kurtosis beyond ±2 indicates a distribution far from normal. PLS-SEM tolerates it, but it is worth reporting.' },
      { pt: 'Para trocar o arquivo sem perder o desenho, use Substituir dados. Os nomes das colunas precisam ser os mesmos.', en: 'To change the file without losing the drawing, use Replace data. Column names must be the same.' },
    ],
  },
  model: {
    title: { pt: 'Desenhar o modelo', en: 'Draw the model' },
    intro: { pt: 'Constructos são elipses, indicadores são retângulos e hipóteses são setas.', en: 'Constructs are ellipses, indicators are rectangles and hypotheses are arrows.' },
    steps: [
      { pt: 'Na lista à esquerda, clique em um indicador e, com Shift, no último do bloco. Arraste para a tela.', en: 'In the list on the left, click an indicator and, holding Shift, the last one of the block. Drag them to the canvas.' },
      { pt: 'Confirme o nome sugerido e diga se o constructo é reflexivo ou formativo.', en: 'Confirm the suggested name and say whether the construct is reflective or formative.' },
      { pt: 'Aperte C e arraste de um constructo até outro para criar um caminho.', en: 'Press C and drag from one construct to another to create a path.' },
      { pt: 'Para uma moderação, arraste do moderador até o meio da seta.', en: 'For a moderation, drag from the moderator to the middle of the arrow.' },
      { pt: 'Clique em Calcular. Se algo faltar, a ferramenta diz o quê.', en: 'Click Calculate. If something is missing, the tool tells you what.' },
    ],
    tips: [
      { pt: 'Montar a partir dos dados cria todos os constructos de uma vez, pelo início do nome das colunas.', en: 'Build from the data creates all constructs at once, from the beginning of the column names.' },
      { pt: 'Na aba Hipóteses dá para escrever COMP -> CUSA em vez de desenhar.', en: 'In the Hypotheses tab you can type COMP -> CUSA instead of drawing.' },
      { pt: 'Conceito amplo, feito de partes? Crie um constructo vazio e, em Propriedades, Mais opções, escolha Medido por outros constructos. É o constructo de ordem superior; o exemplo da reputação traz um pronto.', en: 'A broad concept made of parts? Create an empty construct and, under Properties, More options, choose Measured by other constructs. This is the higher-order construct; the reputation example has one ready.' },
      { pt: 'Botão direito em um constructo inverte o modelo de mensuração e muda o lado dos indicadores.', en: 'Right-click a construct to invert the measurement model or change the indicator side.' },
    ],
  },
  report: {
    title: { pt: 'Ler o relatório', en: 'Read the report' },
    intro: { pt: 'Avalie primeiro a mensuração, depois o modelo estrutural. Cada tabela traz o critério, a fonte e o que fazer.', en: 'Assess measurement first, then the structural model. Each table shows the criterion, the source and what to do.' },
    steps: [
      { pt: 'Constructos reflexivos: cargas, confiabilidade, AVE e HTMT.', en: 'Reflective constructs: loadings, reliability, AVE and HTMT.' },
      { pt: 'Constructos formativos: VIF dos indicadores e significância dos pesos.', en: 'Formative constructs: indicator VIF and weight significance.' },
      { pt: 'Modelo estrutural: VIF interno, coeficientes com bootstrapping, R² e f².', en: 'Structural model: inner VIF, coefficients with bootstrapping, R² and f².' },
      { pt: 'Predição: rode o PLSpredict e compare o erro do PLS com o do modelo linear.', en: 'Prediction: run PLSpredict and compare the PLS error with the linear model.' },
      { pt: 'Exporte para Word ou Excel. Em Texto dos resultados há um rascunho pronto para a sua seção de resultados.', en: 'Export to Word or Excel. Results text holds a draft ready for your results section.' },
    ],
    tips: [
      { pt: 'Em Importância e desempenho, comece pelo canto destacado do mapa: o que mais influencia o resultado e ainda tem nota baixa.', en: 'Under Importance and performance, start with the highlighted corner of the map: what influences the outcome most and still scores low.' },
      { pt: 'Em Ajuste do modelo, a pergunta no fim da página abre um teste que diz se a diferença entre modelo e dados pode ser só acaso.', en: 'Under Model fit, the question at the end of the page opens a test that tells whether the difference between model and data could be just chance.' },
      { pt: 'Os sinais seguem o livro de Hair et al. (2021), com a página. Limites de outras fontes aparecem à parte, para comparar.', en: 'The marks follow the book by Hair et al. (2021), with the page. Cutoffs from other sources are shown separately, for comparison.' },
      { pt: 'Se você mudar o modelo depois do bootstrapping, o resultado antigo some e a ferramenta pede para recalcular.', en: 'If you change the model after bootstrapping, the old result disappears and the tool asks you to recalculate.' },
    ],
  },
  bootstrap: {
    title: { pt: 'Rodar o bootstrapping', en: 'Run bootstrapping' },
    intro: { pt: 'O bootstrapping sorteia milhares de subamostras dos seus dados e recalcula o modelo em cada uma. A variação entre elas dá o erro-padrão, o valor t e o intervalo de confiança.', en: 'Bootstrapping draws thousands of subsamples from your data and recalculates the model in each. The variation among them gives the standard error, t value and confidence interval.' },
    steps: [
      { pt: 'Abra Calcular, Bootstrapping.', en: 'Open Calculate, Bootstrapping.' },
      { pt: 'Use 1.000 subamostras para um teste e 10.000 para o resultado final.', en: 'Use 1,000 subsamples for a test and 10,000 for the final result.' },
      { pt: 'Veja o tempo estimado para o seu computador e clique em Iniciar.', en: 'See the estimated time for your computer and click Start.' },
      { pt: 'Leia valor t, valor-p e intervalo de confiança no relatório.', en: 'Read t value, p value and confidence interval in the report.' },
    ],
    tips: [{ pt: 'A conta usa o processador do seu computador. Em máquinas mais simples pode levar minutos.', en: 'The calculation uses your computer’s processor. On simpler machines it can take minutes.' }],
  },
  predict: {
    title: { pt: 'Avaliar a predição com PLSpredict', en: 'Assess prediction with PLSpredict' },
    intro: { pt: 'O PLSpredict estima o modelo com parte dos casos e prevê os que ficaram de fora.', en: 'PLSpredict estimates the model with part of the cases and predicts the ones left out.' },
    steps: [
      { pt: 'Abra Calcular, PLSpredict. Dez grupos e dez repetições são um bom começo.', en: 'Open Calculate, PLSpredict. Ten folds and ten repetitions are a good start.' },
      { pt: 'Confira se o Q²predict dos indicadores é positivo.', en: 'Check that the Q²predict of the indicators is positive.' },
      { pt: 'Compare o RMSE do PLS com o do modelo linear: quanto mais indicadores com erro menor no PLS, maior o poder preditivo.', en: 'Compare the PLS RMSE with the linear model: the more indicators with a lower PLS error, the higher the predictive power.' },
      { pt: 'A tabela “O modelo prevê melhor que alternativas simples?” dá a resposta com teste estatístico (CVPAT). Superar a média é o mínimo.', en: 'The table “Does the model predict better than simple alternatives?” gives the answer with a statistical test (CVPAT). Beating the mean is the minimum.' },
    ],
  },
  moderation: {
    title: { pt: 'Adicionar uma moderação', en: 'Add a moderation' },
    intro: { pt: 'Um moderador muda a força ou o sentido de um caminho.', en: 'A moderator changes the strength or direction of a path.' },
    steps: [
      { pt: 'Com a ferramenta Conectar, arraste do moderador até o meio da seta que ele afeta.', en: 'With the Connect tool, drag from the moderator to the middle of the arrow it affects.' },
      { pt: 'O efeito direto do moderador sobre o destino é criado junto, porque a análise precisa dele.', en: 'The direct effect of the moderator on the target is created along with it, because the analysis needs it.' },
      { pt: 'Rode o Bootstrapping para testar o termo de interação.', en: 'Run Bootstrapping to test the interaction term.' },
      { pt: 'Em Moderação, no relatório, veja o gráfico com o moderador em −1 DP, na média e em +1 DP.', en: 'Under Moderation, in the report, see the plot with the moderator at −1 SD, at the mean and at +1 SD.' },
      { pt: 'Ainda ali, veja em que faixa do moderador o efeito é significativo e se a mediação muda com ele.', en: 'There too, see in which range of the moderator the effect is significant and whether the mediation changes with it.' },
    ],
  },
  groups: {
    title: { pt: 'Comparar grupos', en: 'Compare groups' },
    intro: { pt: 'Descubra se os caminhos do modelo mudam entre dois grupos de casos, como homens e mulheres ou duas escolas.', en: 'Find out whether the paths of the model change between two groups of cases, such as men and women or two schools.' },
    steps: [
      { pt: 'Deixe nos dados uma coluna que diga a que grupo cada caso pertence.', en: 'Keep in the data a column that tells which group each case belongs to.' },
      { pt: 'Calcular, Mais análises, Comparar grupos. A janela já sugere uma coluna e os dois maiores grupos.', en: 'Calculate, More analyses, Compare groups. The window already suggests a column and the two largest groups.' },
      { pt: 'No relatório, leia primeiro a tabela 1: ela diz se a medida é a mesma nos dois grupos. Só então leia a tabela 2, com os caminhos.', en: 'In the report, read table 1 first: it tells whether the measure is the same in both groups. Only then read table 2, with the paths.' },
    ],
    tips: [
      { pt: 'Uma coluna com muitos valores, como idade, é dividida na mediana.', en: 'A column with many values, such as age, is split at the median.' },
      { pt: 'Com três grupos ou mais, compare dois de cada vez.', en: 'With three or more groups, compare two at a time.' },
    ],
  },
  curves: {
    title: { pt: 'Testar se há curva nos caminhos', en: 'Test whether the paths bend' },
    intro: { pt: 'Mais nem sempre é melhor na mesma medida. Um efeito pode perder força quando a origem já é alta.', en: 'More is not always better by the same amount. An effect may weaken when the source is already high.' },
    steps: [
      { pt: 'Calcular, Mais análises, “Os caminhos são mesmo em linha reta?”. Não é preciso mudar o desenho.', en: 'Calculate, More analyses, “Are the paths really straight lines?”. There is no need to change the drawing.' },
      { pt: 'A tabela diz, caminho por caminho, se a reta basta. O gráfico mostra a curva e a reta sobre os casos.', en: 'The table tells, path by path, whether the straight line is enough. The plot shows the curve and the line over the cases.' },
    ],
  },
  redundancy: {
    title: { pt: 'Validar um constructo formativo', en: 'Validate a formative construct' },
    intro: { pt: 'Num constructo formativo, os itens precisam cobrir o conceito inteiro. Uma pergunta geral serve de prova.', en: 'In a formative construct, the items must cover the whole concept. An overall question serves as proof.' },
    steps: [
      { pt: 'Ponha no questionário uma pergunta que resuma o conceito, como “No geral, a empresa age com responsabilidade?”, e deixe-a fora do modelo.', en: 'Add to the questionnaire a question that summarizes the concept, such as “Overall, does the company act responsibly?”, and keep it out of the model.' },
      { pt: 'Calcular, Mais análises, “Os itens formativos cobrem o conceito inteiro?”. Escolha o constructo e a coluna dessa pergunta.', en: 'Calculate, More analyses, “Do the formative items cover the whole concept?”. Choose the construct and the column of that question.' },
      { pt: 'O caminho deve ser de 0,70 ou mais.', en: 'The path should be 0.70 or more.' },
    ],
  },
  copula: {
    title: { pt: 'Procurar causas que ficaram de fora', en: 'Look for causes that were left out' },
    intro: { pt: 'Se algo que você não mediu influencia a origem e o destino, o caminho engana. Isso se chama endogeneidade.', en: 'If something you did not measure influences the source and the target, the path is misleading. This is called endogeneity.' },
    steps: [
      { pt: 'Calcular, Mais análises, “Algo que não medi pode estar distorcendo os efeitos?”.', en: 'Calculate, More analyses, “Could something I did not measure be distorting the effects?”.' },
      { pt: 'Leia primeiro a tabela 1: ela diz se o teste tem força com os seus dados. Só então leia a tabela 2.', en: 'Read table 1 first: it tells whether the test has strength with your data. Only then read table 2.' },
    ],
    tips: [
      { pt: 'O melhor remédio vem antes: medir e incluir no modelo as variáveis que a teoria aponta.', en: 'The best remedy comes before: measure and include in the model the variables theory points to.' },
    ],
  },
  fimix: {
    title: { pt: 'Descobrir grupos escondidos', en: 'Find hidden groups' },
    intro: { pt: 'Às vezes o modelo vale de um jeito para uns e de outro jeito para outros, e nenhuma coluna diz quem é quem.', en: 'Sometimes the model works one way for some people and another way for others, and no column tells who is who.' },
    steps: [
      { pt: 'Calcular, Mais análises, “Há grupos escondidos nos meus dados?”. Não é preciso escolher nada.', en: 'Calculate, More analyses, “Are there hidden groups in my data?”. There is nothing to choose.' },
      { pt: 'A primeira frase já diz quantos grupos aparecem. A tabela seguinte mostra o que muda entre eles.', en: 'The first sentence already tells how many groups appear. The next table shows what changes between them.' },
      { pt: 'Veja se alguma coluna dos dados se parece com os grupos: é ela que dá nome a eles.', en: 'See whether any column of the data resembles the groups: that is what gives them a name.' },
    ],
    tips: [
      { pt: 'O botão no fim da parte guarda o segmento de cada caso como uma coluna dos dados.', en: 'The button at the end of the part stores the segment of each case as a column of the data.' },
    ],
  },
  pos: {
    title: { pt: 'Formar segmentos que explicam mais', en: 'Form segments that explain more' },
    intro: { pt: 'Depois de achar sinais de grupos, esta análise monta a divisão em que o modelo mais explica.', en: 'After finding signs of groups, this analysis builds the split in which the model explains the most.' },
    steps: [
      { pt: 'No fim de Grupos escondidos, escolha Segmentos pela predição. O número de segmentos já vem preenchido.', en: 'At the end of Hidden groups, choose Prediction-oriented segments. The number of segments is already filled in.' },
      { pt: 'Compare os caminhos de cada segmento com os do modelo inteiro.', en: 'Compare the paths of each segment with those of the whole model.' },
    ],
    tips: [
      { pt: 'Dividir sempre aumenta o R². Só confie se os segmentos fizerem sentido na teoria.', en: 'Splitting always raises the R². Trust it only if the segments make sense in theory.' },
    ],
  },
  tree: {
    title: { pt: 'Que característica muda o modelo?', en: 'Which characteristic changes the model?' },
    intro: { pt: 'Você tem gênero, idade, curso e outras colunas, e não sabe por qual comparar. A árvore testa todas e mostra a que mais importa.', en: 'You have gender, age, course and other columns, and do not know which one to compare by. The tree tests them all and shows the one that matters most.' },
    steps: [
      { pt: 'Calcular, Mais análises, “Que característica das pessoas mais muda o modelo?”.', en: 'Calculate, More analyses, “Which characteristic of the people changes the model the most?”.' },
      { pt: 'Leia de cima para baixo: a primeira linha é a divisão mais forte; as seguintes dividem cada lado.', en: 'Read from top to bottom: the first row is the strongest split; the next ones split each side.' },
      { pt: 'Depois confirme com Comparar grupos, usando a coluna que apareceu.', en: 'Then confirm with Compare groups, using the column that appeared.' },
    ],
  },
  matrix: {
    title: { pt: 'Começar por uma matriz de correlação', en: 'Start from a correlation matrix' },
    intro: { pt: 'Para refazer o modelo de um artigo que publicou só a tabela de correlações.', en: 'To redo the model of an article that published only the correlation table.' },
    steps: [
      { pt: 'Copie a tabela para uma planilha: nomes das variáveis na primeira linha e na primeira coluna. Pode ser só um dos triângulos.', en: 'Copy the table to a spreadsheet: variable names in the first row and in the first column. One of the triangles is enough.' },
      { pt: 'Se o artigo trouxer, acrescente embaixo uma linha “Média”, uma “DP” e uma “N”.', en: 'If the article has them, add below a “Mean” row, an “SD” row and an “N” row.' },
      { pt: 'Importe o arquivo como qualquer outro. A janela reconhece a matriz e pergunta quantos casos tinha o estudo.', en: 'Import the file like any other. The window recognizes the matrix and asks how many cases the study had.' },
      { pt: 'Desenhe e calcule. Caminhos, confiabilidade, R² e ajuste saem iguais aos dos dados originais. Moderação, curvas, grupos e o que depende de cada pessoa não valem, porque os casos são fictícios.', en: 'Draw and calculate. Paths, reliability, R² and fit are the same as with the original data. Moderation, curves, groups and what depends on each person are not valid, because the cases are fictitious.' },
    ],
  },
  modelText: {
    title: { pt: 'Escrever o modelo em texto', en: 'Write the model as text' },
    intro: { pt: 'Para quem vem do lavaan ou quer mudar muita coisa de uma vez.', en: 'For those who come from lavaan or want to change many things at once.' },
    steps: [
      { pt: 'Abra Editar, Modelo em texto. O desenho atual já aparece escrito.', en: 'Open Edit, Model as text. The current drawing already appears in writing.' },
      { pt: 'Use =~ para um constructo reflexivo, <~ para um formativo, ~ para os caminhos e A:B para a moderação.', en: 'Use =~ for a reflective construct, <~ for a formative one, ~ for the paths and A:B for moderation.' },
      { pt: 'O aviso embaixo aponta a linha com problema. Sem avisos, clique em Atualizar o desenho.', en: 'The notice below points to the line with a problem. With no notices, click Update the drawing.' },
    ],
  },
  publish: {
    title: { pt: 'Preparar a entrega do trabalho', en: 'Prepare the submission' },
    intro: { pt: 'Figura, conferência e arquivos para o revisor repetir a análise.', en: 'Figure, check and files for the reviewer to repeat the analysis.' },
    steps: [
      { pt: 'No Relatório, leia a Lista para revisores: ela mostra o que falta.', en: 'In the Report, read the Checklist for reviewers: it shows what is missing.' },
      { pt: 'Em Exportar, Figura para revista, escolha o tamanho e a resolução que a revista pede.', en: 'In Export, Figure for a journal, choose the size and resolution that the journal asks for.' },
      { pt: 'Em Exportar, Pacote de replicação, baixe os dados, o código R e o relatório juntos. Confira se os dados podem ser publicados.', en: 'In Export, Replication package, download the data, the R code and the report together. Check whether the data may be published.' },
    ],
  },
  versions: {
    title: { pt: 'Comparar versões do modelo', en: 'Compare versions of the model' },
    intro: { pt: 'Cada cálculo que você vê no relatório fica guardado no projeto.', en: 'Each calculation you see in the report is kept in the project.' },
    steps: [
      { pt: 'Abra Editar, Comparar versões, ou o botão no fim da lista do Relatório.', en: 'Open Edit, Compare versions, or the button at the end of the Report list.' },
      { pt: 'Escolha as duas versões. A janela mostra o que mudou no desenho e nos números.', en: 'Choose the two versions. The window shows what changed in the drawing and in the numbers.' },
      { pt: 'Quer voltar atrás? Clique em Abrir esta versão: ela vira um novo modelo, e o atual fica na lista.', en: 'Want to go back? Click Open this version: it becomes a new model, and the current one stays in the list.' },
    ],
  },
  prepare: {
    title: { pt: 'Preparar os dados', en: 'Prepare the data' },
    intro: { pt: 'Ajustes comuns antes de calcular, sem voltar à planilha.', en: 'Common adjustments before calculating, without going back to the spreadsheet.' },
    steps: [
      { pt: 'Em Dados, clique em Preparar os dados e escolha a pergunta que descreve o seu caso.', en: 'In Data, click Prepare the data and choose the question that describes your case.' },
      { pt: 'Uma pergunta escrita ao contrário vira uma coluna nova, terminada em _inv. No modelo, use essa no lugar da original.', en: 'A question worded in reverse becomes a new column, ending in _inv. In the model, use it instead of the original.' },
      { pt: 'Os casos deixados de fora não são apagados: o aviso em Dados tem o botão Trazer de volta.', en: 'The cases left out are not deleted: the notice in Data has the Bring back button.' },
      { pt: 'Abra “Preparo feito” para ver o que mudou. O documento dos passos conta cada item.', en: 'Open “Preparation done” to see what changed. The steps document tells each item.' },
    ],
  },
  inspect: {
    title: { pt: 'Examinar os dados', en: 'Check the data for problems' },
    intro: { pt: 'Um exame rápido antes de calcular evita surpresas depois.', en: 'A quick check before calculating avoids surprises later.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “Há algo estranho nos meus dados?”. As perguntas do seu modelo já vêm marcadas.', en: 'In Data, click Other analyses and choose “Is there anything odd in my data?”. The questions of your model are already checked.' },
      { pt: 'Leia O que fazer: ele resume as respostas em branco, quem marcou tudo igual e os casos distantes dos outros.', en: 'Read What to do: it sums up the blank answers, who gave the same answer to everything and the cases far from the others.' },
      { pt: 'Abra a aba Casos e confira as linhas apontadas. Só exclua um caso com motivo, e conte isso no trabalho.', en: 'Open the Cases tab and check the rows pointed out. Exclude a case only for a reason, and tell it in the paper.' },
    ],
  },
  reliability: {
    title: { pt: 'Posso somar estas perguntas?', en: 'Can I add these questions together?' },
    intro: { pt: 'Antes de juntar várias perguntas em um número só, veja se elas medem a mesma coisa.', en: 'Before gathering several questions into a single number, see whether they measure the same thing.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “Posso somar estas perguntas?”.', en: 'In Data, click Other analyses and choose “Can I add these questions together?”.' },
      { pt: 'Marque só as perguntas de um conceito. Para cada escala, faça uma análise.', en: 'Check only the questions of one concept. For each scale, run one analysis.' },
      { pt: 'Leia o ômega: de 0,70 a 0,95 está bom. Se uma pergunta for no sentido contrário, inverta a escala em Preparar os dados.', en: 'Read omega: from 0.70 to 0.95 is good. If a question goes in the opposite direction, reverse the scale in Prepare the data.' },
    ],
  },
  factor: {
    title: { pt: 'Descobrir quais perguntas andam juntas', en: 'Find out which questions go together' },
    intro: { pt: 'A análise fatorial agrupa as perguntas pelas respostas, sem você dizer antes os grupos.', en: 'Factor analysis groups the questions by the answers, without you giving the groups beforehand.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “Quais perguntas medem a mesma coisa?”.', en: 'In Data, click Other analyses and choose “Which questions measure the same thing?”.' },
      { pt: 'Marque as perguntas de escala e clique em Iniciar. O número de fatores sai dos próprios dados.', en: 'Check the scale questions and click Start. The number of factors comes from the data themselves.' },
      { pt: 'Na primeira tabela, leia os números em negrito: eles mostram a que fator cada pergunta pertence.', en: 'In the first table, read the numbers in bold: they show which factor each question belongs to.' },
      { pt: 'Dê um nome a cada fator. Depois, desenhe o modelo com esses grupos e confirme em outra amostra.', en: 'Name each factor. Then draw the model with these groups and confirm in another sample.' },
    ],
  },
  compare: {
    title: { pt: 'Comparar a média de grupos', en: 'Compare the mean of groups' },
    intro: { pt: 'Teste t, ANOVA, ANCOVA e os testes por ordem em um lugar só: a ferramenta escolhe pelo número de grupos.', en: 'T-test, ANOVA, ANCOVA and the tests by order in one place: the tool chooses by the number of groups.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “Os grupos são diferentes?”.', en: 'In Data, click Other analyses and choose “Are the groups different?”.' },
      { pt: 'Marque o que comparar e escolha a coluna dos grupos. A janela diz qual teste será usado.', en: 'Check what to compare and choose the column of the groups. The window tells which test will be used.' },
      { pt: 'Leia o tamanho do efeito junto com o valor-p: uma diferença pode ser certa e pequena.', en: 'Read the effect size together with the p-value: a difference may be certain and small.' },
      { pt: 'Para comparar os caminhos do modelo entre grupos, use Comparar grupos, no menu Calcular.', en: 'To compare the paths of the model between groups, use Compare groups, in the Calculate menu.' },
    ],
  },
  repeated: {
    title: { pt: 'Comparar antes e depois', en: 'Compare before and after' },
    intro: { pt: 'Para saber se as mesmas pessoas mudaram, e se um grupo mudou mais que o outro.', en: 'To find out whether the same people changed, and whether one group changed more than the other.' },
    steps: [
      { pt: 'Deixe cada momento em uma coluna, com uma pessoa por linha.', en: 'Keep each moment in a column, with one person per row.' },
      { pt: 'Em Dados, clique em Outras análises e escolha “As mesmas pessoas mudaram?”. Marque as colunas na ordem do tempo.', en: 'In Data, click Other analyses and choose “Did the same people change?”. Check the columns in time order.' },
      { pt: 'Se há um grupo de comparação, escolha-o. A linha “Um grupo mudou mais que o outro?” é a que responde se algo funcionou.', en: 'If there is a comparison group, choose it. The row “Did one group change more than the other?” is the one that answers whether something worked.' },
    ],
  },
  crosstab: {
    title: { pt: 'Cruzar duas colunas de categorias', en: 'Cross two columns of categories' },
    intro: { pt: 'Para saber se as respostas de uma pergunta mudam conforme o grupo.', en: 'To find out whether the answers to a question change with the group.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “As respostas mudam conforme o grupo?”.', en: 'In Data, click Other analyses and choose “Do the answers change with the group?”.' },
      { pt: 'Ponha os grupos nas linhas e as respostas nas colunas.', en: 'Put the groups in the rows and the answers in the columns.' },
      { pt: 'Leia as porcentagens de cada linha. O negrito mostra o que aparece mais do que o acaso faria.', en: 'Read the percentages of each row. Bold shows what appears more than chance would make it.' },
    ],
  },
  discriminant: {
    title: { pt: 'Descobrir o que separa os grupos', en: 'Find out what separates the groups' },
    intro: { pt: 'A análise discriminante mostra quais variáveis distinguem os grupos e quanto elas acertam.', en: 'Discriminant analysis shows which variables distinguish the groups and how often they are right.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “O que separa os grupos?”.', en: 'In Data, click Other analyses and choose “What separates the groups?”.' },
      { pt: 'Escolha a coluna dos grupos e marque os números que podem separá-los.', en: 'Choose the column of the groups and check the numbers that may separate them.' },
      { pt: 'Compare o acerto com o de quem apostasse sempre no maior grupo: só vale se passar dele.', en: 'Compare the hit rate with that of always betting on the largest group: it is only worth it if it is above that.' },
    ],
  },
  relate: {
    title: { pt: 'Ver quais colunas andam juntas', en: 'See which columns move together' },
    intro: { pt: 'A correlação mede a relação entre cada par de colunas.', en: 'Correlation measures the relationship between each pair of columns.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “Quais colunas andam juntas?”.', en: 'In Data, click Other analyses and choose “Which columns move together?”.' },
      { pt: 'Marque as colunas. Em Mais opções, dá para trocar para Spearman ou descontar outras variáveis.', en: 'Check the columns. In More options, you can change to Spearman or discount other variables.' },
      { pt: 'Na matriz, o negrito marca as relações que dificilmente são acaso.', en: 'In the matrix, bold marks the relationships that are hardly chance.' },
    ],
  },
  canonical: {
    title: { pt: 'Ligar dois conjuntos de variáveis', en: 'Link two sets of variables' },
    intro: { pt: 'A correlação canônica resume cada conjunto e mede quanto os resumos andam juntos.', en: 'Canonical correlation sums up each set and measures how much the summaries move together.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “Dois conjuntos de variáveis estão ligados?”.', en: 'In Data, click Other analyses and choose “Are two sets of variables linked?”.' },
      { pt: 'Marque ao menos duas colunas em cada conjunto.', en: 'Check at least two columns in each set.' },
      { pt: 'Leia só os pares que importam e, neles, as variáveis em negrito.', en: 'Read only the pairs that matter and, in them, the variables in bold.' },
    ],
  },
  agreement: {
    title: { pt: 'Ver se os avaliadores concordam', en: 'See whether the raters agree' },
    intro: { pt: 'Para notas ou medidas, o ICC; para categorias, o kappa. A janela diz qual será usado.', en: 'For scores or measures, the ICC; for categories, kappa. The window tells which will be used.' },
    steps: [
      { pt: 'Deixe um avaliador por coluna e um caso por linha.', en: 'Keep one rater per column and one case per row.' },
      { pt: 'Em Dados, clique em Outras análises e escolha “Os avaliadores concordam?”. Diga se anotaram notas ou categorias.', en: 'In Data, click Other analyses and choose “Do the raters agree?”. Say whether they wrote down scores or categories.' },
      { pt: 'Com dois avaliadores e notas, o gráfico de Bland-Altman mostra o tamanho das diferenças, caso a caso.', en: 'With two raters and scores, the Bland-Altman plot shows the size of the differences, case by case.' },
    ],
  },
  roc: {
    title: { pt: 'Escolher um corte com a curva ROC', en: 'Choose a cut-off with the ROC curve' },
    intro: { pt: 'Para saber se um número separa dois grupos e a partir de que valor decidir.', en: 'To find out whether a number separates two groups and from which value to decide.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “A partir de que valor devo decidir?”.', en: 'In Data, click Other analyses and choose “From which value should I decide?”.' },
      { pt: 'Escolha a coluna com duas respostas e marque os números a testar. A janela diz qual resposta será procurada.', en: 'Choose the column with two answers and check the numbers to test. The window tells which answer will be looked for.' },
      { pt: 'Leia a área: a partir de 0,70, o número serve. Depois veja o corte e o que ele acerta e erra.', en: 'Read the area: from 0.70, the number is useful. Then see the cut-off and what it gets right and wrong.' },
    ],
  },
  survival: {
    title: { pt: 'Medir quanto tempo leva até acontecer', en: 'Measure how long it takes to happen' },
    intro: { pt: 'A análise de sobrevivência aproveita também quem ainda não passou pelo acontecimento.', en: 'Survival analysis also uses those who have not yet gone through the event.' },
    steps: [
      { pt: 'Tenha uma coluna com o tempo e outra que diga se aconteceu.', en: 'Have one column with the time and another that says whether it happened.' },
      { pt: 'Em Dados, clique em Outras análises e escolha “Quanto tempo leva até acontecer?”.', en: 'In Data, click Other analyses and choose “How long does it take to happen?”.' },
      { pt: 'Compare as curvas dos grupos. Na razão de risco, acima de 1 quer dizer que acontece mais cedo.', en: 'Compare the curves of the groups. In the hazard ratio, above 1 means that it happens sooner.' },
    ],
  },
  series: {
    title: { pt: 'Ler uma série no tempo', en: 'Read a time series' },
    intro: { pt: 'Para ver a tendência de uma coluna em ordem de tempo e prever os próximos momentos.', en: 'To see the trend of a column in time order and forecast the next moments.' },
    steps: [
      { pt: 'Deixe uma linha por momento, da mais antiga à mais nova, sem falhas no meio.', en: 'Keep one row per moment, from oldest to newest, without gaps in the middle.' },
      { pt: 'Em Dados, clique em Outras análises e escolha “O que esperar dos próximos meses?”.', en: 'In Data, click Other analyses and choose “What to expect in the coming months?”.' },
      { pt: 'Se há estações, abra Mais opções e informe o ciclo: 12 para meses, 4 para trimestres.', en: 'If there are seasons, open More options and give the cycle: 12 for months, 4 for quarters.' },
      { pt: 'Confie na previsão só se ela errar menos do que repetir o valor anterior.', en: 'Trust the forecast only if it errs less than repeating the previous value.' },
    ],
  },
  meta: {
    title: { pt: 'Juntar os resultados de vários estudos', en: 'Combine the results of several studies' },
    intro: { pt: 'A meta-análise dá mais peso aos estudos mais precisos e mostra se eles combinam.', en: 'Meta-analysis gives more weight to the more precise studies and shows whether they agree.' },
    steps: [
      { pt: 'Monte uma planilha com um estudo por linha: o resultado e o erro-padrão, ou a correlação e o número de pessoas.', en: 'Build a spreadsheet with one study per row: the result and the standard error, or the correlation and the number of people.' },
      { pt: 'Em Dados, clique em Outras análises e escolha “O que dizem vários estudos juntos?”.', en: 'In Data, click Other analyses and choose “What do several studies say together?”.' },
      { pt: 'Leia o efeito do conjunto e o I². Com I² alto, procure o que torna os estudos diferentes.', en: 'Read the effect of the whole and the I². With a high I², look for what makes the studies different.' },
    ],
  },
  network: {
    title: { pt: 'Descobrir quais perguntas puxam as outras', en: 'Find out which questions pull the others' },
    intro: { pt: 'A rede psicológica mostra as ligações diretas entre as perguntas, sem supor um conceito por trás delas.', en: 'The psychological network shows the direct links between the questions, without assuming a concept behind them.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “Quais perguntas puxam as outras?”.', en: 'In Data, click Other analyses and choose “Which questions pull the others?”.' },
      { pt: 'Marque de 5 a 30 perguntas e clique em Iniciar. Se há um modelo desenhado, as perguntas dele já vêm marcadas.', en: 'Check from 5 to 30 questions and click Start. If there is a drawn model, its questions come already checked.' },
      { pt: 'No desenho, a linha grossa é uma ligação forte. A cor do círculo mostra a comunidade.', en: 'In the drawing, a thick line is a strong link. The colour of the circle shows the community.' },
      { pt: 'Antes de dizer qual pergunta é a mais central, veja “Dá para confiar nessa ordem?”: a estabilidade precisa passar de 25%.', en: 'Before saying which question is the most central, see “Can this order be trusted?”: stability must be above 25%.' },
    ],
  },
  networks: {
    title: { pt: 'Comparar a rede de dois grupos', en: 'Compare the network of two groups' },
    intro: { pt: 'Para saber se as perguntas se ligam de outro jeito em cada grupo.', en: 'To find out whether the questions are linked in another way in each group.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “A rede é diferente entre dois grupos?”.', en: 'In Data, click Other analyses and choose “Is the network different between two groups?”.' },
      { pt: 'Marque as perguntas e escolha uma coluna com dois grupos.', en: 'Check the questions and choose a column with two groups.' },
      { pt: 'Leia primeiro a tabela “As redes são diferentes?”. Só olhe ligação por ligação se a estrutura for diferente.', en: 'Read the table “Are the networks different?” first. Only look link by link if the structure is different.' },
    ],
  },
  simulation: {
    title: { pt: 'Planejar a amostra pelo seu modelo', en: 'Plan the sample from your model' },
    intro: { pt: 'A regra da raiz quadrada olha um caminho só. A simulação usa o seu modelo inteiro.', en: 'The square root rule looks at a single path. The simulation uses your whole model.' },
    steps: [
      { pt: 'Com o modelo pronto, vá a Calcular, Mais análises, “Com quantas pessoas cada caminho do meu modelo aparece?”.', en: 'With the model ready, go to Calculate, More analyses, “With how many people does each path of my model show up?”.' },
      { pt: 'Se os dados são de um pré-teste, baixe a “Força dos caminhos” para 75%.', en: 'If the data come from a pilot, lower the “Strength of the paths” to 75%.' },
      { pt: 'Na tabela, procure a primeira coluna em que o caminho chega a 80%: é o tamanho a planejar.', en: 'In the table, look for the first column in which the path reaches 80%: that is the size to plan for.' },
    ],
  },
  multilevel: {
    title: { pt: 'Pessoas dentro de turmas, equipes ou lojas', en: 'People within classes, teams or stores' },
    intro: { pt: 'Colegas do mesmo grupo se parecem. Ignorar isso faz efeitos do acaso parecerem significativos.', en: 'People in the same group are alike. Ignoring that makes chance effects look significant.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “A turma, a equipe ou a loja pesa no resultado?”.', en: 'In Data, click Other analyses and choose “Does the class, team or store weigh on the outcome?”.' },
      { pt: 'Escolha o resultado, a coluna do grupo e o que pode explicar.', en: 'Choose the outcome, the group column and what may explain it.' },
      { pt: 'Leia primeiro a variação entre os grupos (ICC). Depois, o efeito de cada variável.', en: 'Read the variation between the groups (ICC) first. Then, the effect of each variable.' },
    ],
  },
  nested: {
    title: { pt: 'Modelo PLS com pessoas dentro de grupos', en: 'PLS model with people within groups' },
    intro: { pt: 'Serve quando a coleta foi feita por turmas, equipes, lojas ou cidades.', en: 'Use it when data were collected by classes, teams, stores or cities.' },
    steps: [
      { pt: 'Em Calcular, Mais análises, escolha “As pessoas vêm de turmas, equipes ou lojas. Isso muda os caminhos?”.', en: 'In Calculate, More analyses, choose “People come from classes, teams or stores. Does that change the paths?”.' },
      { pt: 'Escolha a coluna que diz o grupo de cada pessoa. Ela precisa ter 5 grupos ou mais.', en: 'Choose the column that tells the group of each person. It needs 5 groups or more.' },
      { pt: 'Compare as duas primeiras colunas de caminhos e veja se alguma conclusão muda.', en: 'Compare the first two columns of paths and see whether any conclusion changes.' },
    ],
  },
  growth: {
    title: { pt: 'Como cada pessoa muda com o tempo', en: 'How each person changes over time' },
    intro: { pt: 'Serve para três medidas ou mais das mesmas pessoas, uma coluna por momento.', en: 'Use it for three or more measures of the same people, one column per moment.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “Como cada pessoa muda, e por quê?”.', en: 'In Data, click Other analyses and choose “How does each person change, and why?”.' },
      { pt: 'Marque as colunas na ordem do tempo. Se quiser, marque características que possam explicar a mudança.', en: 'Check the columns in time order. If you want, check characteristics that may explain the change.' },
      { pt: 'Leia a mudança por unidade de tempo e, depois, se as pessoas diferem entre si.', en: 'Read the change per unit of time and then whether people differ from each other.' },
    ],
  },
  panel: {
    title: { pt: 'O que vem antes no tempo', en: 'What comes first in time' },
    intro: { pt: 'Serve para duas medidas repetidas das mesmas pessoas. Três momentos ou mais dão um resultado bem mais seguro.', en: 'Use it for two repeated measures of the same people. Three moments or more give a much safer result.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “O que vem antes: um leva ao outro ou o contrário?”.', en: 'In Data, click Other analyses and choose “What comes first: does one lead to the other or the reverse?”.' },
      { pt: 'Marque a primeira medida em cada momento e, depois, a segunda, na mesma ordem.', en: 'Check the first measure at each moment and then the second, in the same order.' },
      { pt: 'Compare os dois efeitos cruzados: o que passa no valor-p indica o que vem antes.', en: 'Compare the two crossed effects: the one that passes the p-value indicates what comes first.' },
    ],
  },
  stability: {
    title: { pt: 'A mesma medida em momentos diferentes', en: 'The same measure at different moments' },
    intro: { pt: 'Faça antes de comparar um conceito entre momentos, como antes e depois de um curso.', en: 'Do it before comparing a concept between moments, such as before and after a course.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “As perguntas querem dizer o mesmo em todos os momentos?”.', en: 'In Data, click Other analyses and choose “Do the questions mean the same at all moments?”.' },
      { pt: 'Marque as perguntas do primeiro momento e as mesmas do segundo, na mesma ordem.', en: 'Check the questions of the first moment and the same ones of the second, in the same order.' },
      { pt: 'Veja até que passo a medida se sustenta. Com o passo 3, a tabela mostra se a média do conceito mudou.', en: 'See up to which step the measure holds. With step 3, the table shows whether the mean of the concept changed.' },
    ],
  },
  causal: {
    title: { pt: 'Comparar pessoas parecidas', en: 'Comparing similar people' },
    intro: { pt: 'Serve quando as pessoas não foram sorteadas para participar, e quem participou já era diferente.', en: 'Use it when people were not randomly assigned to participate, and those who participated were already different.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “Participar fez diferença, comparando pessoas parecidas?”.', en: 'In Data, click Other analyses and choose “Did participating make a difference, comparing similar people?”.' },
      { pt: 'Escolha o resultado, a coluna de quem participou e as características medidas antes.', en: 'Choose the outcome, the column of who participated and the characteristics measured before.' },
      { pt: 'Veja primeiro se os dois lados ficaram parecidos. Só depois leia a diferença entre os pares.', en: 'First see whether the two sides became alike. Only then read the difference between the pairs.' },
    ],
  },
  did: {
    title: { pt: 'Quem participou mudou mais?', en: 'Did those who participated change more?' },
    intro: { pt: 'Serve quando há a mesma medida antes e depois, para quem participou e para quem não participou.', en: 'Use it when there is the same measure before and after, for those who participated and those who did not.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “Quem participou mudou mais que os outros?”.', en: 'In Data, click Other analyses and choose “Did those who participated change more than the others?”.' },
      { pt: 'Escolha quem participou e marque as colunas de antes e as de depois.', en: 'Choose who participated and check the columns before and after.' },
      { pt: 'Leia a diferença entre as mudanças. No gráfico, a terceira linha mostra o esperado sem a participação.', en: 'Read the difference between the changes. In the chart, the third line shows what would be expected without the participation.' },
    ],
  },
  types: {
    title: { pt: 'Descobrir tipos de pessoas', en: 'Finding types of people' },
    intro: { pt: 'Serve quando você desconfia que há grupos diferentes de pessoas, mas nenhuma pergunta diz quem é de qual.', en: 'Use it when you suspect there are different groups of people, but no question says who belongs to which.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “Existem tipos diferentes de pessoas?”.', en: 'In Data, click Other analyses and choose “Are there different types of people?”.' },
      { pt: 'Escolha as perguntas que podem separar os tipos: todas em números ou todas em categorias.', en: 'Choose the questions that may separate the types: all in numbers or all in categories.' },
      { pt: 'Leia o que marca cada tipo e dê um nome a ele.', en: 'Read what marks each type and give it a name.' },
      { pt: 'O botão no fim guarda o tipo de cada pessoa como uma coluna, que serve em Comparar grupos.', en: 'The button at the end stores the type of each person as a column, which can be used in Compare groups.' },
    ],
  },
  items: {
    title: { pt: 'Ver se cada pergunta separa as pessoas', en: 'Seeing whether each question separates people' },
    intro: { pt: 'Serve para revisar um questionário ou uma prova, pergunta por pergunta.', en: 'Use it to review a questionnaire or a test, question by question.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “Cada pergunta separa bem as pessoas?”.', en: 'In Data, click Other analyses and choose “Does each question separate people well?”.' },
      { pt: 'Escolha só perguntas do mesmo assunto.', en: 'Choose only questions on the same subject.' },
      { pt: 'Veja a discriminação: quanto maior, mais a pergunta distingue as pessoas.', en: 'Look at the discrimination: the larger it is, the more the question tells people apart.' },
      { pt: 'No gráfico, veja para quem o conjunto mede melhor.', en: 'In the chart, see for whom the set measures best.' },
    ],
  },
  dif: {
    title: { pt: 'Ver se as perguntas servem para todos os grupos', en: 'Seeing whether the questions work for all groups' },
    intro: { pt: 'Serve antes de comparar homens e mulheres, países ou turmas: uma pergunta pode favorecer um lado sem ninguém perceber.', en: 'Use it before comparing men and women, countries or classes: a question may favour one side without anyone noticing.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “As perguntas funcionam igual em todos os grupos?”.', en: 'In Data, click Other analyses and choose “Do the questions work the same in all groups?”.' },
      { pt: 'Marque as perguntas do mesmo assunto e a coluna dos grupos.', en: 'Check the questions on the same subject and the column of the groups.' },
      { pt: 'Veja as perguntas com aviso e releia o texto delas.', en: 'See the questions with a warning and reread their wording.' },
    ],
  },
  surface: {
    title: { pt: 'Ver se duas medidas combinam', en: 'Seeing whether two measures match' },
    intro: { pt: 'Serve quando a teoria diz que o importante é o acordo, como esperar e receber o mesmo.', en: 'Use it when the theory says that agreement is what matters, such as expecting and receiving the same.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “Importa se duas medidas combinam?”.', en: 'In Data, click Other analyses and choose “Does it matter whether two measures match?”.' },
      { pt: 'Escolha o resultado e as duas medidas, que precisam usar a mesma escala.', en: 'Choose the outcome and the two measures, which must use the same scale.' },
      { pt: 'No gráfico, compare a linha das duas iguais com a das duas afastadas.', en: 'In the chart, compare the line of both equal with that of both apart.' },
    ],
  },
  dyads: {
    title: { pt: 'Analisar duplas de pessoas', en: 'Analysing pairs of people' },
    intro: { pt: 'Serve quando cada linha tem respostas de duas pessoas ligadas, como um casal.', en: 'Use it when each row has answers from two linked people, such as a couple.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “Em uma dupla, uma pessoa influencia a outra?”.', en: 'In Data, click Other analyses and choose “In a pair, does one person influence the other?”.' },
      { pt: 'Escolha o resultado e a característica de cada pessoa.', en: 'Choose the outcome and the characteristic of each person.' },
      { pt: 'Diga se as duas têm papéis diferentes ou são trocáveis.', en: 'Say whether the two have different roles or are interchangeable.' },
      { pt: 'Leia primeiro o efeito do parceiro: ele mostra se uma pessoa pesa na outra.', en: 'Read the partner effect first: it shows whether one person weighs on the other.' },
    ],
  },
  regression: {
    title: { pt: 'Fazer uma regressão, sem modelo', en: 'Run a regression, without a model' },
    intro: { pt: 'Para saber o que explica um resultado usando só as colunas dos dados.', en: 'To find out what explains an outcome using only the columns of the data.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “O que explica este resultado?”.', en: 'In Data, click Other analyses and choose “What explains this outcome?”.' },
      { pt: 'Escolha o resultado e marque o que pode explicá-lo. A janela diz qual regressão será usada, e por quê.', en: 'Choose the outcome and check what may explain it. The window tells which regression will be used, and why.' },
      { pt: 'No relatório, leia primeiro O que fazer. Você pode fazer várias regressões; cada uma fica guardada no projeto.', en: 'In the report, read What to do first. You can run several regressions; each one is kept in the project.' },
      { pt: 'Se corrigir os dados, a regressão pede para recalcular. Mudar o desenho do modelo não a afeta.', en: 'If you correct the data, the regression asks to be recalculated. Changing the model drawing does not affect it.' },
    ],
  },
  process: {
    title: { pt: 'Mediação e moderação, sem modelo', en: 'Mediation and moderation, without a model' },
    intro: { pt: 'Para saber por que caminho, ou para quem, uma variável afeta outra, usando só as colunas dos dados. É o que o PROCESS faz no SPSS.', en: 'To find out through which path, or for whom, one variable affects another, using only the columns of the data. It is what PROCESS does in SPSS.' },
    steps: [
      { pt: 'Em Dados, clique em Outras análises e escolha “Por que caminho, ou para quem, X afeta Y?”.', en: 'In Data, click Other analyses and choose “Through which path, or for whom, does X affect Y?”.' },
      { pt: 'Escolha a causa e o resultado. Depois marque os mediadores, o moderador ou os dois. A janela escreve o caminho que será calculado.', en: 'Choose the cause and the outcome. Then check the mediators, the moderator or both. The window writes the path that will be calculated.' },
      { pt: 'No efeito indireto, veja se a faixa de 95% deixa o zero de fora. Na moderação, leia o efeito em cada nível e o gráfico.', en: 'In the indirect effect, see whether the 95% range leaves zero out. In moderation, read the effect at each level and the chart.' },
      { pt: 'Se o conceito tem vários itens, prefira desenhar o modelo: ele desconta o erro de medida.', en: 'If the concept has several items, prefer drawing the model: it discounts measurement error.' },
    ],
  },
  cbsem: {
    title: { pt: 'Calcular também pelo CB-SEM', en: 'Also calculate with CB-SEM' },
    intro: { pt: 'O CB-SEM é o método do AMOS, do LISREL e do lavaan. A ferramenta usa o desenho que você já fez.', en: 'CB-SEM is the method of AMOS, LISREL and lavaan. The tool uses the drawing you already made.' },
    steps: [
      { pt: 'Calcular, Mais análises, “E pelo CB-SEM, o método do AMOS?”. A pergunta só aparece quando todos os constructos são reflexivos.', en: 'Calculate, More analyses, “What about CB-SEM, the AMOS method?”. The question only appears when all constructs are reflective.' },
      { pt: 'Leia primeiro CFI, TLI, RMSEA e SRMR: eles dizem se o modelo reproduz os dados.', en: 'Read CFI, TLI, RMSEA and SRMR first: they tell whether the model reproduces the data.' },
      { pt: 'Depois compare os caminhos nos dois métodos. O mesmo sinal e a mesma conclusão dão mais segurança.', en: 'Then compare the paths in both methods. The same sign and the same conclusion give more confidence.' },
    ],
  },
  invariance: {
    title: { pt: 'Testar a invariância', en: 'Test invariance' },
    intro: { pt: 'Antes de dizer que um grupo tem média maior que outro, é preciso saber se as perguntas querem dizer o mesmo para os dois.', en: 'Before saying that one group has a higher mean than another, you need to know whether the questions mean the same for both.' },
    steps: [
      { pt: 'Calcular, Mais análises, “As perguntas querem dizer o mesmo nos dois grupos?”. Escolha a coluna e inicie.', en: 'Calculate, More analyses, “Do the questions mean the same in both groups?”. Choose the column and start.' },
      { pt: 'Leia de cima para baixo e pare no primeiro passo que não se sustenta.', en: 'Read from top to bottom and stop at the first step that does not hold.' },
      { pt: 'Até o passo 2, compare caminhos. Até o passo 3, compare também médias.', en: 'Up to step 2, compare paths. Up to step 3, also compare means.' },
    ],
  },
  qca: {
    title: { pt: 'Encontrar combinações que bastam', en: 'Find combinations that are enough' },
    intro: { pt: 'Um coeficiente mede o efeito de um constructo sozinho. O fsQCA procura receitas: conjuntos de condições que, juntas, levam ao resultado.', en: 'A coefficient measures the effect of a construct on its own. fsQCA looks for recipes: sets of conditions that, together, lead to the outcome.' },
    steps: [
      { pt: 'Calcular, Mais análises, “Que combinações levam ao resultado?”. Escolha o resultado e inicie.', en: 'Calculate, More analyses, “Which combinations lead to the outcome?”. Choose the outcome and start.' },
      { pt: 'Leia uma linha por vez: “alto” e “baixo” são o que a receita pede; travessão quer dizer tanto faz.', en: 'Read one row at a time: “high” and “low” are what the recipe asks for; a dash means it does not matter.' },
      { pt: 'Dê mais peso às condições com ●, que são as centrais. Veja também se alguma condição é indispensável.', en: 'Give more weight to the conditions with ●, which are the core ones. Also see whether any condition is indispensable.' },
    ],
  },
  pcm: {
    title: { pt: 'O mediador ajuda a prever?', en: 'Does the mediator help predict?' },
    intro: { pt: 'A mediação pode existir na sua amostra e mesmo assim não ajudar a prever pessoas novas. Esta análise mostra a diferença.', en: 'The mediation may exist in your sample and still not help predict new people. This analysis shows the difference.' },
    steps: [
      { pt: 'Calcular, Mais análises, “O mediador ajuda mesmo a prever?”. Também há um botão no fim da parte Mediação.', en: 'Calculate, More analyses, “Does the mediator really help predict?”. There is also a button at the end of the Mediation part.' },
      { pt: 'Leia o PCM: é a parte do erro que o mediador elimina. Acima de 10%, a contribuição é forte.', en: 'Read the PCM: it is the share of the error that the mediator removes. Above 10%, the contribution is strong.' },
    ],
  },
  estimation: {
    title: { pt: 'Escolher o tipo de estimação', en: 'Choose the estimation type' },
    intro: { pt: 'Na dúvida, fique com o PLS-SEM padrão. Os outros tipos atendem a casos especiais e servem para conferir se o resultado se mantém.', en: 'When in doubt, keep standard PLS-SEM. The other types serve special cases and help check whether the result holds.' },
    steps: [
      { pt: 'Calcular, Opções do algoritmo, “Tipo de estimação”. A linha abaixo da lista diz quando usar cada um.', en: 'Calculate, Algorithm options, “Estimation type”. The line below the list tells when to use each one.' },
      { pt: 'PLSc: a teoria trata os constructos como fatores comuns. Ordinal: escalas de 2 a 5 pontos com respostas concentradas. Robusto: há respostas muito fora do comum.', en: 'PLSc: theory treats the constructs as common factors. Ordinal: 2 to 5 point scales with concentrated answers. Robust: there are very unusual answers.' },
      { pt: 'Pesos amostrais: escolha a coluna só se a sua pesquisa trouxe esses pesos prontos.', en: 'Sampling weights: choose the column only if your survey came with these weights.' },
      { pt: 'Decida pelo motivo teórico, não pelo resultado mais bonito, e diga no trabalho qual usou.', en: 'Decide by the theoretical reason, not by the nicest result, and say in the paper which one you used.' },
    ],
  },
  cta: {
    title: { pt: 'Conferir se um constructo é reflexivo', en: 'Check whether a construct is reflective' },
    intro: { pt: 'Reflexivo: os itens são sintomas da mesma causa. Formativo: cada item é uma peça do conceito.', en: 'Reflective: the items are symptoms of the same cause. Formative: each item is a piece of the concept.' },
    steps: [
      { pt: 'Calcular, Mais análises, “Meus constructos são mesmo reflexivos?”. A pergunta também aparece no fim de Confiabilidade, no relatório.', en: 'Calculate, More analyses, “Are my constructs really reflective?”. The question also appears at the end of Reliability, in the report.' },
      { pt: 'Leia a última coluna. Se os dados contrariam o reflexivo, volte aos itens e à teoria antes de mudar o modelo.', en: 'Read the last column. If the data contradict reflective, go back to the items and to theory before changing the model.' },
    ],
    tips: [
      { pt: 'Com menos de quatro itens, o teste pega itens emprestados de um constructo vizinho, e a rejeição pode vir deles.', en: 'With fewer than four items, the test borrows items from a neighboring construct, and the rejection may come from them.' },
    ],
  },
  sample: {
    title: { pt: 'Saber quantos respondentes são necessários', en: 'Find out how many respondents are needed' },
    intro: { pt: 'Faça esta conta antes de coletar os dados. Depois, o relatório mostra o que a sua amostra consegue perceber.', en: 'Do this before collecting the data. Afterwards, the report shows what your sample can detect.' },
    steps: [
      { pt: 'Menu Calcular, Tamanho da amostra.', en: 'Calculate menu, Sample size.' },
      { pt: 'Diga o que vai testar: os caminhos de um modelo, a diferença entre grupos, antes e depois, uma correlação ou uma regressão.', en: 'Say what you are going to test: the paths of a model, the difference between groups, before and after, a correlation or a regression.' },
      { pt: 'Digite o menor caminho que importa para você. O número de respondentes aparece na hora.', en: 'Enter the smallest path that matters to you. The number of respondents appears at once.' },
      { pt: 'No relatório, veja a parte Tamanho da amostra.', en: 'In the report, see the Sample size part.' },
    ],
  },
  models: {
    title: { pt: 'Escolher entre dois modelos', en: 'Choose between two models' },
    intro: { pt: 'Quando a teoria admite mais de um desenho, compare-os. O R² sozinho engana: ele sobe só por haver mais setas.', en: 'When theory admits more than one drawing, compare them. The R² alone is misleading: it rises just because there are more arrows.' },
    steps: [
      { pt: 'No painel da esquerda, duplique o modelo e mude os caminhos na cópia.', en: 'In the left panel, duplicate the model and change the paths in the copy.' },
      { pt: 'Calcular, Mais análises, “Qual dos meus modelos é o melhor?”. A ferramenta acha sozinha os modelos comparáveis.', en: 'Calculate, More analyses, “Which of my models is the best?”. The tool finds the comparable models by itself.' },
      { pt: 'Prefira o menor BIC e veja, ao lado, a chance de ele ser mesmo o melhor.', en: 'Prefer the lowest BIC and see, beside it, the chance that it is really the best.' },
      { pt: 'Veja também que seta a mais ou a menos melhoraria o modelo. Só adote o que a teoria apoia.', en: 'See also which arrow, added or removed, would improve the model. Only adopt what theory supports.' },
    ],
    tips: [
      { pt: 'Só se comparam modelos que explicam o mesmo constructo, medido pelos mesmos indicadores.', en: 'Only models that explain the same construct, measured by the same indicators, can be compared.' },
    ],
  },
  nca: {
    title: { pt: 'Descobrir o que não pode faltar (NCA)', en: 'Find out what cannot be missing (NCA)' },
    intro: { pt: 'O PLS-SEM mostra o que ajuda o resultado. A NCA mostra o que é indispensável: sem um mínimo daquilo, o resultado não acontece.', en: 'PLS-SEM shows what helps the outcome. NCA shows what is indispensable: without a minimum of it, the outcome does not happen.' },
    steps: [
      { pt: 'Calcular, Mais análises, “O que não pode faltar para o resultado acontecer?”. A janela já vem pronta: basta Iniciar.', en: 'Calculate, More analyses, “What cannot be missing for the outcome to happen?”. The window is ready: just Start.' },
      { pt: 'No relatório, a primeira tabela diz quais condições são necessárias.', en: 'In the report, the first table tells which conditions are necessary.' },
      { pt: 'Na tabela dos mínimos, escolha a linha do nível que você quer alcançar e leia quanto cada condição precisa ter.', en: 'In the table of minimums, choose the row of the level you want to reach and read how much each condition must have.' },
      { pt: 'Em Importância e desempenho, uma coluna nova mostra quais constructos não podem faltar.', en: 'In Importance and performance, a new column shows which constructs cannot be missing.' },
    ],
    tips: [
      { pt: 'No gráfico, procure o canto vazio no alto, à esquerda: resultado alto com pouca condição, que ninguém conseguiu.', en: 'In the plot, look for the empty corner at the top left: high outcome with little condition, which nobody achieved.' },
      { pt: 'Poucos casos definem o teto. Confira se eles não têm erro de digitação.', en: 'A few cases define the ceiling. Check that they have no typing errors.' },
    ],
  },
  steps: {
    title: { pt: 'Guardar, levar e relatar o que você fez', en: 'Keep, take along and report what you did' },
    intro: { pt: 'Tudo fica salvo neste navegador e registrado, passo a passo. Recarregar a página continua de onde parou.', en: 'Everything is saved in this browser and recorded, step by step. Reloading the page continues where you left off.' },
    steps: [
      { pt: 'Exportar, Projeto completo: um arquivo .plsweb com dados, desenho, resultados, código R e passos.', en: 'Export, Whole project: one .plsweb file with data, drawing, results, R code and steps.' },
      { pt: 'Em outro computador, Importar, Projeto completo: a tela volta igual.', en: 'On another computer, Import, Whole project: the screen comes back the same.' },
      { pt: 'Exportar, Passos da execução: um documento em PDF ou ODT, no formato ABNT, com o que cada passo resolve, por que se executa e o que você fez.', en: 'Export, Execution steps: a PDF or ODT document, in the Brazilian ABNT format, with what each step solves, why it is done and what you did.' },
      { pt: 'Preencha a capa e baixe. O ODT é editável no LibreOffice e em outros editores que leem o formato.', en: 'Fill in the cover and download. The ODT can be edited in LibreOffice and other editors that read the format.' },
    ],
    tips: [
      { pt: 'O documento segue a ordem em que você trabalhou e mostra os números de cada momento, mesmo que o modelo tenha mudado depois.', en: 'The document follows the order in which you worked and shows the numbers of each moment, even if the model changed later.' },
      { pt: 'Ao citar a ferramenta, use a página “Como citar esta ferramenta”, antes das referências.', en: 'To cite the tool, use the page “How to cite this tool”, before the references.' },
    ],
  },
  r: {
    title: { pt: 'Usar o R junto com a ferramenta', en: 'Use R together with the tool' },
    intro: { pt: 'O R é opcional. Tudo funciona sem ele.', en: 'R is optional. Everything works without it.' },
    steps: [
      { pt: 'Menu R, Ver código R: gera o script do pacote seminr equivalente ao desenho.', en: 'R menu, View R code: generates the seminr script equivalent to the drawing.' },
      { pt: 'Console R: executa o seu código no navegador e traz para a tela um modelo criado nele.', en: 'R console: runs your code in the browser and brings a model created there to the canvas.' },
      { pt: 'Conferir com o seminr: recalcula em R e compara cada número.', en: 'Check against seminr: recalculates in R and compares each number.' },
      { pt: 'R local: usa o R instalado no seu computador. No Windows, abre com dois cliques em um arquivo; nos outros, com uma linha colada no R.', en: 'Local R: uses the R installed on your computer. On Windows it opens with a double click on a file; elsewhere, with one line pasted in R.' },
    ],
  },
}

export const smartpls: { from: Text; here: Text }[] = [
  { from: { pt: 'New project e Import data file', en: 'New project and Import data file' }, here: { pt: 'Início, Usar meus dados', en: 'Home, Use my data' } },
  { from: { pt: 'Arrastar indicadores para a tela', en: 'Drag indicators to the canvas' }, here: { pt: 'Igual, com nome sugerido pelo prefixo', en: 'Same, with a name suggested from the prefix' } },
  { from: { pt: 'Connect', en: 'Connect' }, here: { pt: 'Conectar (tecla C) ou arrastar dos pontos na borda da elipse', en: 'Connect (key C) or drag from the dots on the ellipse border' } },
  { from: { pt: 'Invert measurement model', en: 'Invert measurement model' }, here: { pt: 'Botão direito, Tornar formativo; ou o painel Propriedades', en: 'Right-click, Make formative; or the Properties panel' } },
  { from: { pt: 'Align', en: 'Align' }, here: { pt: 'Menu Alinhar, ou Organizar para o desenho inteiro', en: 'Align menu, or Arrange for the whole drawing' } },
  { from: { pt: 'Moderating effect', en: 'Moderating effect' }, here: { pt: 'Conectar do moderador até a seta', en: 'Connect from the moderator to the arrow' } },
  { from: { pt: 'Higher-order construct', en: 'Higher-order construct' }, here: { pt: 'Propriedades, Mais opções, Medido por outros constructos', en: 'Properties, More options, Measured by other constructs' } },
  { from: { pt: 'Consistent PLS', en: 'Consistent PLS' }, here: { pt: 'Calcular, Opções do algoritmo, Tipo de estimação', en: 'Calculate, Algorithm options, Estimation type' } },
  { from: { pt: 'Calculate, PLS-SEM algorithm', en: 'Calculate, PLS-SEM algorithm' }, here: { pt: 'Calcular. Os coeficientes também aparecem sozinhos no desenho', en: 'Calculate. Coefficients also appear by themselves on the drawing' } },
  { from: { pt: 'Calculate, Bootstrapping', en: 'Calculate, Bootstrapping' }, here: { pt: 'Calcular, Bootstrapping', en: 'Calculate, Bootstrapping' } },
  { from: { pt: 'Calculate, PLSpredict', en: 'Calculate, PLSpredict' }, here: { pt: 'Calcular, PLSpredict', en: 'Calculate, PLSpredict' } },
  { from: { pt: 'Report', en: 'Report' }, here: { pt: 'Aba Relatório, com critério e recomendação em cada tabela', en: 'Report tab, with criterion and recommendation in each table' } },
  { from: { pt: 'Construct reliability and validity', en: 'Construct reliability and validity' }, here: { pt: 'Relatório, Confiabilidade e validade convergente', en: 'Report, Reliability and convergent validity' } },
  { from: { pt: 'Model fit', en: 'Model fit' }, here: { pt: 'Relatório, Ajuste do modelo', en: 'Report, Model fit' } },
  { from: { pt: 'Export to Excel, HTML, R', en: 'Export to Excel, HTML, R' }, here: { pt: 'Botão Exportar, no alto da tela', en: 'Export button, at the top of the screen' } },
]

export const shortcuts: { keys: string; what: Text }[] = [
  { keys: 'V', what: { pt: 'Selecionar', en: 'Select' } },
  { keys: 'N', what: { pt: 'Novo constructo no ponto clicado', en: 'New construct where you click' } },
  { keys: 'C', what: { pt: 'Conectar', en: 'Connect' } },
  { keys: 'T', what: { pt: 'Nota de texto', en: 'Text note' } },
  { keys: 'F2', what: { pt: 'Renomear o constructo selecionado', en: 'Rename the selected construct' } },
  { keys: 'Del', what: { pt: 'Excluir a seleção', en: 'Delete the selection' } },
  { keys: 'Esc', what: { pt: 'Voltar para Selecionar e limpar a seleção', en: 'Back to Select and clear the selection' } },
  { keys: 'Ctrl Z / Ctrl Y', what: { pt: 'Desfazer e refazer', en: 'Undo and redo' } },
  { keys: 'Ctrl C / Ctrl V', what: { pt: 'Copiar e colar constructos', en: 'Copy and paste constructs' } },
  { keys: 'Ctrl A', what: { pt: 'Selecionar todos os constructos', en: 'Select all constructs' } },
  { keys: 'Ctrl S', what: { pt: 'Salvar o arquivo .plsweb', en: 'Save the .plsweb file' } },
  { keys: 'Ctrl Enter', what: { pt: 'Calcular', en: 'Calculate' } },
  { keys: 'F1', what: { pt: 'Ajuda desta tela', en: 'Help for this screen' } },
]
