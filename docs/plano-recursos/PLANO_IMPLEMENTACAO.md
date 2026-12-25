# Plano de implementação: PLS-SEM Web completo

Marllus Lustosa, 24/12/2026

## Para começar o novo chat

Cole isto:

> Leia `docs/plano-recursos/PLANO_IMPLEMENTACAO.md` e implemente a versão 1.1 (fases 0 e 1), na ordem do documento. Confira cada cálculo com a referência em R. Não envie nada ao GitHub nem publique no site sem eu pedir.

## 1. Objetivo e estado atual

O objetivo é cobrir os recursos encontrados nos concorrentes, sem perder o que a ferramenta já tem: tudo roda no navegador e os dados não saem do computador.

- Repositório: `/home/marllus/Documentos/pls-sem-web`, ramo `feat/v1`, igual ao `main` do GitHub no commit `04dda86`.
- Site: <https://webplssem.marllus.com> (Cloudflare Pages, com os vídeos no R2).
- Nada deste plano foi implementado. Existem só os documentos.
- As pastas `docs/plano-recursos/`, `docs/comparativo-softwares/` e `docs/propostas-inicio/` não estão no git.

| Arquivo desta pasta | Conteúdo |
|---|---|
| `recursos.py` | Os 102 itens, com quem tem, conferência, tamanho, dependência e risco. É a fonte da planilha e do relatório |
| `gerar.py`, depois `recalcular.py` | Geram a planilha e o HTML do relatório. **Sobrescrevem a coluna Situação** |
| `plano-recursos-pls.xlsx` | Acompanhamento, na coluna Situação |
| `relatorio-plano-recursos.pdf` | Relatório de 3 páginas |
| `testa-webr.mjs` | Testa um pacote R no navegador: `node testa-webr.mjs lavaan` |

## 2. O coração do projeto: fácil de usar e de entender

Definição de Marllus, em 24/12/2026: usabilidade, experiência, facilidade e didática vêm antes de quantidade de recursos, opções e menus. Se um recurso atrapalhar isso, ele muda de lugar, espera ou não entra.

1. **Primeiro, sem botão.** O que pode ser calculado junto com o que já existe aparece no relatório, sem opção nova.
2. **Um padrão recomendado.** A janela abre pronta para calcular. O que é raro fica recolhido em “Mais opções”.
3. **Menu curto.** O menu Calcular não cresce a cada recurso. Os métodos menos usados ficam em uma só janela, “Mais análises”, organizada pela pergunta do pesquisador.
4. **Toda tabela responde a três perguntas:** o que é, como ler e o que fazer se não atender.
5. **Linguagem simples primeiro,** termo técnico depois.
6. **Só aparece o que serve ao modelo atual.** O que não se aplica não ocupa a tela.
7. **Quem usa a versão 1.0 não precisa reaprender nada.**
8. **Vídeo em todos os lugares.** Cada tela ou método novo terá vídeo. Os roteiros vêm depois de tudo pronto, para gravar a tela final uma só vez.

## 3. Regras de trabalho

1. Responder em português do Brasil, com acentuação correta. Toda tela nova sai em português e inglês, com `t('…', '…')`. Em inglês, a ferramenta se chama **Web PLS-SEM**.
2. Documentos entregues levam a autoria de Marllus Lustosa, inclusive nos metadados.
3. Commit, envio ao GitHub, tag, pull request e publicação: só quando Marllus pedir. Antes de enviar, procurar senhas e tokens. Um envio ao `main` também dispara a publicação no GitHub Pages.
4. Trabalhar direto na pasta, sem worktree. Não encerrar programas abertos por outra pessoa; a porta 5173 pode estar em uso por Marllus.
5. O computador tem 4 threads. Dividir verificações demoradas em partes, sem sobrecarregar.
6. Não dizer que a ferramenta é a única ou a primeira a rodar no navegador. BabPls e dois PLS Studio também rodam.

### Quando um item está pronto

