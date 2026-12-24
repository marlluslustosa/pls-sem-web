# Vídeo 6. Avaliar a predição com PLSpredict

| Campo | Valor |
|---|---|
| Chave em `videos.json` | `predict` |
| Tela onde aparece | Janela **Vídeos** e ajuda do tema |
| Duração estimada | cerca de 9 minutos |
| Exemplos usados | Reputação corporativa simples e Influenciadores digitais |
| Pré-requisito | Vídeos 4 e 5 |
| Autor | Marllus Lustosa |

## Objetivo

Entender a diferença entre explicar e prever, saber o que o PLSpredict faz com os dados e ler Q²predict, RMSE e a comparação com o modelo linear.

## Preparação da gravação

1. Abrir **Reputação corporativa: modelo simples**, aba **Modelo**.
2. Preparar a animação de 10 blocos coloridos (grupos) em que um bloco por vez fica de fora.

## Cenas

### Cena 1. Explicar não é prever · 0:00

**Tela:** modelo simples, com o R² de CUSL, 0,562, em destaque.

**Fala:**
> Um aluno recebe a lista de exercícios com o gabarito e acerta quase tudo. Ele aprendeu a matéria ou decorou as respostas? Só há um jeito de saber: dar uma prova com questões novas.
>
> O R² é a nota na lista com gabarito. O modelo viu esses 344 clientes, se ajustou a eles e depois foi avaliado neles mesmos. O R² de 0,562 diz o quanto ele explica quem já conhece.
>
> O PLSpredict é a prova com questões novas. Ele pergunta: se chegar um cliente que o modelo nunca viu, o palpite é bom?
>
> Isso importa muito quando a pesquisa quer orientar decisões: qual cliente vai sair, qual aluno vai desistir.

### Cena 2. Como ele faz isso sem dados novos · 0:55

**Tela:** animação dos 10 blocos. O bloco 1 sai, os outros 9 "treinam", o modelo prevê o bloco 1. Repetir com o bloco 2 e acelerar até o 10.

**Fala:**
> Mas eu não tenho clientes novos. A saída é esconder alguns dos meus.
>
> A ferramenta divide os 344 em dez grupos, com cerca de 34 pessoas cada. Esconde o primeiro grupo. Calcula o modelo só com os outros nove. Aí tenta adivinhar as respostas do grupo escondido e compara com o que essas pessoas de fato responderam.
>
> Depois devolve o grupo, esconde o segundo, e assim por diante. No fim, todo mundo foi previsto uma vez por um modelo que não o conhecia.
>
> Como a divisão é sorteada, ela repete tudo dez vezes, com divisões diferentes. Assim o resultado não depende de um sorteio só.

**Destacar:** 10 grupos × 10 repetições. Fonte: Hair et al. (2021, p. 120).

### Cena 3. Diferença para o bootstrapping · 1:48

**Tela:** cartão com duas colunas. Bootstrapping: "O efeito é firme?" PLSpredict: "O palpite é bom?"

**Fala:**
> Não confunda com o bootstrapping. Lá, a gente sorteia com devolução para saber se cada seta é firme. Aqui, a gente separa pessoas para saber se o palpite funciona. São perguntas diferentes, e um não substitui o outro.

### Cena 4. Configurar e rodar · 2:12

**Tela:** seta ao lado de **Calcular**, **PLSpredict…**. Mostrar **Grupos (folds)** 10, **Repetições** 10, **Predição a partir de** Antecedentes diretos, **Semente aleatória** 123. **Iniciar**.

**Fala:**
> Em Calcular, PLSpredict. Dez grupos, dez repetições, semente 123. São os valores recomendados, e eu deixo assim.
>
> Predição a partir de: antecedentes diretos quer dizer que a lealdade é prevista usando tudo o que aponta para ela, inclusive a satisfação. A outra opção usa só o começo do modelo. Já volto a isso. Iniciar.

### Cena 5. Q²predict: ganha do palpite mais preguiçoso? · 2:44

**Tela:** tabela **Indicadores**, coluna **Q²predict**: cusl_1 0,377; cusl_2 0,492; cusl_3 0,369; cusa 0,282.

**Fala:**
> A primeira coluna é o Q²predict. Pense no palpite mais preguiçoso do mundo: responder a média para todo mundo. "Quanto esse cliente vai marcar? A média. E aquele outro? A média."
>
> O Q²predict compara o seu modelo com esse palpite. Acima de zero, o modelo erra menos. Zero ou negativo, seria melhor chutar a média, e a análise para por aqui.
>
> Aqui todos são positivos: 0,377, 0,492 e 0,369 na lealdade, e 0,282 na satisfação. Passou na primeira barreira.

**Destacar:** maior que zero. Fonte na tela: Shmueli et al. (2019).

### Cena 6. RMSE: de quanto é o erro · 3:25

**Tela:** coluna **PLS RMSE**, linha cusl_1: 1,193.

**Fala:**
> RMSE é o tamanho típico do erro, na mesma escala da pergunta. Em cusl_1, 1,193. Em uma escala de 1 a 7, o modelo costuma errar por volta de um ponto.
>
> O RMSE castiga mais os erros grandes. A tabela traz também o MAE, que trata todos os erros por igual. Prefira o MAE quando houver alguns erros muito maiores que os outros, para um lado só.

### Cena 7. O rival de verdade: o modelo linear · 4:02

**Tela:** colunas **LM RMSE** e **PLS − LM (RMSE)**. cusl_1: 1,193 × 1,205, diferença −0,012. Mostrar "PLS erra menos".

