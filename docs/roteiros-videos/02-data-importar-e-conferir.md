# Vídeo 2. Importar e conferir os dados

| Campo | Valor |
|---|---|
| Chave em `videos.json` | `data` |
| Tela onde aparece | Aba **Dados** |
| Duração estimada | cerca de 8 minutos |
| Exemplo usado | Reputação corporativa (arquivo `material/reputacao-corporativa.csv`) |
| Pré-requisito | Vídeo 1 |
| Autor | Marllus Lustosa |

## Objetivo

Importar uma planilha, saber se ela foi lida corretamente e encontrar os dois erros que mais estragam uma análise: o código de ausente não declarado e o valor digitado errado. O vídeo mostra o estrago de cada um em números.

## Preparação da gravação

1. Deixar `reputacao-corporativa.csv` na área de trabalho. O arquivo está em `docs/roteiros-videos/material/`. Tem 344 casos e 41 colunas, separados por ponto e vírgula, com 11 respostas ausentes marcadas como -99.
2. Janela anônima, tela inicial.
3. A partir da cena 5 usa-se o exemplo pronto, porque ele já tem o modelo desenhado e mostra o efeito na hora.

## Cenas

### Cena 1. Por que conferir antes de calcular · 0:00

**Tela:** tela inicial.

**Fala:**
> O cálculo nunca vai reclamar de um dado errado. Se você entregar um número absurdo, ele devolve um resultado com três casas decimais e cara de certo. Quem precisa desconfiar é você.
>
> Hoje eu vou mostrar como importar a sua planilha e, depois, vou estragar os dados de propósito duas vezes, para você ver o tamanho do prejuízo.

### Cena 2. Como a planilha deve estar · 0:32

**Tela:** abrir o CSV em um editor de planilhas. Mostrar a primeira linha e algumas linhas de dados. Voltar ao navegador.

**Fala:**
> A regra é simples: uma linha por pessoa, uma coluna por pergunta, e o nome da pergunta na primeira linha.
>
> Vale usar nomes curtos e com o mesmo começo. Aqui, comp_1, comp_2 e comp_3 medem a mesma ideia. A ferramenta usa esse começo para montar os constructos sozinha.
>
> Deixe uma coluna para cada pergunta, sem colunas de médias misturadas e sem linhas de total no final. São aceitos arquivos CSV, TXT, TSV e XLSX. Se o seu estiver em XLS antigo ou no formato do SPSS, salve antes como CSV ou XLSX.

### Cena 3. Importar · 1:20

**Tela:** clicar em **Usar meus dados**. Escolher o arquivo. Na janela **Importar dados**, apontar para "344 casos, 41 colunas (41 numéricas). Separador: ponto e vírgula. Codificação: UTF-8." e para a prévia.

**Fala:**
> Clico em Usar meus dados e escolho o arquivo. Antes de importar, a ferramenta mostra o que entendeu: 344 casos, 41 colunas, todas numéricas, separadas por ponto e vírgula.
>
> Confira essa linha com calma. Se você entrevistou 344 pessoas e aparecem 345 casos, há uma linha a mais. Se uma pergunta de nota aparece como texto, alguém escreveu uma palavra no lugar do número.

### Cena 4. O código de ausente · 1:55

**Tela:** apontar para o campo **Códigos de valor ausente**, já preenchido com -99. Clicar em **Importar**. Na tela **Dados**, apontar para "11 células ausentes (0,1%)".

**Fala:**
> Agora, este campo. Muita gente deixa pergunta em branco. Alguns programas de questionário marcam o branco com um número impossível, como menos 99. É um combinado: menos 99 quer dizer "não respondeu".
>
> A ferramenta reconheceu o menos 99 e sugeriu tratá-lo como ausente. Eu confirmo e importo. São 11 respostas ausentes, 0,1% do total. É muito pouco.
>
> E o que acontece com elas? Por padrão, a ferramenta troca cada ausente pela média daquela pergunta. O livro de Hair e colaboradores aceita essa saída quando faltam menos de 5% das respostas de uma pergunta. Acima disso, a coluna aparece destacada aqui.