- [ ] O número bate com a referência. Sem sorteio: diferença relativa de até 1e-7, salvo tolerância justificada no teste. Com sorteio: comparação aproximada, com semente fixa.
- [ ] A tabela tem critério, leitura e fonte cadastrada em `report/references.ts`, com página conferida no original. Se a página não puder ser conferida, ela não é citada.
- [ ] O uso entra no registro e no documento ABNT, em PDF e ODT.
- [ ] O script R é gerado, quando existe pacote equivalente.
- [ ] Há ajuda na tela, em português e inglês, e a seção 2 deste plano foi respeitada.
- [ ] A tela ficou anotada na lista de vídeos a roteirizar.
- [ ] Projetos `.plsweb` antigos abrem com os mesmos resultados.
- [ ] `npm run lint`, `npm test`, `npm run build` e `npm run e2e` passam em `frontend/`.
- [ ] A coluna Situação da planilha foi atualizada.

## 4. Mapa do código

Caminhos relativos a `frontend/src/`.

| Parte | Arquivos | O que fazem |
|---|---|---|
| Contrato | `contract/engine.ts` | Esquemas zod do pedido (`EngineSpec`) e das respostas |
| Núcleo | `core/` | `model.ts` prepara; `solver.ts` itera; `estimate.ts`, `bootstrap.ts`, `predict.ts` calculam; `summary.ts` resume; `rng.ts` repete o sorteio do R; `linalg.ts` e `distributions.ts` apoiam |
| Motores | `engines/` | `core.ts` e `core.worker.ts` (Web Workers), `webr.ts`, `local.ts`, com a interface `Engine` em `types.ts` |
| Motor em R | `../../r/plsweb/inst/motor/motor.R` | O mesmo cálculo com seminr, para webR e R local |
| Desenho para motor | `model/toEngine.ts`, `model/types.ts`, `model/validate.ts` | Converte o desenho, monta a chave do resultado e valida |
| Estado | `state/analysis.ts`, `state/project.ts` | Execução, cancelamento, retomada e formato do projeto |
| Relatório | `report/build.ts`, `types.ts`, `rcode.ts`, `references.ts` | Seções únicas para tela, Excel e HTML; script R; fontes |
| Registro | `audit/log.ts`, `record.ts`, `steps.ts`, `phrases.ts` | Ações, retratos e agrupamento em passos |
| Documento ABNT | `document/build.ts`, `texts.ts`, `pdf.ts`, `odt.ts` | Texto e desenho do documento |
| Telas | `dialogs/Runs.tsx`, `views/ReportView.tsx`, `ui/MenuBar.tsx`, `help/content.ts` | Opções, relatório, menu e ajuda |
| Conferência | `../tests/`, `../e2e/`, `../../r/testes/gera_golden.R` | Testes e valores de referência em `tests/golden/` |

### Armadilhas já conhecidas

- **Chave do resultado.** `EngineInput.key` inclui o `spec` inteiro. Um campo novo sempre presente invalida todo bootstrapping já salvo. Inclua o campo no `spec` só quando ele for diferente do padrão.
- **Formato do projeto.** `projectSchema` exige `version: 1`. Use campos opcionais ou com `.default()`, sem mudar a versão.
- **Ordem do bootstrapping.** `bootstrapLayout` e `motor.R` precisam listar os parâmetros na mesma ordem. Mudou um, mude o outro e refaça as referências.
- **Subamostras.** O projeto guarda só o resumo, não as linhas. BCa e histograma precisam calcular o que falta antes de descartá-las.
- **Nomes.** Os motores só recebem `c1`, `i1` e `x1`. O nome digitado pelo usuário nunca chega ao R.
- **Itens nos constructos.** O contrato proíbe um indicador em dois constructos. Indicadores repetidos, na ordem superior, exigem expansão interna.
- **Três motores.** Uma análise nova pode existir só no núcleo. A tela precisa dizer qual motor a calculou.

## 5. Versão 1.1

### Fase 0: base

Fazer nesta ordem. Não reescrever estimação, bootstrapping e PLSpredict; as análises novas entram ao lado deles.

**R004 Base de conferência.**
Neste computador já há seminr 2.5.0, NCA 5.0.2, qgraph, bootnet, mgm e lavaan. **Faltam `cSEM` e `seminrExtras`**: instalar do CRAN. Criar `r/testes/gera_golden_extra.R`, que lê os casos atuais e grava as medidas novas em arquivos separados. Assim, as referências existentes não mudam. Gravar também a versão de cada pacote.

**R005 Contrato ampliado.**
Campos opcionais para tipo de estimação (`pls` ou `plsc`), ordem superior e esquema centroide. Grupos e pesos de caso ficam previstos no desenho do contrato, mas só entram no código com quem os usa (R020 e R045). Teste obrigatório: um projeto antigo abre e mantém a mesma chave de resultado.

