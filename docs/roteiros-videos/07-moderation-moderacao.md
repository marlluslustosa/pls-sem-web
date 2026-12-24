# Vídeo 7. Adicionar uma moderação

| Campo | Valor |
|---|---|
| Chave em `videos.json` | `moderation` |
| Tela onde aparece | Janela **Vídeos** e ajuda do tema |
| Duração estimada | cerca de 8 minutos |
| Exemplos usados | Reputação corporativa simples, com o constructo SC criado em cena, e Influenciadores digitais |
| Pré-requisito | Vídeos 3 e 5 |
| Autor | Marllus Lustosa |

## Objetivo

Reconhecer uma hipótese de moderação ("depende de"), desenhá-la, testá-la e explicar o resultado com o gráfico de inclinações. O vídeo mostra um caso em que a moderação aparece e outro em que não aparece.

## Preparação da gravação

1. Abrir **Reputação corporativa: modelo simples**, aba **Modelo**.
2. Ensaiar uma vez o arraste do moderador até o meio da seta (cena 5). É o gesto mais delicado de toda a série.

## Cenas

### Cena 1. A resposta "depende" · 0:00

**Tela:** cartão com a pergunta: "Cliente satisfeito é cliente fiel?"

**Fala:**
> Cliente satisfeito é cliente fiel? Em geral, sim. Mas pense em alguém preso a um contrato, com multa alta para sair. Essa pessoa continua na empresa satisfeita ou não. Para ela, a satisfação faz menos diferença.
>
> Então a resposta é: depende. Depende do quanto custa trocar. Quando a força de uma relação depende de uma terceira coisa, temos uma moderação. E essa terceira coisa é o moderador.

### Cena 2. Moderação não é mediação · 0:36

**Tela:** dois desenhos. Mediação: A → M → B, legenda "por onde passa". Moderação: M apontando para o meio da seta A → B, legenda "quando é mais forte".

**Fala:**
> Os nomes são parecidos, mas as ideias não. O mediador é uma ponte: o efeito passa por ele. O moderador é um botão de volume: ele aumenta ou diminui um efeito que já existe.
>
> Por isso, no desenho, a seta do moderador não aponta para uma elipse. Ela aponta para outra seta.

### Cena 3. A hipótese e os dados · 1:07

**Tela:** em **Buscar indicador**, digitar `switch`. Mostrar switch_1 a switch_4.

**Fala:**
> A nossa hipótese: quanto maior o custo de trocar de operadora, mais fraco é o efeito da satisfação sobre a lealdade.
>
> Os dados já trazem quatro perguntas sobre isso: se trocar leva muito tempo, se custa caro, se dá trabalho se acostumar às regras de outra empresa e se seria um incômodo.

**Nota:** tradução livre das perguntas originais em inglês.

### Cena 4. Criar o moderador · 1:37

**Tela:** clicar em switch_1, Shift e clique em switch_4. Arrastar para baixo da seta CUSA → CUSL. Trocar o nome sugerido, SWITCH, por `SC`. Manter **Reflexivo**. **Criar**.

**Fala:**
> Seleciono as quatro e arrasto para a tela, abaixo da seta que me interessa. O nome sugerido é SWITCH, e eu troco para SC, de "switching costs", custos de troca. É como o livro chama. Reflexivo, porque são quatro manifestações da mesma dificuldade.
>
> Os números sumiram do desenho. Não se preocupe: SC ainda está solto, e a ferramenta só calcula quando tudo está ligado.

### Cena 5. Ligar o moderador à seta · 2:12

**Tela:** tecla **C**. Arrastar da elipse SC até o **meio da seta** CUSA → CUSL e soltar. Mostrar a linha roxa tracejada (−0,071) e a seta nova SC → CUSL (0,069).

**Fala:**
> Aperto C, de conectar, e arrasto de SC até o meio da seta entre satisfação e lealdade. Solto em cima da linha, não na elipse.
>
> Apareceram duas coisas. A linha roxa tracejada é a moderação. E surgiu também uma seta comum, de SC direto para lealdade. A ferramenta cria essa seta porque a conta precisa dela: sem o efeito próprio do custo de troca, ele se misturaria com a moderação.
>
> Se preferir escrever, a aba Hipóteses aceita: SC, asterisco, CUSA, seta, CUSL.

**Destacar:** `SC * CUSA -> CUSL`.

### Cena 6. O que a conta faz · 2:55

**Tela:** animação: três pessoas com nota de satisfação e nota de SC; ao lado, o produto das duas vira uma nova coluna, "CUSA × SC".

**Fala:**
> O que acontece por dentro? São dois estágios. No primeiro, a ferramenta calcula a nota de cada pessoa em cada constructo, como sempre. No segundo, ela multiplica a nota de satisfação pela nota de custo de troca. Essa multiplicação vira uma coluna nova, o termo de interação.
>
> Por que multiplicar? Porque o produto só fica alto quando as duas notas se afastam da média para o mesmo lado. Ele capta justamente o "junto", o que nenhuma das duas mostra sozinha. Se essa coluna ajuda a explicar a lealdade, então a combinação importa.

### Cena 7. A régua do moderador também conta · 3:43

**Tela:** clicar em SC: cargas 0,895, 0,743, 0,819 e 0,892; AVE 0,705; ρC 0,905.

**Fala:**
> SC é um constructo como os outros, então a régua vem primeiro. Cargas acima de 0,708, AVE de 0,705, confiabilidade composta de 0,905. Bom.

### Cena 8. Testar · 4:01

**Tela:** **Bootstrapping…**, 10.000 subamostras, bicaudal, 5%, semente 123, **Iniciar**. Abrir **Moderação**, tabela **Efeito de interação**.

