# Vídeo 5. Rodar o bootstrapping

| Campo | Valor |
|---|---|
| Chave em `videos.json` | `bootstrap` |
| Tela onde aparece | Janela **Vídeos** e ajuda do tema |
| Duração estimada | cerca de 13 minutos |
| Exemplos usados | Reputação corporativa, simples e estendido |
| Pré-requisito | Vídeo 4 |
| Autor | Marllus Lustosa |

## Objetivo

Explicar, para quem nunca estudou estatística, o que é bootstrapping, que pergunta ele responde e como ler desvio-padrão, valor t, valor-p e intervalo de confiança. Na prática: testar hipóteses, mediação e pesos.

## Preparação da gravação

1. Abrir **Reputação corporativa: modelo simples** e deixar na aba **Modelo**.
2. Separar um saco com 10 bolinhas numeradas, ou uma animação equivalente.
3. Usar semente 123, que é o padrão. Com ela os números saem iguais aos deste roteiro.

## Cenas

### Cena 1. O problema: e se fosse outra amostra? · 0:00

**Tela:** modelo simples. Apontar para 0,162 e 0,009.

**Fala:**
> Encontramos que a competência aumenta a satisfação, com 0,162. Mas isso veio de 344 clientes. Se eu tivesse entrevistado outros 344, daria 0,162 de novo? Provavelmente não. Talvez 0,10. Talvez 0,22. Será que poderia dar zero?
>
> É essa a pergunta do bootstrapping: o resultado é firme, ou pode ser fruto do acaso de quem caiu na amostra?
>
> O ideal seria repetir a pesquisa milhares de vezes. Ninguém tem dinheiro para isso. O bootstrapping é um jeito esperto de imitar essa repetição usando só os dados que você já tem.

### Cena 2. A ideia, com bolinhas · 0:46

**Tela:** saco com bolinhas numeradas. Sortear uma, anotar, **devolver ao saco**, sortear outra. Repetir até ter 10 anotações.

**Fala:**
> Imagine que cada cliente é uma bolinha neste saco. Eu sorteio uma, anoto e devolvo. Sorteio outra, anoto e devolvo. Faço isso até ter o mesmo número de anotações que de bolinhas.
>
> Como eu devolvo, algumas saem duas ou três vezes, e outras não saem nenhuma. O resultado é uma amostra parecida com a original, mas não igual. É uma subamostra.
>
> No nosso caso: 344 sorteios entre 344 clientes. Com essa nova lista, a ferramenta recalcula o modelo inteiro e guarda o resultado. E repete 10 mil vezes.
>
> No final, em vez de um número para cada seta, tenho 10 mil. E posso ver o quanto eles balançam.

**Destacar:** a palavra "devolve". Sem devolução, todas as listas seriam iguais à original.

### Cena 3. Por que isso funciona · 1:40

**Tela:** gráfico ilustrativo: um monte de pontos ao redor de 0,162, sem encostar no zero; ao lado, outro monte ao redor de 0,009, com o zero no meio.

**Fala:**
> Se a amostra representa bem a população, sortear dentro dela imita o que aconteceria sorteando pessoas novas.
>
> Se os 10 mil resultados ficam todos longe do zero, o efeito é firme. Se eles se espalham dos dois lados do zero, ora positivo, ora negativo, eu não consigo afirmar nem a direção.
>
> E por que não usar um teste clássico? Porque os testes tradicionais supõem que os dados seguem a curva normal, e o PLS-SEM não faz essa exigência. O bootstrapping também não faz: ele olha para os próprios dados.
>
> Mas atenção: ele não faz milagre. Se você só entrevistou os seus amigos, o bootstrapping vai repetir os seus amigos 10 mil vezes. Ele mede a incerteza do sorteio, não conserta uma amostra ruim.

### Cena 4. Configurar · 2:41

**Tela:** na seta ao lado de **Calcular** (Escolher cálculo), clicar em **Bootstrapping…**. Mostrar, uma a uma: **Subamostras** (10000), **Tipo de teste** (Bicaudal), **Nível de significância** (5%), **Semente aleatória** (123).