**R001 Catálogo de análises.**
Pasta nova `frontend/src/analyses/`, com um arquivo por análise. Cada uma declara:

```ts
interface Analysis<O, R> {
  id: string                       // 'nca', 'ipma', 'rede'…
  name(t: T): string
  menu: 'calculate' | 'more' | 'other'
  options: z.ZodType<O>            // valida opções e projeto salvo
  defaults: O
  result: z.ZodType<R>
  issues(input: EngineInput, t: T): string[]       // por que não pode rodar
  run(input: EngineInput, o: O, ctx: RunContext): Promise<R>   // progresso e cancelamento
  sections(r: R, ctx: ReportContext): Section[]    // tela, Excel e HTML
  rcode?(input: EngineInput, o: O): string
  document(r: R, ctx: DocContext): Block[]
}
```

Os resultados ficam em `SavedResult.analyses`, opcional: `Record<id, { key, options, value }>`. A validação do resultado acontece ao carregar a análise; uma análise desconhecida é preservada, não apagada. O código de cada análise é importado sob demanda. O menu Calcular mostra as mais usadas; o resto vai para “Mais análises”. Validar o desenho com R006, a primeira análise real, antes de generalizar.

**R003 Registro e documento ABNT.**
Uma ação genérica `{ kind: 'analysis', id, snap, result }` em `audit/log.ts`, tratada em `steps.ts`, `phrases.ts` e `document/build.ts`. Incluir cancelamento, erro e retomada após recarregar a página.

**R002 Pacotes R sob demanda.**
Pode ser a última da fase 0, porque a versão 1.1 usa o núcleo próprio. Estender `scripts/prepara-webr.mjs` e `vendor/r-wasm/` com grupos de pacotes, versão e SHA-256. Hoje só `seminr` e `jsonlite` são servidos. Cortar dependências que não são usadas: o cSEM trouxe 88 pacotes e levou 110 s. Cada arquivo do Pages pode ter até 25 MB.

### Fase 1: recursos

| Ordem | Item | Como fazer | Conferir com |
|---|---|---|---|
| 1 | R006 SRMR, d_ULS, d_G | Matriz implícita, saturada e estimada, contra a observada. Conferir a convenção da diagonal no código do cSEM | `calculateSRMR`, `calculateDL`, `calculateDG` |
| 2 | R007 Qui-quadrado, NFI, RMS_theta, GoF | Sobre as mesmas matrizes. A tela avisa que o GoF não é recomendado como medida de ajuste | `calculateChiSquare`, `calculateNFI`, `calculateRMSTheta`, `calculateGoF` |
| 3 | R009 PLSc | Corrigir correlações dos constructos reflexivos com rho_A e recalcular caminhos, R² e cargas. Avisar solução inadmissível | seminr `PLSc` e cSEM |
| 4 | R010 Bootstrapping consistente | PLSc em cada subamostra; contar e mostrar as inadmissíveis | seminr, com a mesma semente |
| 5 | R013 Opções do bootstrapping | Mudança de sinal, jackknife, Holm e Bonferroni, histograma guardado em faixas | cSEM; `p.adjust` do R |
| 6 | R012 BCa, viés corrigido, studentizado | BCa usa o jackknife do R013. O studentizado exige bootstrapping dentro do bootstrapping: avisar o tempo | cSEM `infer` |
| 7 | R014 HTMT2 e teste do HTMT | Média geométrica; limite do intervalo contra 0,85, 0,90 e 1 | cSEM `calculateHTMT` |
| 8 | R008 Ajuste exato | Transformar os dados para que o modelo seja verdadeiro, reamostrar e obter HI95 e HI99 | cSEM `testOMF`, aproximado |
| 9 | R015 Centroide e PCA | Novo esquema em `solver.ts` e em `motor.R`, se o seminr tiver equivalente | cSEM e plspm |
| 10 | R011 Ordem superior | Dois estágios, disjunto e incorporado, e indicadores repetidos. Muda desenho, validação, relatório e script R | seminr `higher_composite` e cSEM |
| 11 | R018 LaTeX, CSV, JSON | A partir das mesmas `Section[]` do relatório | Compilar e reabrir |
| 12 | R016 Word | Gerar o `.docx` com `fflate`, já instalado, como se faz no ODT | Abrir no LibreOffice; Marllus confere no Word |
| 13 | R019 Texto APA e ABNT | Frases montadas só com números do relatório | Teste compara frase e tabela |
| 14 | R017 SPSS, Stata, XLS, ODS | Leitores carregados sob demanda, com rótulos e ausentes do usuário | haven e readxl |