**Fala:**
> Erro de 1,193 é bom ou ruim? Depende de com quem comparo. Ganhar do preguiçoso é o mínimo. O rival sério é o LM, uma regressão linear que usa as perguntas soltas, sem constructos e sem a sua teoria.
>
> Se a sua teoria ajuda, o PLS deve errar menos do que a regressão. Em cusl_1, o PLS erra 1,193 e o LM, 1,205. A diferença é negativa: o PLS erra menos. O mesmo acontece em cusl_2 e cusl_3.

### Cena 8. O veredito · 4:44

**Tela:** tabela **Conclusão por constructo**: CUSL, 3 de 3, alto. Quadro **Critério**.

**Fala:**
> Agora é contar. Se o PLS erra menos em todas as perguntas, o poder preditivo é alto. Na maioria ou na metade, médio. Na minoria, baixo. Em nenhuma, não há poder preditivo.
>
> A lealdade ganhou em três de três: poder alto. É o constructo final do modelo, aquele que interessa prever. É nele que você deve concentrar a leitura.

**Destacar:** 3 de 3. Fonte: Hair et al. (2021, p. 120-121).

### Cena 9. E a satisfação, com "nenhum"? · 5:17

**Tela:** linha CUSA: 0 de 1, nenhum. Na tabela de indicadores, cusa: 0,995 × 0,990, diferença 0,005.

**Fala:**
> A satisfação aparece com "nenhum" em vermelho. Assusta, mas olhe o número. Há uma pergunta só, então é tudo ou nada. E o PLS perdeu por 0,005: 0,995 contra 0,990. Na escala de 1 a 7, isso é imperceptível.
>
> A leitura correta: para prever satisfação, a teoria não melhora o que uma regressão simples já faz. Isso não invalida as hipóteses nem torna o modelo inútil. Relate, explique que é item único, e siga para o constructo principal.

### Cena 10. Antecedentes diretos ou mais remotos · 5:58

**Tela:** rodar de novo com **Antecedentes mais remotos**. Mostrar o Q²predict de CUSL: 0,376, contra 0,557 antes.

**Fala:**
> Voltando àquela opção. Se eu quero prever a lealdade de alguém, vou ter em mãos a satisfação dessa pessoa? Se tenho, uso os antecedentes diretos. Se só conheço o começo do modelo, competência e simpatia, uso os mais remotos.
>
> Sem a satisfação, o Q²predict da lealdade cai de 0,557 para 0,376. Faz sentido: tirei a melhor pista. E a lealdade continua ganhando em três de três.

**Destacar:** 0,557 × 0,376.

### Cena 11. Um segundo exemplo: influenciadores · 6:35

**Tela:** **Arquivo**, **Abrir exemplo…**, **Influenciadores digitais**. **PLSpredict…**, **Iniciar**. Mostrar a conclusão: PL 3 de 4; PQ 4 de 4; PI 4 de 5; WTP 0 de 1. Na linha wtp: RMSE 16,078 × 15,990.

**Fala:**
> Outro exemplo, sobre influenciadores digitais, com 222 pessoas. Intenção de compra, PI, vence em quatro de cinco: poder médio. Qualidade percebida vence em todas: alto.
>
> Já WTP é quanto a pessoa pagaria pelo produto, em euros. O erro típico é de 16 euros, quando a média que as pessoas pagariam é de menos de 19. O Q²predict é positivo, 0,188, então ganha da média, mas ainda erra muito. Prever quanto alguém pagaria é bem mais difícil do que prever se a pessoa tem vontade de comprar.
>
> E repare: não dá para comparar o erro de 16 com o de 1,2 do outro exemplo. O RMSE está na escala da pergunta. Um é em euros, o outro em pontos.

**Destacar:** 16,078 em euros; média 18,59.

### Cena 12. Se o resultado for ruim · 7:33

**Tela:** cartão com quatro itens.

**Fala:**
> Se o poder deu baixo, confira nesta ordem: há valores digitados errado? Há perguntas com carga baixa? Falta algum antecedente importante? Existe uma relação em curva, que uma reta não capta?
>
> E pode ser só o que é: um modelo bom para explicar e fraco para prever. Se o seu objetivo é testar teoria, isso é um limite a relatar, não um fracasso.

### Cena 13. Resumo · 8:08

**Tela:** cartão: Q²predict > 0; PLS erra menos que LM; contar os indicadores; focar no constructo principal.

**Fala:**
> Para guardar. O R² é a nota com gabarito, o PLSpredict é a prova nova. Primeiro, Q²predict acima de zero. Depois, compare o erro com o do modelo linear e conte em quantas perguntas o PLS ganha. E concentre-se no constructo que você quer prever.
>
> No próximo vídeo: quando a resposta é "depende". Vamos falar de moderação.

## Como escrever no artigo

> O poder preditivo foi avaliado com PLSpredict, com dez grupos, dez repetições e semente 123. Todos os indicadores de CUSL tiveram Q²predict acima de zero (de 0,369 a 0,492) e RMSE menor que o do modelo linear, o que indica poder preditivo alto (Hair et al., 2021, p. 121).

## Erros comuns

- Usar o R² como prova de que o modelo prevê.
- Comparar RMSE de perguntas com escalas diferentes.
- Concluir que "nenhum" em um item único derruba o modelo.

## Exercício para a descrição do vídeo

Rode com a semente 456. A conclusão sobre CUSL muda? *(Resposta: não. Os valores mudam na segunda ou terceira casa, e continua 3 de 3.)*

## Números para conferir na gravação

| Indicador | Q²predict | PLS RMSE | LM RMSE | Diferença |
|---|---|---|---|---|
| cusa | 0,282 | 0,995 | 0,990 | 0,005 |
| cusl_1 | 0,377 | 1,193 | 1,205 | −0,012 |
| cusl_2 | 0,492 | 1,239 | 1,253 | −0,014 |
| cusl_3 | 0,369 | 1,312 | 1,332 | −0,021 |