**Fala:**
> Ao lado de Calcular, escolho Bootstrapping. São quatro opções.
>
> Subamostras: quantas vezes repetir. Use mil para testar e 10 mil para o resultado final, como recomenda o livro.
>
> Tipo de teste. Bicaudal pergunta: o efeito é diferente de zero, para cima ou para baixo? Unicaudal pergunta só para um lado, e exige que você tenha declarado a direção antes de ver os dados. Na dúvida, bicaudal.
>
> Nível de significância: o risco que você aceita de anunciar um efeito que não existe. O usual é 5%.
>
> Semente: o número que inicia o sorteio. Com a mesma semente, qualquer pessoa repete exatamente o seu resultado. Anote no artigo.

**Destacar:** 10.000, bicaudal, 5%, 123. Fonte: Hair et al. (2021, p. 65).

### Cena 5. Rodar · 3:34

**Tela:** apontar para "Neste computador: cerca de … segundos". Clicar em **Iniciar**. Mostrar a barra de progresso. O relatório abre em **Significância dos caminhos**.

**Fala:**
> A ferramenta estima o tempo no seu computador. Modelos maiores ou máquinas mais simples demoram mais. Deixe esta aba aberta e, se quiser, continue usando a ferramenta. Clico em Iniciar.
>
> Pronto: 10 mil modelos calculados.

### Cena 6. Ler a tabela, coluna por coluna · 3:57

**Tela:** **Significância dos caminhos**, linha COMP → CUSA. Apontar para cada coluna ao falar dela.

**Fala:**
> Vamos ler só a primeira linha, de competência para satisfação.
>
> Amostra original, 0,162: é o número que já conhecíamos. Média, 0,165: a média das 10 mil repetições. Estão próximas, bom sinal.
>
> Desvio-padrão, 0,065: o quanto o resultado balança de uma repetição para outra. É a margem de incerteza típica.
>
> Estatística t, 2,50: é o efeito dividido pelo balanço, 0,162 por 0,065. Leia assim: o efeito é duas vezes e meia maior que a sua incerteza. No teste bicaudal a 5%, precisa passar de 1,960.
>
> Valor-p, 0,013. Se não existisse efeito nenhum, um resultado tão distante de zero quanto esse apareceria em cerca de 1,3% das amostras. É raro, então desconfiamos da ideia de que não há efeito. Abaixo de 0,05, chamamos de significativo.

**Destacar:** 0,162 ÷ 0,065 ≈ 2,5. Fonte dos valores t: Hair et al. (2021, p. 94).

### Cena 7. O que o valor-p não é · 4:58

**Tela:** cartão com duas frases riscadas: "98,7% de chance de a hipótese ser verdadeira" e "efeito importante".

**Fala:**
> Dois enganos muito comuns. Primeiro: p de 0,013 não quer dizer que há 98,7% de chance de a hipótese ser verdadeira. Ele parte da suposição de que não há efeito e mede o quanto os dados combinam com ela.
>
> Segundo: significativo não quer dizer importante. Com uma amostra enorme, um efeito minúsculo fica significativo. Para tamanho, olhe o coeficiente e o f².

### Cena 8. O intervalo de confiança · 5:32

**Tela:** colunas **IC 95% inferior** (0,037) e **IC 95% superior** (0,291). Desenhar uma régua com o zero e a faixa.

**Fala:**
> Se eu pudesse levar só uma coisa desta tabela, seria o intervalo de confiança. Coloque os 10 mil resultados em fila, corte os 2,5% menores e os 2,5% maiores. O que sobra é o intervalo de 95%: de 0,037 a 0,291.
>
> O zero está fora, então o efeito é significativo. E o intervalo mostra algo que o p esconde: o efeito pode ser bem pequeno, perto de 0,04, ou razoável, perto de 0,29. Sabemos que existe, mas não com muita precisão.

**Destacar:** 0,037 a 0,291. Fonte: Hair et al. (2021, p. 117).

### Cena 9. A hipótese que não passou · 6:15

**Tela:** linha COMP → CUSL: 0,009; t 0,17; p 0,867; IC de −0,096 a 0,120. Mostrar o texto de "O que fazer".

**Fala:**
> Agora o contrário: competência para lealdade. Coeficiente de 0,009, p de 0,867, intervalo de menos 0,096 a mais 0,120. O zero está bem no meio.
>
> O que eu escrevo? "Não encontramos apoio para esta hipótese." Não escreva "ficou provado que não há efeito". Ausência de prova não é prova de ausência.
>
> E não apague a seta. Hipótese sem apoio também é resultado, e deve aparecer no artigo.

### Cena 10. As hipóteses no desenho · 6:52