**Situação em 24/12/2026: implementada.** Ficaram de fora, por decisão de simplicidade ou por falta de uso: abordagem incorporada e indicadores repetidos (R011), intervalo studentizado (R012), mudança de sinal (R013) e esquema PCA (R015, junto com o PCA do R047). R002 espera a primeira análise que precise de outro pacote R no navegador. O teste de ajuste exato não tem item no menu: aparece como pergunta na seção Ajuste do modelo.

Antes de fechar a 1.1: todos os testes, medida da primeira visita (hoje 0,57 MB) e conferência visual em português, inglês e tela de celular.

### Fase 2 (versão 1.2)

**Situação em 24/12/2026: implementada.** R020 a R032 e R034 prontos. Nada mudou no fluxo de quem já usa a ferramenta:

- sem botão: importância e desempenho, Q² e tamanho da amostra no relatório; CVPAT dentro do PLSpredict; efeito por nível, faixa de Johnson-Neyman e mediação moderada dentro do Bootstrapping, quando há moderação;
- na janela Mais análises: comparar grupos, NCA, comparar modelos e relações em curva, cada uma apresentada pela pergunta que responde;
- a janela Tamanho da amostra calcula ao digitar e serve antes da coleta.

Os scripts R trazem NCA, CVPAT, curvas, importância e desempenho e Johnson-Neyman. O Q² foi conferido com uma segunda implementação própria em R, porque nenhum pacote instalado o calcula.

R033 (indicador de produto, ortogonal e três vias) foi adiado por decisão de Marllus em 25/12/2026: os dois estágios já cobrem o caso comum, e as outras formas acrescentariam opções à tela sem mudar a conclusão da maioria dos usuários.

### Fase 3 (versão 1.3)

**Situação em 25/12/2026: implementada, menos R050.** O menu Calcular não ganhou itens: quase tudo entrou na janela Mais análises, agrupada em pessoas, efeitos, constructos e modelo inteiro, e só aparece o que serve ao modelo atual.

- Sem botão: viés do método comum, confirmação dos compostos, congruência e teste de Hausman (dentro da endogeneidade).
- Na lista “Tipo de estimação”, em “Casos especiais”: OrdPLSc, correlações robustas (postos), GSCA, componentes principais e soma dos itens.
- FIMIX, POS e árvore podem guardar os segmentos como coluna dos dados, para usar em Comparar grupos.

Ficaram de fora, por simplicidade: marcadora do viés do método (R038), MAXVAR, SUMCORR, regressão, Bartlett e MCD (R047 e R048) e o algoritmo fechado (R050).

GSCA e a estimação ordinal não aceitam moderação nem ordem superior, e a robusta não aceita ordem superior: não há referência para conferir. A soma dos itens foi conferida com o seminr nos dois casos. O fsQCA mostra a solução complexa, com as condições centrais tiradas da parcimoniosa; a intermediária não é calculada. O script R da árvore sai comentado, porque as colunas das pessoas não vão para o CSV.

Diferenças de propósito em relação aos pacotes R: o MDL5 do FIMIX usa o fator 5; partidas degeneradas são descartadas; o valor-p da árvore tem correção de Bonferroni. Defeitos encontrados no cSEM 0.6: com constructo formativo antes de um reflexivo, a GSCA troca cargas; as correlações policóricas erram em pares com casas vazias. As referências daqui contornam os dois: a GSCA vem de uma implementação direta em R, igual ao cSEM onde ele acerta, e a policórica vem do lavaan. No seminr 2.5, `summary()` falha com ordem superior somada; o script gerado evita essa função.

### Fase 4 (versão 2.0)

**Situação em 25/12/2026: implementada.** Entraram três cartões e um botão:

