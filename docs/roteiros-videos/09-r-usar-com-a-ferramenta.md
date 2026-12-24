# Vídeo 9. Usar o R junto com a ferramenta

| Campo | Valor |
|---|---|
| Chave em `videos.json` | `r` |
| Tela onde aparece | Janela **Vídeos** e ajuda do tema |
| Duração estimada | cerca de 7 minutos |
| Exemplo usado | Reputação corporativa, modelo simples |
| Pré-requisito | Vídeos 1 a 5 |
| Autor | Marllus Lustosa |

## Objetivo

Mostrar que o R é opcional e para que serve: publicar um código que outros possam repetir, conferir os números com um segundo programa e fazer o que o desenho não faz.

## Preparação da gravação

1. Abrir **Reputação corporativa: modelo simples**.
2. Abrir o **Console R** uma vez antes de gravar. A primeira abertura baixa cerca de 25 MB; depois fica rápido.
3. **Ensaiar antes a cena 8 (R local) no Windows, no Mac e no RStudio.** Esses três ambientes ainda não foram testados. Se algum falhar, grave só o que funcionar e ajuste a fala.

## Cenas

### Cena 1. O R é obrigatório? · 0:00

**Tela:** menu **R** aberto, mostrando todas as opções.

**Fala:**
> Preciso saber R para usar esta ferramenta? Não. Tudo o que vimos até aqui funciona sem ele.
>
> Então por que existe este menu? O R é uma linguagem gratuita, muito usada na estatística. E o seminr é um pacote de R para PLS-SEM, usado no livro de Hair e colaboradores que seguimos aqui.
>
> Ele serve para três coisas: deixar a sua análise repetível, conferir os números com um segundo programa e ir além do que a tela oferece.

### Cena 2. Ver o código · 0:41

**Tela:** **R**, **Ver código R**. Percorrer os blocos: leitura dos dados, mensuração, estrutura, estimação.

**Fala:**
> Em Ver código R, a ferramenta traduz o seu desenho em código. Não se assuste, dá para ler como uma receita.
>
> Primeiro: carregue o pacote e abra o arquivo de dados. Segundo, o modelo de mensuração: COMP é formado por comp_1, comp_2 e comp_3, no modo A, que é o reflexivo. Terceiro, o modelo estrutural: de COMP para CUSA e CUSL, de LIKE para CUSA e CUSL, de CUSA para CUSL. São as nossas cinco setas, escritas.
>
> Por fim, calcule e mostre o resumo.

### Cena 3. Para que serve esse código · 1:25

**Tela:** clicar em **Copiar**. Apontar para os botões **dados.csv** e **modelo.R**. Rolar até a linha com `nboot = 10000, seed = 123`.

**Fala:**
> Anexe esse código ao artigo. Qualquer pessoa com R chega aos mesmos números, mesmo que esta ferramenta deixe de existir. Para isso, o arquivo de dados precisa estar na mesma pasta do código.
>
> O código inclui o bootstrapping, com o número de subamostras e a semente que você usou na tela. Se ainda não rodou, ele vem com 10 mil.
>
> Com a mesma semente, os intervalos de confiança também saem iguais. Só o valor-p pode diferir um pouco: o seminr mostra o valor-p por proporção, que a ferramenta traz em uma tabela separada, logo abaixo da principal.

### Cena 4. Conferir com o seminr · 2:15

**Tela:** **R**, **Conferir com o seminr…**. Clicar em **Conferir**. Mostrar "Todos os números coincidem com o seminr 2.5.0." e a tabela com Resultado, Valores e Maior diferença.

**Fala:**
> Por que acreditar nos números desta ferramenta? Não acredite: confira. Em Conferir com o seminr, o mesmo modelo é calculado de novo em R, por outro programa, escrito por outras pessoas. E tudo é comparado: coeficientes, cargas, pesos, R², confiabilidade, HTMT, VIF.
>
> Todos coincidem. As maiores diferenças estão depois da décima casa decimal. É só arredondamento do computador.
>
> Se um revisor perguntar se o programa é confiável, esta tabela é a resposta para o seu próprio modelo.

### Cena 5. O console · 2:56

**Tela:** **R**, **Console R e trazer modelo do R…**. Mostrar o código inicial, `summary(modelo)$paths`. Clicar em **Executar**.