**Tela:** **Modelo**. Mostrar as estrelas nas setas (0,162*, 0,009 ns, 0,424***) e a legenda embaixo. Abrir a aba **Hipóteses**, com "suportada" e "não suportada". Mudar **Setas** para "Coeficientes e p" e voltar.

**Fala:**
> No desenho, as estrelas resumem tudo. Uma estrela é p menor que 0,05. Duas, menor que 0,01. Três, menor que 0,001. "ns" é não significativo. E a aba Hipóteses diz quais foram suportadas.

### Cena 11. Mediação · 7:14

**Tela:** **Relatório**, **Mediação**. Linhas COMP → CUSA → CUSL e LIKE → CUSA → CUSL.

**Fala:**
> O bootstrapping também resolve uma pergunta clássica: a satisfação é o caminho pelo qual a competência chega à lealdade? Isso se chama mediação.
>
> Primeiro olhe o efeito indireto. De competência, passando pela satisfação, até a lealdade: 0,082, com p de 0,016. Existe. Depois olhe o direto: 0,009, não significativo. Então só o caminho indireto se sustenta. É a chamada mediação total: aqui, ser competente só está ligado à lealdade quando deixa o cliente satisfeito.
>
> Na simpatia é diferente. O indireto é 0,214 e o direto é 0,342, os dois significativos e na mesma direção. É mediação parcial, do tipo complementar.
>
> Se você abrir a tabela dos efeitos totais, vai ver que o total da competência sobre a lealdade, 0,091, não é significativo: p de 0,169, com intervalo de menos 0,036 a mais 0,224. Parece contradição, mas não é. O total soma o trecho firme com o direto, que é quase zero e muito incerto, e essa incerteza contamina a soma. A classificação que usamos olha o indireto e o direto, e não exige que o total seja significativo. No artigo, relate os três.
>
> Você pode ver em textos antigos o teste de Sobel. O livro recomenda não usar: o bootstrapping do efeito indireto faz esse papel.

**Destacar:** 0,082 (p 0,016) × 0,009 (p 0,867). Fonte: Hair et al. (2021, p. 142-143).

### Cena 12. A mesma semente, a mesma resposta · 8:50

**Tela:** rodar de novo com 100 subamostras e semente 123 (p 0,013; IC de 0,053 a 0,303). Rodar com 100 e semente 456 (p 0,025; IC de 0,036 a 0,300). Exibir os dois lado a lado. Em um cartão, a tabela com 100, 1.000 e 10.000 subamostras. Ao final, rodar de novo com **10000**, **Bicaudal** e semente **123**: a próxima cena parte desse resultado.

**Fala:**
> Por que tantas repetições? Veja com apenas cem. Com a semente 123, o p da primeira hipótese é 0,013. Com a semente 456, é 0,025. Quase o dobro, só por causa do sorteio.
>
> Com mil, os valores ficam em 0,018 e 0,016: já se aproximam. Com 10 mil, ficam em 0,013 e 0,012, com o mesmo intervalo de confiança: de 0,037 a 0,291. O sorteio quase deixou de fazer diferença. É por isso que o número final pede 10 mil.
>
> E nunca troque de semente até o p ficar bonito. Escolha uma antes, e fique com ela.

**Destacar:**

| Subamostras | p com semente 123 | p com semente 456 |
|---|---|---|
| 100 | 0,013 | 0,025 |
| 1.000 | 0,018 | 0,016 |
| 10.000 | 0,013 | 0,012 |

### Cena 13. O HTMT, agora com intervalo · 9:40

**Tela:** com o resultado de 10.000 bicaudal, abrir **Intervalo do HTMT**: COMP–LIKE com limite superior 0,858, atenção. Rodar de novo com **Unicaudal** e abrir a mesma tabela: 0,847, atende.

**Fala:**
> Lembra do HTMT entre competência e simpatia, 0,780? Ele também tem incerteza. No intervalo de 95%, o limite de cima é 0,858, um pouco acima de 0,85, e por isso a tela pede atenção.
>
> Só que aqui a pergunta tem um lado só: queremos saber se o HTMT é menor que o limite. Então o livro usa o teste unicaudal a 5%, que corresponde ao intervalo de 90%. Rodando assim, o limite de cima é 0,847. Atende.
>
> Não é truque. É usar o teste que combina com a pergunta. Só não faça a troca depois, para salvar uma hipótese de caminho.