- Em Mais análises: “E pelo CB-SEM, o método do AMOS?” e “As perguntas querem dizer o mesmo nos dois grupos?”.
- Em Dados, o botão **Outras análises**, para o que só precisa das colunas: Regressão, e Mediação e moderação. Essas análises ficam guardadas no projeto, podem ser várias, e não dependem do desenho.
- Sem botão: teste da diferença para a mensuração (R057), conferência por SAM e por instrumentos (R058) e moderação por produto de itens (R056) aparecem no relatório do CB-SEM quando cabem.
- A matriz de correlação ou covariância (R062) entra pela importação comum. A ferramenta cria casos fictícios com exatamente aquela matriz e mantém o aviso à vista.

Referências: lavaan 0.7 (ajuste, índices de modificação, invariância, SAM, moderação), MIIVsem 0.5.8 (instrumentos e Sargan), MASS, nnet, sandwich e lmtest (regressões) e `lm` com reamostragem na mesma ordem (mediação e moderação). Os scripts R gerados rodam nos testes e repetem os números.

Ficaram de fora, por simplicidade: diferença do qui-quadrado e teste de Vuong entre dois modelos desenhados pelo usuário (R057; existe só a diferença entre o modelo completo e a mensuração), WLSMV, GLS e ULS, moderação latente por LMS ou QML, SAM com erro-padrão próprio, teste de Brant, e resultado ou mediador de duas categorias na mediação.

### Fase 5 (versão 2.1)

**Situação em 25/12/2026: implementada, menos R075 e R076.**

- Em Dados, o botão **Preparar os dados** (R063, R064 e R066), com um cartão por pergunta: inverter a escala, preencher brancos, escolher casos, trocar valores ou criar faixas, média ou soma, texto das perguntas e escores como colunas. Colunas novas não mudam os resultados; os casos deixados de fora podem voltar; cada preparo entra no registro e no documento.
- Em Outras análises, **Exame dos dados** (R065 e R064): ausentes, teste de Little, Mardia, Shapiro-Wilk, Mahalanobis e respostas iguais em tudo.
- Em Exportar, **Figura para revista** (R067) e **Pacote de replicação** (R072). Em Editar, **Modelo em texto** (R068) e **Comparar versões** (R070 e R071, na mesma janela). No Relatório, **Lista para revisores** (R073), barras das cargas e dos intervalos (R069).
- A ferramenta abre sem internet depois da primeira visita e pode ser instalada (R074). O R do navegador só fica guardado se for usado.

Referências: naniar (Little), psych (Mardia, com a covariância de divisor n), norm (EM) e a base do R.

Ficaram de fora, por simplicidade: imputação por KNN e múltipla (R064), resíduos como coluna (R066), cores livres e formas no desenho (R067) e gráficos 3D (R069). R075 (instaladores) depende da assinatura paga. R076 (espanhol) fica para depois das fases 6 e 7, com os textos prontos.

### Fase 6 (versão 2.2)

**Situação em 25/12/2026: implementada (R077 a R084).**

- A janela **Outras análises** passou a ter quatro grupos de perguntas, com 13 análises novas: confiabilidade de uma escala, análise fatorial, comparar médias, antes e depois, tabela cruzada, discriminante, correlação, correlação canônica, concordância, curva ROC, tempo até acontecer, série no tempo e meta-análise.
- O teste certo sai dos dados: dois grupos levam ao teste t, três ou mais à análise de variância, e controles à ANCOVA. O teste por ordem, o fator de Bayes e o tamanho do efeito aparecem juntos, sem opção a marcar.
- A regressão linear ganhou a importância relativa de cada variável e o fator de Bayes do conjunto.
- **Tamanho da amostra** calcula também para dois grupos, antes e depois, três grupos ou mais, correlação e regressão.
- Tudo no núcleo próprio. Nada depende de baixar pacotes R.

Referências: base do R, car, BayesFactor, psych, ppcor, irr, metafor, pROC, survival, MASS, relaimpo e pwr. O RMSR é igual ao do psych com os dados brutos; quando o psych recebe só a matriz de correlação, o valor dele sai menor por raiz de dois.

Ficaram de fora, por simplicidade: ANOVA bayesiana com mais de um fator, ARIMA, fatores de Bayes por variável na regressão e moderadores na meta-análise.

Corrigido também um erro que vinha da versão 1.0: ao importar dados com o campo de códigos de ausente vazio, o zero virava resposta em branco.

### Fase 7 (versão 3.0)

**Situação em 25/12/2026: em andamento. Implementados: R085, R086, R087, R088, R089, R090, R091, R092, R093 e R094. R095 e R096 em parte.**