**Destacar:** 11 células, 0,1%. Fonte na tela: Hair et al. (2021, p. 18).

### Cena 5. Primeiro estrago: esquecer de declarar o -99 · 2:46

**Tela:** **Arquivo**, **Início**; em "Exemplos da literatura", abrir **Reputação corporativa: modelo simples**. Mostrar R² 0,295 e 0,562. Clicar em **Dados**. Apagar o conteúdo de **Códigos de ausente** e teclar Enter: aparece "0 células ausentes (0,0%)". Voltar ao **Modelo**.

**Fala:**
> Vou abrir o exemplo que já tem o modelo desenhado. Guarde estes números: o R² da satisfação é 0,295 e o da lealdade, 0,562.
>
> Agora vou apagar o código menos 99, como se eu tivesse esquecido dele. A ferramenta passa a acreditar que 11 respostas valem mesmo menos 99, em uma escala que vai de 1 a 7.
>
> Olhe o modelo. O R² da satisfação caiu de 0,295 para 0,015. O caminho de LIKE para satisfação, que era 0,424, virou menos 0,047: mudou até de sinal. E a carga de cusl_1, que mede se essa pergunta anda junto com a lealdade, foi de 0,833 para menos 0,002.
>
> São 11 células em mais de 14 mil. Elas destruíram a conclusão da pesquisa, e nenhuma mensagem de erro apareceu.

**Destacar:** antes e depois, lado a lado: R² CUSA 0,295 × 0,015; LIKE → CUSA 0,424 × −0,047; carga de cusl_1 0,833 × −0,002.

### Cena 6. Como a estatística denuncia o problema · 3:49

**Tela:** voltar a **Dados**, aba **Estatísticas**. Na linha cusl_1, apontar para Mínimo (−99), Média (4,221) e Desvio-padrão (9,812). Redigitar `-99` em **Códigos de ausente**, Enter. Mostrar a média 5,129 e o desvio-padrão 1,515.

**Fala:**
> Como você perceberia isso sozinho? Pela tabela de estatísticas. Comece sempre por duas colunas: mínimo e máximo. Se a escala vai de 1 a 7, nada pode ser menor que 1 nem maior que 7. Aqui o mínimo é menos 99. Pronto, achamos.
>
> O desvio-padrão também grita: 9,812 em uma escala de 1 a 7 é impossível. Ele mede o quanto as respostas costumam se afastar da média.
>
> Devolvo o menos 99 ao campo, e tudo volta: média de 5,129, desvio-padrão de 1,515.

### Cena 7. As outras colunas da tabela · 4:32

**Tela:** percorrer com o mouse: **Válidos**, **Ausentes**, **Média**, **Mediana**, **Curtose em excesso**, **Assimetria**.

**Fala:**
> Rapidamente, o resto da tabela. Válidos é quantas pessoas responderam. A média você conhece. A mediana é a resposta de quem está bem no meio da fila, quando ordenamos todos do menor para o maior.
>
> Assimetria mostra se as respostas se amontoam em um dos lados. Por exemplo, quando quase todo mundo marca 6 ou 7. Curtose em excesso mostra se há respostas muito extremas ou muito concentradas. Valores além de mais 2 ou menos 2 ficam destacados.
>
> O PLS-SEM não exige que os dados sigam a curva normal, então um destaque aqui não impede a análise. Ele pede que você olhe a coluna e relate.

### Cena 8. Segundo estrago: um erro de digitação · 5:26

**Tela:** aba **Casos**. Na linha do caso 1, coluna comp_1, clicar no valor 4, digitar `55`, Enter e, em seguida, Esc para fechar a célula seguinte. Mostrar a barra laranja. Ir ao **Modelo**.

