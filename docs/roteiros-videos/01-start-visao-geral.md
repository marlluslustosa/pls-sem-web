# Vídeo 1. Visão geral da ferramenta

| Campo | Valor |
|---|---|
| Chave em `videos.json` | `start` |
| Tela onde aparece | Tela inicial e janela **Vídeos** ("Por onde começar") |
| Duração estimada | cerca de 8 minutos |
| Exemplo usado | Reputação corporativa, modelo simples |
| Pré-requisito | Nenhum |
| Autor | Marllus Lustosa |

## Objetivo

Ao final, quem nunca viu PLS-SEM consegue dizer o que é um constructo, o que é um indicador e o que significa um número em cima de uma seta. Também sabe percorrer os quatro passos da ferramenta: Dados, Modelo, Calcular e Interpretar.

## Preparação da gravação

1. Navegador em janela anônima, zoom de 125%, idioma em português (o botão no alto à direita deve mostrar **EN**).
2. Tela inicial aberta, sem projeto anterior na coluna "Continuar um projeto".
3. Nada para baixar: o exemplo já vem na ferramenta.

## Cenas

### Cena 1. A pergunta que o método responde · 0:00

**Tela:** tela inicial parada, com o modelo do livro em movimento. Não clicar.

**Fala:**
> Por que um cliente continua fiel a uma empresa? Porque ele acha a empresa competente? Porque gosta dela? Ou porque está satisfeito? E se for um pouco de cada coisa, quanto pesa cada uma?
>
> Repare que nenhuma dessas ideias se mede com uma régua. Não existe um aparelho que mostre "simpatia igual a sete". O que dá para fazer é perguntar. E é aí que entra a modelagem de equações estruturais por mínimos quadrados parciais, o PLS-SEM.
>
> Neste vídeo você vai conhecer a ferramenta de ponta a ponta com um exemplo pronto. Você não precisa saber estatística, e não precisa instalar nada.

### Cena 2. Constructo e indicador · 0:51

**Tela:** clicar em **Abrir o exemplo do livro**. Esperar o desenho aparecer com os números. Passar o mouse sobre a elipse LIKE e, em seguida, sobre like_1, like_2 e like_3.

**Fala:**
> Este é o exemplo mais conhecido da área. São 344 clientes de telefonia móvel respondendo sobre a sua operadora.
>
> Cada elipse é um constructo: uma ideia que não dá para medir diretamente. LIKE é o quanto a pessoa gosta da empresa. COMP é o quanto ela acha a empresa competente. CUSA é a satisfação, e CUSL é a lealdade.
>
> Cada retângulo é um indicador: uma pergunta do questionário. Para medir se a pessoa gosta da empresa, o pesquisador perguntou três coisas: se ela se identifica mais com essa empresa do que com outras, se lamentaria caso a empresa deixasse de existir, e se a considera simpática.
>
> Pense em febre. Você não enxerga a infecção, mas enxerga a temperatura, a dor no corpo e o cansaço. A infecção é o constructo. Os sintomas são os indicadores.

**Destacar:** a palavra "constructo" sobre a elipse e "indicador" sobre os retângulos.

**Nota:** as frases dos indicadores são tradução livre do questionário original em inglês.

### Cena 3. A seta é uma hipótese · 1:57

**Tela:** passar o mouse da elipse LIKE até a CUSA, seguindo a seta. Parar no número 0,424. Depois, parar em 0,162.

**Fala:**
> Cada seta é uma hipótese do pesquisador. Esta aqui diz: quanto mais o cliente gosta da empresa, mais satisfeito ele fica.
>
> O número em cima da seta é o coeficiente de caminho. Ele costuma ficar entre menos 1 e mais 1. Perto de zero, quase não há efeito. Quanto mais longe de zero, mais forte.
>
> De LIKE para CUSA o coeficiente é 0,424. De COMP para CUSA é 0,162. Então, para a satisfação, gostar da empresa pesa mais do que achá-la competente.
>
> Mais precisamente: quando LIKE sobe um desvio-padrão, a satisfação tende a subir 0,424 desvio-padrão, mantendo COMP igual. Desvio-padrão é o tamanho típico da diferença entre uma pessoa e a média. Usar essa unidade permite comparar perguntas feitas em escalas diferentes.

**Destacar:** 0,424 e 0,162.

### Cena 4. O R², quanto o modelo explica · 2:57

**Tela:** apontar para "R² 0,295" dentro de CUSA e "R² 0,562" dentro de CUSL.

**Fala:**
> Dentro das elipses que recebem setas aparece o R². Ele diz que parte das diferenças entre as pessoas o modelo consegue explicar.
>
> Alguns clientes são muito leais, outros são pouco. O R² da lealdade é 0,562. Quer dizer que 56,2% dessas diferenças acompanham o que o modelo mede: competência, simpatia e satisfação. O restante vem de coisas que não estão aqui, como preço, sinal ou hábito.
>
> Na satisfação, o R² é 0,295, ou 29,5%. Não é um defeito da pesquisa. É um aviso de que há mais coisas por trás da satisfação do que essas duas.