- **Quais perguntas puxam as outras?** Rede de correlações parciais (EBICglasso) ou, quando todas as respostas têm dois valores, modelo de Ising. O relatório traz o desenho, a força e a influência esperada, a estabilidade (CS), as comunidades comparadas com os constructos do modelo, a previsibilidade e a precisão de cada ligação.
- **A rede é diferente entre dois grupos?** As duas redes no mesmo desenho e o teste por permutação.
- Exemplo novo: **Personalidade em 25 perguntas**, com os dados `bfi` do pacote psych (GPL 2 ou superior, compatível com a licença desta ferramenta).
- Conferido com qgraph, glasso, igraph, IsingFit, bootnet e NetworkComparisonTest. Os números iguais por definição batem a 1e-6 (Ising, 2e-3; policórica, 1e-3); os que dependem de sorteio, dentro do erro de sorteio.
- **Com quantas pessoas o meu modelo funciona?** Simulação de Monte Carlo a partir do modelo estimado: poder, viés e cobertura em vários tamanhos de amostra. Dá para enfraquecer os caminhos, porque o poder calculado com o efeito observado é otimista. Não enfraquece modelos com moderação, ordem superior ou PLS consistente.
- **A turma, a equipe ou a loja pesa no resultado?** Regressão multinível por máxima verossimilhança restrita, com graus de liberdade de Satterthwaite, conferida com lme4 e lmerTest (desvio a 1e-8, coeficientes a 1e-5, graus de liberdade e valores-p a 2e-3). A versão logística ficou de fora.
- **As pessoas vêm de turmas, equipes ou lojas. Isso muda os caminhos?** PLS-SEM em dois passos: escores do PLS e regressão multinível em cada equação, conferido com seminr e lme4. O pacote plssem não está instalado, então não houve comparação direta com ele.
- **Como cada pessoa muda, e por quê?** Curva de crescimento, reta ou curva, com características que explicam a mudança.
- **O que vem antes?** Painel cruzado. Com três momentos ou mais, separa o nível estável de cada pessoa (intercepto aleatório) e mostra o painel clássico ao lado.
- **As perguntas querem dizer o mesmo em todos os momentos?** Invariância no tempo em quatro passos, para até quatro momentos, e a mudança da média do conceito.
- As três análises foram conferidas com o lavaan (estimador MLR): coeficientes e erros-padrão a 1e-5. Só entram pessoas com todos os momentos; não há máxima verossimilhança com dados ausentes.
- **Existem tipos diferentes de pessoas?** Uma entrada só: com números, perfis latentes; com categorias, classes latentes. Escolhe de um a seis tipos pelo BIC, com várias partidas, e o tipo de cada pessoa vira coluna com um clique. Conferido com mclust e poLCA.
- **Cada pergunta separa bem as pessoas?** Teoria de resposta ao item: modelo logístico (duas respostas) e de resposta graduada (várias), com um teste que decide se a discriminação é uma só. Conferido com o ltm. Ficaram de fora o parâmetro de acerto ao acaso (3PL), o crédito parcial e a TRI com mais de um traço.
- **As perguntas funcionam igual em todos os grupos?** Regressão logística ou ordinal com purificação (a pergunta que mais muda sai da pontuação, uma por vez) e, com três grupos ou mais, médias alinhadas. Conferido com glm, polr e sirt. A invariância já existente ganhou o dMACS, sem botão novo. Ficaram de fora a MNLFA e o SEM local.
- **Importa se duas medidas combinam?** Superfície de resposta por regressão polinomial, no lugar de subtrair uma medida da outra. Conferida com lm e com o pacote RSA. O gráfico mostra duas linhas (iguais e afastadas), e não a superfície em 3D.
- **Em uma dupla, uma pessoa influencia a outra?** Modelo ator-parceiro, com papéis diferentes ou trocáveis, conferido com o lavaan.
- **Hipótese ordenada:** opção em Comparar médias, com o teste F-barra conferido com o restriktor.
- **Que mudança melhoraria o modelo:** dentro de Comparar modelos, a busca testa uma seta a mais ou a menos por vez, pelo BIC, e lista as setas que poderiam ser invertidas sem mudar o ajuste. Funciona mesmo sem modelo rival, sempre com o aviso de que é exploratória.
- **Modelo mais enxuto (R095, em parte):** o CB-SEM mostra que setas se sustentam sob lasso adaptativo. Conferido por minimização direta da mesma função sobre a verossimilhança do lavaan; o pacote regsem não convergiu neste exemplo. A síntese de modelos de vários estudos ficou de fora: o metaSEM não pôde ser usado como referência.
- **SEM bayesiano e árvores de SEM (R096, em parte):** só como trechos do script para o R instalado, comentados e com o aviso de que não foram conferidos. Modelos de gêmeos ficaram de fora.
- **SEM por partes:** a análise de pessoas dentro de grupos agora testa se falta alguma seta (separação dirigida), sem botão novo.
- **Participar fez diferença, comparando pessoas parecidas?** Pareamento 1 para 1 pelo escore de propensão, equilíbrio antes e depois, e sensibilidade a algo não medido. Conferido com MatchIt, sandwich e sensemakr a 1e-6, inclusive par a par. Quando há empates na chance de participar, os pares podem diferir dos do MatchIt, porque a escolha entre iguais é arbitrária.
- **Quem participou mudou mais que os outros?** Diferenças em diferenças com vários momentos e teste de tendência anterior, conferido com fixest e sandwich a 1e-6. Adoção em datas diferentes ficou de fora: o pacote `did` não está disponível para conferência.
- A janela **Outras análises** agora mostra primeiro os temas, com busca, em vez de todos os cartões de uma vez.
- Das redes, ficaram de fora: redes mistas, com categorias e números juntos (`mgm`), e a rede dos escores dos constructos.