**Destacar:** 0,858 × 0,847. Fonte: Hair et al. (2021, p. 79).

### Cena 14. Os pesos dos formativos · 10:31

**Tela:** modelo **Estendido**, **Bootstrapping…**. Conferir 10000 subamostras e semente 123 e voltar o tipo de teste para **Bicaudal**. **Iniciar**. Abrir **Significância de pesos e cargas**: qual_6 (0,398; t 6,27) e qual_4 (−0,005; p 0,933). Mostrar "qual_4 (QUAL): peso não significativo e carga 0,664. Mantenha."

**Fala:**
> No vídeo anterior ficou uma pergunta sobre os formativos: cada ingrediente contribui? Agora dá para responder.
>
> O peso de qual_6 é 0,398 e é significativo. O de qual_4 é praticamente zero, com p de 0,933. Retiro? Ainda não. Em constructo formativo, tirar um ingrediente muda o conceito. A regra é olhar também a carga: a dele é 0,664, acima de 0,50. Isso mostra que o indicador é relevante sozinho, só não acrescenta informação além dos outros. A recomendação é manter, e a tela já diz isso.

**Destacar:** peso −0,005 e carga 0,664. Fonte: Hair et al. (2021, p. 95-96).

### Cena 15. Quando o resultado fica em cima do muro · 11:16

**Tela:** **Significância dos efeitos indiretos**, linha PERF → COMP → CUSA: 0,043; p 0,061; IC de 0,004 a 0,093; "limítrofe: p e intervalo divergem".

**Fala:**
> E um caso difícil. O efeito indireto de desempenho sobre satisfação tem p de 0,061, que reprova por pouco. Mas o intervalo vai de 0,004 a 0,093, e não inclui o zero, então aprova por pouco.
>
> Os dois discordam porque fazem contas diferentes. O p supõe que as repetições formam uma curva simétrica; o intervalo só as coloca em fila. Produtos de dois coeficientes costumam ser assimétricos, e por isso o livro prefere o intervalo.
>
> Seja honesto: relate os dois e chame de limítrofe. O mundo não vira de cabeça para baixo entre 0,049 e 0,051.

### Cena 16. Se você mudar algo depois · 12:05

**Tela:** no **Modelo**, retirar um indicador. No **Relatório**, mostrar a palavra "recalcular" ao lado dos itens do Bootstrapping. Voltar ao **Modelo**, Ctrl+Z: as estrelas voltam.

**Fala:**
> Mudou o modelo ou os dados? O resultado antigo some, porque não vale mais, e a ferramenta pede para recalcular. Se você desfizer a mudança, ele volta.

### Cena 17. Resumo · 12:25

**Tela:** cartão com quatro linhas.

**Fala:**
> Para guardar. Bootstrapping é refazer a análise milhares de vezes, sorteando entre os seus próprios dados com devolução. O desvio-padrão mostra o quanto o resultado balança. O intervalo que não inclui zero indica efeito significativo. E significativo não é o mesmo que importante.
>
> No próximo vídeo, uma pergunta diferente: o modelo consegue prever gente que ele nunca viu?

## Como escrever no artigo

> A significância foi avaliada por bootstrapping com 10.000 subamostras, teste bicaudal a 5%, intervalos percentis e semente 123. COMP teve efeito sobre CUSA (β = 0,162; t = 2,50; p = 0,013; IC 95% [0,037; 0,291]). Não houve apoio para o efeito direto de COMP sobre CUSL (β = 0,009; p = 0,867; IC 95% [−0,096; 0,120]). O efeito indireto por CUSA foi significativo (β = 0,082; p = 0,016; IC 95% [0,018; 0,151]), o que caracteriza mediação total na classificação de Zhao, Lynch e Chen. O efeito total não foi significativo (β = 0,091; p = 0,169; IC 95% [−0,036; 0,224]).

## Erros comuns

- Escrever "p = 0,000". Escreva "p < 0,001".
- Passar de bicaudal para unicaudal depois de ver o resultado.
- Achar que mais subamostras aumentam o tamanho da amostra. Continuam sendo 344 clientes.

## Exercício para a descrição do vídeo

No modelo estendido, a hipótese PERF → LIKE é suportada a 5%? E a 10%? *(Resposta: não a 5%, com p de 0,095; a 10%, sim. O nível precisa ser escolhido antes.)*