**Destacar:** 0,562 e 0,295.

### Cena 5. Os quatro passos no rodapé · 3:47

**Tela:** apontar para o rodapé: **Dados**, **Modelo**, **Calcular**, **Interpretar**. Mostrar a frase "Passo 2 de 4". Clicar em **Dados** no rodapé.

**Fala:**
> A ferramenta segue sempre quatro passos, e o rodapé mostra em qual deles você está e o que falta fazer.
>
> Passo 1, Dados. É a sua planilha. Cada linha é uma pessoa e cada coluna é uma pergunta. Aqui temos 344 linhas e 41 colunas. É nesta tela que você descobre se alguém digitou 55 onde deveria ser 5.

### Cena 6. Modelo e Calcular · 4:20

**Tela:** clicar em **Modelo** no rodapé. Mostrar a barra (Selecionar, Constructo, Conectar, Nota). Clicar no botão **Calcular**, no alto à direita.

**Fala:**
> Passo 2, Modelo. É onde você desenha a sua teoria. Os números do desenho se atualizam sozinhos a cada mudança.
>
> Passo 3, Calcular. O que o programa faz nessa hora? Ele junta as perguntas de cada constructo em uma nota só para cada pessoa. É uma média em que algumas perguntas pesam mais do que outras. Depois ele ajusta esses pesos, várias vezes, até eles pararem de mudar. Neste exemplo bastaram 4 rodadas. Essas rodadas se chamam iterações, e quando os pesos param de mudar dizemos que o algoritmo convergiu.
>
> Com as notas prontas, ele calcula cada seta. É esse o coração do método.

### Cena 7. Interpretar · 5:12

**Tela:** a aba **Relatório** abre no **Resumo**. Apontar para "Variância explicada" e depois para "Verificação dos critérios", com as linhas "todos atendidos". Clicar em **Confiabilidade e validade convergente** e apontar para o quadro **Critério**.

**Fala:**
> Passo 4, Interpretar. O relatório começa pelo resumo, com o que o modelo explica e com uma lista de verificações. Aqui, todos os critérios foram atendidos.
>
> Cada tabela diz se o número atende, se pede atenção ou se não atende. E embaixo está o critério usado, com o livro e a página, para você citar no seu trabalho. Quando há algo a fazer, aparece também um quadro dizendo o quê.

### Cena 8. O que falta: isso é acaso? · 5:50

**Tela:** apontar para o grupo **Bootstrapping** na lista à esquerda, com a palavra "rodar" ao lado de cada item. Não clicar.

**Fala:**
> Falta uma pergunta importante. Esses números vieram destes 344 clientes. Se eu entrevistasse outros 344, encontraria algo parecido, ou foi sorte?
>
> Quem responde é o bootstrapping, que tem um vídeo só para ele. E há também o PLSpredict, que testa se o modelo consegue prever pessoas que ele nunca viu. Os dois ficam no menu Calcular.

### Cena 9. Seus dados ficam com você · 6:22

**Tela:** menu **Arquivo**, **Início**. Mostrar os botões **Usar meus dados** e **Tutorial** e as colunas "Continuar um projeto" e "Exemplos da literatura".

**Fala:**
> Um ponto importante para quem trabalha com pesquisa: os dados ficam no seu navegador. O cálculo acontece no seu computador, e a planilha não é enviada para lugar nenhum.
>
> Por isso mesmo, para levar o trabalho a outro computador, você precisa exportar o projeto. Há um vídeo sobre isso.
>
> E agora, por onde começar? Se quiser aprender desenhando, clique em Tutorial: ele acompanha cada clique. Se já tem a sua planilha, clique em Usar meus dados. E se você vem do SmartPLS, o menu Ajuda mostra onde fica cada comando.

### Cena 10. Resumo · 7:09

**Tela:** cartão final com quatro linhas: elipse = constructo; retângulo = indicador; seta = hipótese; R² = quanto o modelo explica.

**Fala:**
> Para guardar: elipse é uma ideia, retângulo é uma pergunta, seta é uma hipótese, e o R² diz quanto o modelo explica. Dados, modelo, calcular, interpretar. No próximo vídeo, vamos ao primeiro passo: importar e conferir os dados.

## Erros comuns a evitar na fala

- Dizer que o PLS-SEM "prova que uma coisa causa a outra". Os dados foram colhidos uma única vez. O modelo mostra se eles combinam com a hipótese; a direção da seta vem da teoria.
- Dizer que 0,424 é "42,4%". Coeficiente não é porcentagem; R² pode ser lido assim.

## Exercício para a descrição do vídeo

Abra o exemplo do livro e responda: qual constructo tem o maior efeito direto sobre a lealdade? *(Resposta: CUSA, com 0,504.)*

## Números para conferir na gravação

COMP → CUSA 0,162 · COMP → CUSL 0,009 · LIKE → CUSA 0,424 · LIKE → CUSL 0,342 · CUSA → CUSL 0,504 · R² de CUSA 0,295 · R² de CUSL 0,562 · 4 iterações