Corrigido também um erro da versão 2.2, que não foi publicada: na análise fatorial, a análise paralela perdia uma linha a cada 50 embaralhamentos quando o navegador dividia o trabalho. Um teste agora divide o trabalho em blocos, como o navegador, em todas as análises de dados.

## 6. NCA (R026, fase 2)

Núcleo próprio, sem o pacote R na página: ele tem 87 dependências, e o teste no navegador não terminou em 2 minutos.

1. Entrada: escores dos constructos, com opção de escala de 0 a 100.
2. **CE-FDH:** escada do maior Y visto até cada X, com os casos em ordem de X. Tratar empates em X.
3. **CR-FDH:** reta de mínimos quadrados pelos cantos superiores esquerdos da escada.
4. **Efeito:** `d` = área acima do teto dividida por `(Xmax − Xmin) × (Ymax − Ymin)`.
5. **Valor-p:** permutação de Y, 10.000 vezes por padrão, nos Web Workers e com semente. Conferir no pacote como empates e o próprio valor observado entram na conta.
6. **Gargalos:** X mínimo para cada nível de Y, de 0% a 100%, com “não necessário” quando couber.
7. Tela: dispersão com os dois tetos, efeitos, gargalos e os casos que definem o teto.

A leitura combina `d ≥ 0,1`, `p < 0,05` e apoio teórico. Criar referências com `nca_analysis` no R local e comparar também com `assess_nca`. O cIPMA (R025) depende deste item e do IPMA (R024).

## 7. Prioridade nos métodos avançados: redes psicológicas (R089)

Marllus tem interesse particular neste método. Ele é **o primeiro item da fase 7**. Depende só do catálogo de análises (R001), então pode ser antecipado se Marllus pedir.

### Entregas

| Etapa | O que entra | Conferir com |
|---|---|---|
| A. Estimação | Rede de correlações parciais regularizada (EBICglasso), com `gamma` ajustável e padrão 0,5. Correlação de Pearson ou Spearman | `qgraph::EBICglasso` |
| B. Desenho | Rede com espessura e cor por peso, posição estável, cores por constructo, exportação em SVG e PNG | Conferência visual |
| C. Centralidade | Força e influência esperada em destaque. Proximidade e intermediação como opção, com aviso de instabilidade | `qgraph::centrality_auto` e `networktools` |
| D. Precisão | Bootstrapping dos pesos, diferença entre arestas e coeficiente CS, com retirada de casos | `bootnet` |
| E. Comunidades | Análise gráfica exploratória (EGA), comparada com os constructos do modelo PLS | `EGAnet` |
| F. Grupos | Teste de comparação de redes por permutação: estrutura, força global e arestas | `NetworkComparisonTest` |
| G. Outros dados | Policórica para itens ordinais, Ising para binários, redes mistas e previsibilidade | `qgraph`, `IsingFit` e `mgm` |