**Fala:**
> O Console R roda R dentro do navegador, sem instalar nada. Na primeira vez ele baixa cerca de 25 megabytes.
>
> Dois objetos já estão prontos. "dados" é a sua planilha, e "modelo" é o seu desenho já calculado. Executo esta linha, que pede os caminhos, e aparecem os números de sempre: 0,162, 0,009, 0,424. O R escreve com ponto no lugar da vírgula.

### Cena 6. Criar um modelo no R e trazer para a tela · 3:31

**Tela:** apagar o código e colar o bloco abaixo. **Executar**. Mostrar o R² de 0,386. Clicar em **Trazer para a tela**.

```r
m2 <- estimate_pls(
  data = dados,
  measurement_model = constructs(
    composite("COMP", multi_items("comp_", 1:3)),
    composite("LIKE", multi_items("like_", 1:3)),
    composite("CUSL", multi_items("cusl_", 1:3))
  ),
  structural_model = relationships(
    paths(from = c("COMP", "LIKE"), to = "CUSL")
  )
)
summary(m2)$paths
```

**Fala:**
> Também dá para fazer o caminho inverso: criar no R e trazer para o desenho. Este código monta o modelo sem a satisfação: só competência e simpatia apontando para lealdade.
>
> O resultado: 0,092 para competência, 0,558 para simpatia e R² de 0,386. Lembra do vídeo do relatório, em que o R² da lealdade caía de 0,562 para 0,386 sem a satisfação? É esta conta.
>
> Clico em Trazer para a tela, e o modelo vira desenho.

**Destacar:** 0,092 · 0,558 · 0,386.

### Cena 7. Cuidado com os ausentes · 4:11

**Tela:** no código, destacar `data = dados`.

**Fala:**
> Um cuidado: eu usei "dados", e não "corp_rep_data", que é a mesma base dentro do seminr. Nela, os ausentes estão marcados como menos 99, e se você não avisar, eles entram na conta. O R² despenca de 0,386 para 0,017.
>
> É o mesmo erro do vídeo 2, agora no R. O objeto "dados" já vem com os ausentes tratados.

**Destacar:** 0,386 × 0,017.

**Nota:** com a tela vazia, o código inicial do console também usa `corp_rep_data`, já com a linha que troca o -99 por ausente.

### Cena 8. Usar o R do seu computador · 4:44

**Tela:** **R**, opção de motor **R local**. Mostrar as abas **Windows** e **Mac, Linux ou RStudio**.

**Fala:**
> Se você já tem o R instalado, pode ligar a ferramenta a ele. No Windows, baixe o arquivo e dê dois cliques. O Windows pode mostrar um aviso azul, porque o arquivo veio da internet. Clique em Mais informações e em Executar assim mesmo.
>
> No Mac, no Linux ou no RStudio, copie a linha que aparece aqui, cole no console do R e tecle Enter. A ferramenta abre em uma nova aba, já ligada ao R.
>
> Na primeira vez ele instala o que falta, e pode demorar alguns minutos. O acesso é só deste computador. E para levar o seu projeto para essa nova aba, exporte o projeto completo e importe lá.

### Cena 9. Quando vale a pena · 5:40

**Tela:** menu **R**, **Motor de cálculo**, com as três opções. Selecionar **Navegador (núcleo rápido)**.

**Fala:**
> Qual motor usar no dia a dia? O núcleo rápido do navegador, que é o padrão. Ele dá os mesmos números e costuma terminar antes.
>
> Use o R local quando quiser rodar o seu próprio código com outros pacotes e com arquivos do seu computador. Justamente por isso, só execute ali código em que você confia.

### Cena 10. Fim da série · 6:12

**Tela:** o modelo do livro com todos os números. Cartão com os nove temas.

**Fala:**
> Chegamos ao fim. Você importou e conferiu dados, desenhou uma teoria, testou a régua, mediu os efeitos, verificou se eles são firmes e se o modelo prevê, lidou com um "depende", registrou cada passo e conferiu tudo com um segundo programa.
>
> Agora é com os seus dados. Se travar em alguma tela, aperte F1: a ajuda daquela tela abre na hora. Boa pesquisa!

## Como escrever no artigo

> As estimativas foram conferidas com o pacote seminr 2.5.0 para R, sem diferenças até a quinta casa decimal. O código R está no material suplementar.

## Erros comuns

- Rodar o script sem o arquivo de dados na mesma pasta.
- Rodar um teste com poucas subamostras e exportar o código assim: ele repete o número usado na tela.
- Usar `corp_rep_data` sem declarar o -99.

## Exercício para a descrição do vídeo

No console, execute `summary(modelo)$reliability` e compare com a tabela de confiabilidade do relatório.