**Fala:**
> Agora o teste. Bootstrapping com 10 mil subamostras. Abro a seção Moderação.
>
> O termo de interação é menos 0,071, com p de 0,025. É significativo. O sinal negativo confirma a direção da hipótese: quanto maior o custo de troca, mais fraco o efeito da satisfação.
>
> O intervalo de confiança vai de menos 0,136 a menos 0,012. O zero ficou de fora, mas por pouco. Existe moderação, e ela é modesta.

**Destacar:** −0,071; p 0,025; IC de −0,136 a −0,012 (o intervalo está em **Significância dos caminhos**).

### Cena 9. Traduzir em gente: as inclinações · 4:39

**Tela:** gráfico "Efeito de CUSA em CUSL para três níveis de SC" e tabela **Inclinações simples**: 0,538, 0,466 e 0,395.

**Fala:**
> Menos 0,071 não diz muito para quem não é da área. O gráfico diz. São três retas, uma para cada tipo de cliente. Quanto mais inclinada, maior o efeito da satisfação.
>
> Para quem acha fácil trocar, um desvio-padrão abaixo da média, o efeito é 0,538. Para quem está na média, 0,466. Para quem acha difícil trocar, 0,395.
>
> A conta é simples: 0,466, mais ou menos 0,071. Em todos os grupos a satisfação importa. Mas importa mais para quem está livre para ir embora.

**Destacar:** 0,538 · 0,466 · 0,395. DP quer dizer desvio-padrão.

### Cena 10. É grande ou pequeno? · 5:23

**Tela:** coluna **f²**: 0,014, médio. Quadro **Critério**.

**Fala:**
> O f² da interação é 0,014. Pelos cortes comuns, seria menor que pequeno. Mas interações são naturalmente pequenas, e têm cortes próprios: 0,005 pequeno, 0,01 médio, 0,025 grande. Então o nosso é médio.

**Destacar:** 0,014. Fonte: Kenny (2018 apud Hair et al., 2021, p. 162).

### Cena 11. O número 0,466 mudou de significado · 5:45

**Tela:** **Modelo**. Apontar para CUSA → CUSL: 0,466, contra 0,504 antes da moderação.

**Fala:**
> Um detalhe que derruba muita gente. Antes, a seta de satisfação para lealdade era 0,504. Agora é 0,466. Ela não é mais o efeito geral. É o efeito para quem tem custo de troca médio.
>
> Por isso, para testar o efeito principal, use o modelo sem a moderação. E use o modelo com ela para testar a moderação.

### Cena 12. Um senão honesto · 6:18

**Tela:** **Intervalo do HTMT**: COMP–SC, 0,850, com limite superior 0,909, não atende.

**Fala:**
> Nem tudo ficou verde. O HTMT entre competência e custo de troca é 0,850, bem em cima do limite. No intervalo de 95%, que é o que está na tela, o teto é 0,909. E no de 90%, que vimos ser o mais adequado para o HTMT, o teto é 0,900, ainda acima de 0,85. Ou seja, nesta amostra, as pessoas não separam bem as duas ideias.
>
> Em um artigo, eu relataria isso como limitação e discutiria as perguntas. Acrescentar um constructo exige revisar a régua de novo, e às vezes aparece um problema novo.

**Destacar:** 0,850, 0,909 (IC de 95%) e, em um cartão, 0,900 (IC de 90%, rodando com **Unicaudal**).

### Cena 13. Quando não há moderação · 7:06

**Tela:** **Arquivo**, **Abrir exemplo…**, **Influenciadores digitais**. Mostrar a linha roxa de PIC para a seta PQ → PI. **Bootstrapping…**, **Iniciar**, **Moderação**: 0,047; p 0,292. Gráfico com três retas quase paralelas: 0,063, 0,109 e 0,156.

**Fala:**
> Agora um caso oposto. A hipótese: a qualidade do produto pesa mais na intenção de compra quando a pessoa acha o influenciador competente.
>
> A interação é 0,047, com p de 0,292. O intervalo vai de menos 0,038 a mais 0,134 e inclui o zero. Não encontramos apoio.
>
> E olhe a armadilha: as inclinações parecem crescer, de 0,063 para 0,109 e 0,156. Se eu mostrasse só o gráfico, pareceria uma bela história. Mas a diferença entre as retas pode ser só acaso. Primeiro o teste, depois o gráfico. Nunca ao contrário.

**Destacar:** p 0,292.

### Cena 14. Resumo · 7:53

**Tela:** cartão com quatro linhas.

**Fala:**
> Para guardar. Moderação é "depende". Arraste do moderador até a seta. Quem decide é o termo de interação, no bootstrapping. E quem explica é o gráfico com os três níveis.
>
> No próximo vídeo: como guardar tudo isso, levar para outro computador e entregar um documento com cada passo que você deu.

## Como escrever no artigo

> O custo de troca (SC) moderou negativamente a relação entre CUSA e CUSL (β = −0,071; p = 0,025; IC 95% [−0,136; −0,012]; f² = 0,014), estimada pela abordagem de dois estágios. O efeito de CUSA foi de 0,538 com SC um desvio-padrão abaixo da média e de 0,395 com SC um desvio-padrão acima.

## Erros comuns

- Soltar a conexão em cima da elipse. Isso cria uma seta comum, não uma moderação.
- Remover a seta SC → CUSL por não ser significativa (0,069; p 0,236). Ela precisa ficar.
- Separar a amostra em "alto" e "baixo" e comparar a olho. Perde informação e não testa a diferença.

## Exercício para a descrição do vídeo

Escreva com suas palavras o que significaria uma interação positiva entre SC e CUSA. *(Resposta: a satisfação pesaria mais justamente para quem acha difícil trocar.)*