As etapas A a D formam a primeira entrega útil. E, F e G vêm depois, nessa ordem.

### Decisões técnicas

- **Núcleo próprio para A a D.** O bootstrapping repete a estimação milhares de vezes e precisa dos Web Workers. O glasso é um problema convexo, com solução única para cada penalidade; por isso dá para conferir com o R.
- **Tolerância.** O glasso é iterativo. Usar critério de parada estrito nos dois lados e fixar a tolerância a partir da diferença medida, sem supor 1e-7. Conferir também a penalidade escolhida e quais arestas são zero.
- **Aviso de rede densa.** O `qgraph` avisa quando a penalidade escolhida é baixa. Mostrar o mesmo aviso e oferecer a opção de limiar.
- **E a G:** decidir entre núcleo e R no navegador ao chegar lá. No repositório para navegador existem `qgraph` 1.10.1 (77 dependências), `bootnet` 1.9.1 (113), `EGAnet` 2.4.1 (147), `NetworkComparisonTest` 2.2.4 (87), `mgm` 1.2-15 (85) e `IsingFit` 0.4 (85). Nenhum foi executado no navegador. O peso recomenda núcleo próprio.
- **Neste computador** faltam `EGAnet` e `NetworkComparisonTest`; os demais usados na conferência estão instalados.
- **Base de exemplo:** os 25 itens de personalidade `psych::bfi`, com 2.436 casos completos. Verificar a licença antes de incluir na ferramenta.
- **Entrada:** por padrão, os indicadores; opção de usar os escores dos constructos. A análise precisa funcionar também sem um modelo PLS desenhado, só com os dados importados. O contrato de `Analysis` do R001 deve permitir isso desde o início.

### Leitura que a tela deve ensinar

- Aresta é associação condicional, não causa.
- Aresta ausente na rede regularizada não prova independência.
- O coeficiente CS não deve ficar abaixo de 0,25 e, de preferência, deve passar de 0,5 (Epskamp, Borsboom e Fried, 2018).
- Rede e PLS-SEM respondem a perguntas diferentes: a rede não supõe constructo por trás dos itens.

Fontes a conferir no original antes de citar: Epskamp e Fried (2018), Epskamp, Borsboom e Fried (2018), Golino e Epskamp (2017), van Borkulo et al. (2022), Haslbeck e Waldorp (2018).

## 8. Fases seguintes

| Fase | Versão | Itens | Ordem sugerida |
|---|---|---|---|
| 2. Grupos, predição e relações | 1.2 | R020 a R034 | R020, R021, R022, R023; R024, R026, R025; R027 a R034 |
| 3. Robustez e segmentação | 1.3 | R035 a R051 | R035, R036, R037; R041, R042; os demais. R050 por último |
| 4. CB-SEM, regressão, PROCESS | 2.0 | R052 a R062 | R052 abre os outros de CB-SEM; R059 abre R061 |
| 5. Dados, aparência e uso | 2.1 | R063 a R076 | R065 a R074; instaladores por último |
| 6. Estatística geral | 2.2 | R077 a R084 | Menu à parte, “Outras análises” |
| 7. Modelos avançados | 3.0 | R085 a R096 | **R089 primeiro**; depois R085, R087 e os demais |
| 8. Pesquisa e colaboração | a decidir | R097 a R102 | Não iniciar sem decisão de Marllus |

Detalhes de cada item: `recursos.py` ou a planilha. Depois de tudo pronto, escrever os roteiros e gravar os vídeos das telas novas e das que mudaram.

### O que já foi testado no navegador

`cSEM`, `seminrExtras` e `lavaan` instalaram e calcularam no webR, com R 4.6.0. O `NCA` não terminou no tempo dado. `blavaan` e `OpenMx` não existem no repositório para navegador. Os demais pacotes não foram executados.

## 9. Decisões de Marllus

1. **Itens com servidor** (R097 a R100): contrariam “os dados não saem do computador”, têm custo e envolvem a LGPD. Recomendação: deixar para depois.
2. **Instaladores** (R075): a assinatura digital é paga. Recomendação: começar pela instalação do navegador (R074).
3. **Conferência com o SmartPLS:** usar o teste de 30 dias perto do fim da fase 3.