**Fala:**
> Segundo teste. Na aba Casos eu vejo a planilha inteira e posso corrigir valores. Vou fazer o contrário: o primeiro cliente respondeu 4 em comp_1, e eu vou digitar 55, como quem esbarrou no teclado.
>
> A barrinha laranja marca que esse valor foi alterado. Se eu passar o mouse, ela mostra o valor importado.
>
> No modelo, um único número errado, de uma única pessoa, fez a carga de comp_1 cair de 0,858 para 0,511, e o efeito da competência sobre a satisfação cair de 0,162 para 0,073: menos da metade.

**Destacar:** 0,858 × 0,511; 0,162 × 0,073.

### Cena 9. Desfazer e corrigir de verdade · 6:12

**Tela:** Ctrl+Z. Mostrar R² 0,295 de volta. Voltar a **Dados**, **Casos**.

**Fala:**
> Control Z, e tudo volta ao normal. O arquivo original no seu computador não é alterado em nenhum momento.
>
> Um cuidado de método: só corrija quando você tem como saber o valor certo, por exemplo, olhando o questionário em papel. Se não tem, apague a célula. Vazio conta como ausente. Trocar um valor porque ele "atrapalha o resultado" não é correção, é manipulação.

### Cena 10. Média ou excluir a pessoa? · 6:47

**Tela:** menu **Calcular**, **Opções do algoritmo…**. Em **Valores ausentes**, escolher excluir o caso inteiro. **Concluir**. No Modelo, mostrar R² 0,296 e 0,562. Voltar à opção de substituir pela média.

**Fala:**
> E se eu não quiser trocar o ausente pela média? A alternativa é excluir a pessoa inteira. Em Opções do algoritmo eu mudo isso.
>
> Neste modelo, sobram 336 dos 344 clientes, e o R² da satisfação vai de 0,295 para 0,296. Praticamente nada mudou, porque faltavam pouquíssimas respostas.
>
> Quando a escolha não muda a conclusão, ótimo, diga isso no texto. Quando muda, o problema não é a opção: são ausentes demais. Vou deixar no padrão.

### Cena 11. Trocar o arquivo sem perder o desenho · 7:27

**Tela:** em **Dados**, apontar para **Substituir dados**, sem clicar.

**Fala:**
> Chegaram mais questionários? Use Substituir dados. O desenho fica, e a ferramenta recalcula com o arquivo novo. As colunas precisam ter os mesmos nomes. Se faltar alguma que o modelo usa, você é avisado.

### Cena 12. Lista de conferência · 7:50

**Tela:** cartão com cinco itens numerados.

**Fala:**
> Antes de sair desta tela, cinco perguntas. Um: o número de casos é o que eu esperava? Dois: as colunas são numéricas? Três: os códigos de ausente foram declarados? Quatro: mínimo e máximo respeitam a escala? Cinco: alguma coluna tem mais de 5% de ausentes?
>
> Cinco respostas boas, e você pode desenhar o modelo. É o próximo vídeo.

## Como escrever no artigo

> A base tem 344 casos. Havia 11 respostas ausentes (0,1% das células), substituídas pela média do indicador, procedimento aceito quando há menos de 5% de ausentes por indicador (Hair et al., 2021, p. 18).

## Erros comuns

- Declarar como ausente um código que também é resposta válida. Se 9 é "não sei" em uma pergunta e nota em outra, separe antes de importar.
- Calcular a média do constructo na planilha e importar só ela. O PLS-SEM precisa das perguntas separadas.
- Substituir por zero. Zero é um valor; vazio é ausência.

## Exercício para a descrição do vídeo

Importe o arquivo de exemplo, apague o código -99 e descubra quais colunas passam a ter mínimo -99. *(Resposta: cusa, cusl_1, cusl_2 e cusl_3.)*

## Números para conferir na gravação

| Situação | R² CUSA | R² CUSL | LIKE → CUSA |
|---|---|---|---|
| Correta | 0,295 | 0,562 | 0,424 |
| Sem declarar -99 | 0,015 | 0,380 | −0,047 |
| comp_1 do caso 1 igual a 55 | 0,283 | 0,562 | 0,490 |
| Excluindo o caso inteiro | 0,296 | 0,562 | 0,433 |
