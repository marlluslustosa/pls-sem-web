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
      { pt: 'Para a sua pesquisa, importe o seu arquivo CSV ou XLSX.', en: 'For your research, import your CSV or XLSX file.' },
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
      { pt: 'Exporte para Excel ou HTML, ou copie uma tabela direto para o Word.', en: 'Export to Excel or HTML, or copy a table straight into Word.' },
    ],
    tips: [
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
  { from: { pt: 'New project e Import data file', en: 'New project and Import data file' }, here: { pt: 'Início, Importar meus dados', en: 'Home, Import my data' } },
  { from: { pt: 'Arrastar indicadores para a tela', en: 'Drag indicators to the canvas' }, here: { pt: 'Igual, com nome sugerido pelo prefixo', en: 'Same, with a name suggested from the prefix' } },
  { from: { pt: 'Connect', en: 'Connect' }, here: { pt: 'Conectar (tecla C) ou arrastar dos pontos na borda da elipse', en: 'Connect (key C) or drag from the dots on the ellipse border' } },
  { from: { pt: 'Invert measurement model', en: 'Invert measurement model' }, here: { pt: 'Botão direito, Tornar formativo; ou o painel Propriedades', en: 'Right-click, Make formative; or the Properties panel' } },
  { from: { pt: 'Align', en: 'Align' }, here: { pt: 'Menu Alinhar, ou Organizar para o desenho inteiro', en: 'Align menu, or Arrange for the whole drawing' } },
  { from: { pt: 'Moderating effect', en: 'Moderating effect' }, here: { pt: 'Conectar do moderador até a seta', en: 'Connect from the moderator to the arrow' } },
  { from: { pt: 'Calculate, PLS-SEM algorithm', en: 'Calculate, PLS-SEM algorithm' }, here: { pt: 'Calcular. Os coeficientes também aparecem sozinhos no desenho', en: 'Calculate. Coefficients also appear by themselves on the drawing' } },
  { from: { pt: 'Calculate, Bootstrapping', en: 'Calculate, Bootstrapping' }, here: { pt: 'Calcular, Bootstrapping', en: 'Calculate, Bootstrapping' } },
  { from: { pt: 'Calculate, PLSpredict', en: 'Calculate, PLSpredict' }, here: { pt: 'Calcular, PLSpredict', en: 'Calculate, PLSpredict' } },
  { from: { pt: 'Report', en: 'Report' }, here: { pt: 'Aba Relatório, com critério e recomendação em cada tabela', en: 'Report tab, with criterion and recommendation in each table' } },
  { from: { pt: 'Construct reliability and validity', en: 'Construct reliability and validity' }, here: { pt: 'Relatório, Confiabilidade e validade convergente', en: 'Report, Reliability and convergent validity' } },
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
