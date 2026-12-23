# PLS-SEM Web: diagnóstico e proposta de reescrita para a versão 1.0

**Autor:** Marllus Lustosa
**Data:** 23/12/2026
**Base analisada:** branch `bug/BUG-01-path-key-spacing` (commit `e5e13fe`)

Cada achado traz a origem: **[E]** foi executado nesta análise; **[C]** foi lido no código, sem execução.

---

## 1. Resumo

A aplicação atual é uma prova de conceito, não uma versão a ser corrigida até o lançamento. Ela estima um modelo fixo do conjunto `mobi`, não importa dados, não permite definir indicadores e não mostra a avaliação do modelo de mensuração, que é o primeiro passo do roteiro do livro. Dos dois modos, o Backend não funciona no navegador, e no WebR só a estimação concluiu nos testes.

A ideia central, porém, é viável, e melhor do que se supunha. Os testes desta análise mostraram que:

- o `seminr` roda no navegador sem as dependências: 1 pacote em vez de 74, e cerca de 25 MB transferidos no total em vez de 82 MB;
- os resultados são idênticos aos do R nativo e batem com os números publicados no livro do Hair;
- 10.000 subamostras de bootstrap levam de 7 a 16 s no navegador com um núcleo de cálculo próprio, contra cerca de 100 minutos se o laço rodar em webR.

**Recomendação:** reescrever a interface e a camada de cálculo, mantendo o `seminr` como referência estatística. Do código atual, aproveita-se o conhecimento, não os arquivos.

---

## 2. O que está implementado de fato

| Funcionalidade | Status no SPEC | Situação verificada |
|---|---|---|
| Adicionar, conectar e limpar constructos | Implementado | Funciona. Não há indicadores, renomear, desfazer nem salvar. **[C]** |
| Estimação no modo WebR | Implementado | Funciona com o `seminr` real, só para os 6 constructos previstos no código. Ficou pronta 60 s após abrir o modo, com 79 requisições e 82 MB. **[E]** |
| Estimação no modo Backend | Implementado | **Não funciona no navegador.** A API responde 405 à verificação CORS. **[E]** |
| Coeficientes β nas setas | Corrigido (BUG-01) | Funciona no WebR **[E]**. No Backend, o erro de CORS impede que o resultado chegue. |
| Bootstrap no WebR | Implementado | Não terminou em 150 s com 100 subamostras (ver 3.1). **[E]** |
| Bootstrap no Backend | Implementado | A API calcula quando chamada fora do navegador. **[E]** |
| PLSpredict no WebR | Bug menor (`undefined`) | **Quebra sempre:** `ReferenceError: kFolds is not defined`. **[E]** |
| PLSpredict no Backend | Implementado | Responde, mas a tabela por constructo está errada (ver 3.1). **[E]** |
| Menus File, Edit, Calculate, View, Help | "menu fake" | Decorativos, sem ação. **[C]** |
| Projeto de exemplo | ECSI (`mobi`) | Não é o exemplo principal do livro. O livro usa reputação corporativa. |

---

## 3. Problemas encontrados

### 3.1 Críticos: resultado errado ou função inoperante

1. **O Backend ignora o modelo desenhado.** `POST /run-analysis` não lê o corpo da requisição (`backend/api.R:27`). Ao enviar `Foo → Bar`, a API devolveu os 12 coeficientes do modelo ECSI fixo. **[E]** Em uma ferramenta de pesquisa, este é o defeito mais grave: o usuário publicaria números de outro modelo. **É uma regressão:** a versão anterior, em `api.R.backup`, montava o modelo a partir do desenho. Seu trecho até a linha 271 foi executado e devolveu só o caminho desenhado. **[E]** O arquivo inteiro não carrega, por erro de sintaxe na parte do PLSpredict (linha 444), e o envio de CSV falha com o plumber atual. **[E]**
2. **O WebR pode exibir dados inventados.** Se o `seminr` não carregar, o código gera um `mobi` sintético com `rnorm` e troca o PLS por regressões simples de médias (`frontend/src/AppWebR.jsx:141-267`). O aviso é uma linha discreta na lateral. **[C]** Deve ser removido: sem motor, a aplicação deve mostrar erro.
3. **CORS ausente.** O filtro existe em `api.R.backup:12`, mas não está em `api.R`. É uma regressão. **[E]** O arquivo da sprint registra o modo Backend como aprovado em teste manual em 16/03/2026 (TASK-04 e TASK-06); o `api.R` atual, com o plumber do CRAN, responde 405.
4. **PLSpredict por constructo com valores errados.** O `seminr` 2.5.0 devolve `construct_error`; o código procura `construct_level_metrics`, que não existe, e cai em um cálculo substituto que tira a média dos erros dos *indicadores*. Para Satisfaction, exibe MSE de 1,328 com o rótulo `CUSA`; o valor correto é 0,316. **[E]**
5. **PLSpredict no WebR usa variáveis inexistentes** (`kFolds` e `plsPredictReps`, linhas 952, 974 e 1079). **[E]** Mesmo corrigido, a tabela de indicadores ficaria toda em "N/A", porque lê `PLS_in_RMSE` enquanto o R devolve `PLS.in_sample.RMSE`. **[C]**
6. **Bootstrap do `seminr` não roda em WASM sem adaptação.** `bootstrap_model()` e `predict_pls()` criam um cluster por sockets. No navegador, a criação do cluster falha em 0,2 s (`creation of server socket failed`). **[E]** O aplicativo então passa para um laço manual, uma subamostra por vez (`safe_bootstrap`). **[C]** Esse laço não terminou 100 subamostras em 150 s, com outros testes em execução na mesma máquina. **[E]** O livro recomenda 10.000.

### 3.2 Importantes: arquitetura e segurança

- **Duas aplicações paralelas.** `App.jsx` (934 linhas) e `AppWebR.jsx` (1.880) repetem interface e lógica e já divergiram: 7 constructos em um modo, 6 no outro. A interface promete resultados idênticos com a mesma semente, o que é impossível nessas condições. **[C]**
- **Nome de constructo vira código R.** Os nomes são colados no texto do script (`AppWebR.jsx:367-372`). Aspas no nome quebram ou executam código. **[C]**
- **API aberta à rede.** `start_api.R` escuta em `0.0.0.0`, sem autenticação, e guarda o último modelo em variável global compartilhada entre usuários. **[C]**
- **webR sem versão fixa.** O cliente é 0.5.8, mas o R vem de `webr.r-wasm.org/latest/`, que hoje entrega uma versão de desenvolvimento (`0.6.2-dev`). O aplicativo pode mudar de resultado ou parar sem nenhuma alteração no repositório. **[E]**
- **Porta 8000 fixa no código.** Nesta máquina ela já está ocupada por outro serviço. **[E]**

### 3.3 Manutenção

- Nenhum teste automatizado; o lint acusa 8 erros, e 4 deles são o defeito do PLSpredict. **[E]**
- O CI usa Node 18; o Vite instalado exige `^20.19.0 || >=22.12.0`. **[E]**
- `docs/` está fora do Git, por causa da regra `*.md` no `.gitignore`. SPEC e backlog só existem nesta máquina. **[E]**
- O README declara licença MIT, sem arquivo `LICENSE` (ver seção 10).
- Há arquivos `.backup` e três pontos de entrada sem uso no repositório.
- O GitHub não registra nenhuma execução do workflow de deploy, embora ele conste como ativo. **[E]**

---

## 4. O que falta para uma versão robusta

| Área | Falta hoje |
|---|---|
| **Dados** | Importar CSV (inclusive `;` e vírgula decimal) e XLSX; código de valor ausente (ex.: -99); visualização; estatísticas descritivas; tipo de escala |
| **Modelo de mensuração** | Atribuir indicadores; reflexivo e formativo; Modo A e Modo B; item único |
| **Editor** | Renomear, excluir, desfazer, copiar, alinhar, notas, vários modelos por projeto |
| **Avaliação da mensuração** | Cargas, pesos, alfa, ρA, ρC, AVE, HTMT, Fornell-Larcker, cargas cruzadas, VIF |
| **Avaliação estrutural** | R² ajustado, f², efeitos indiretos e totais, mediação |
| **Bootstrap** | Pesos, cargas, HTMT e efeitos totais; valor-p; uma ou duas caudas; progresso e cancelamento |
| **Projeto** | Salvar, abrir, salvamento automático |
| **Saída** | Excel, HTML, figura em SVG/PNG, script R |
| **Ajuda** | Tutorial, dicas em contexto, vídeos, critérios de interpretação |
| **Confiança** | Testes contra valores publicados, versões fixas |

---

## 5. Viabilidade: o que foi medido

Máquina de teste: 4 núcleos, com outros processos em execução. Modelo: reputação corporativa estendido (8 constructos, 31 indicadores, n = 344).

| Medição | Resultado |
|---|---|
| Dependências do `seminr` em WASM | 74 pacotes, 67 MB. Só são usadas em gráficos (DiagrammeR) e CB-SEM (lavaan) |
| `seminr` carregado sozinho | Funciona: 1 pacote, 1,46 MB |
| Transferência total, app atual e pilha proposta | 82 MB e cerca de 25 MB (sem compressão) |
| Tempo até o R ficar pronto, app atual | cerca de 60 s, pela internet |
| Tempo até o R ficar pronto, pilha proposta | 4,7 s, servida localmente; pela internet depende da conexão, portanto não é comparável à linha anterior |
| Diferença entre webR e R nativo | nenhuma até a 10ª casa decimal nas somas comparadas (estimação e PLSpredict) |
| Bootstrap em webR | cerca de 0,6 s por subamostra; 10.000 levariam perto de 100 min |
| Bootstrap em R nativo, 1 núcleo | cerca de 0,05 s por subamostra; 10.000 levariam perto de 9 min |
| Bootstrap no núcleo próprio em JavaScript | **10.000 em 13 a 16 s (1 worker) e 7 s (4 workers)** |
| Diferença entre o núcleo próprio e o `seminr` | máximo de 7 × 10⁻¹⁵ em 60 subamostras (coeficientes, pesos, cargas e HTMT) |
| PLSpredict do `seminr` em webR, 10 folds × 1 repetição | 17 a 25 s |
| PLSpredict em webR, 10 × 10 (padrão do app) | 3 a 4 min, por extrapolação: cada repetição refaz todos os folds |

O núcleo próprio reproduz o gerador de números aleatórios do R. Por isso, a mesma semente gera as mesmas subamostras no navegador e no R, com qualquer número de workers. O protótipo está em `docs/spike-v1/` e pode ser reexecutado:

```bash
cd docs/spike-v1 && Rscript export.R && node compara.mjs
```

O PLSpredict em webR só funcionou com `shim.R`, que troca o cluster do pacote `parallel` por execução sequencial, sem alterar o cálculo. Essa adaptação fará parte do motor.

**Limites do que foi medido:** o núcleo cobre Modos A e B com ponderação por caminhos. Moderação, constructos de ordem superior e PLSc ainda não foram testados nele. Os testes foram feitos no Chromium; Firefox e Safari ficam para a fase 1.

---

## 6. Proposta de produto

### 6.1 Princípios

1. **Quem sabe usar SmartPLS sabe usar esta ferramenta.** Mesmos gestos, mesmos nomes, mesma ordem de relatório.
2. **O R não aparece, a menos que seja pedido.**
3. **Abriu, funciona.** Sem instalação, sem cadastro; os dados não saem do computador.
4. **Todo número tem explicação.** Valor, critério, referência e o que fazer se não atender.
5. **Nunca mostrar resultado que não veio do modelo desenhado.**

### 6.2 Tela principal

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Arquivo  Editar  Calcular  Exibir  Ajuda        [▶ Vídeos]   Motor: Navegador│
├──────────────────────────────────────────────────────────────────────────────┤
│ ↖ Selecionar  ◯ Constructo  ↗ Conectar  ✎ Nota │ ↶ ↷ │ ⚙ Calcular ▾          │
├───────────────┬──────────────────────────────────────────────┬───────────────┤
│ PROJETO       │  [comp_1]─┐                                  │ PROPRIEDADES  │
│ ▾ Reputação   │  [comp_2]─(  COMP  )──0,162──▶(  CUSA  )     │ COMP          │
│   • Simples   │  [comp_3]─┘       ╲          ( R² 0,295)     │ ◉ Reflexivo   │
│   • Estendido │                    ╲0,009       │0,504       │ ○ Formativo   │
│   ▤ Dados     │                     ╲           ▼            │ Peso: Auto ▾  │
│───────────────│  [like_1]─┐          ╲───▶(  CUSL  )         │               │
│ INDICADORES 🔍│  [like_2]─(  LIKE  )──0,342─▶( R² 0,562)     │ Indicadores   │
│ ☐ csor_1      │  [like_3]─┘                                  │ comp_1  0,858 │
│ ☑ qual_1      │                                              │ comp_2  0,798 │
│ ☑ qual_2      │  Mostrar: Coeficientes ▾   Constructo: R² ▾  │ comp_3  0,818 │
├───────────────┴──────────────────────────────────────────────┴───────────────┤
│ Passo 2 de 4: arraste indicadores para a tela.            [Como fazer] [▶ 1min]│
└──────────────────────────────────────────────────────────────────────────────┘
```

Convenções visuais da área: constructo em elipse, indicador em retângulo, seta para fora no reflexivo e para dentro no formativo. As cores e os ícones devem ser próprios, sem copiar os do SmartPLS.

### 6.3 Inserção do modelo teórico

| Ação | No SmartPLS | Hoje | Proposta v1 |
|---|---|---|---|
| Criar constructo com indicadores | Arrastar indicadores para a tela e nomear | Digitar só o nome | Igual ao SmartPLS, com nome sugerido pelo prefixo (`comp_1..3` vira `COMP`) |
| Criar todos de uma vez | Não encontrado nos tutoriais consultados | Não há | **"Montar a partir dos dados"**: agrupa por prefixo e o usuário confirma |
| Ligar constructos | Ferramenta Conectar, clicar e arrastar | Arrastar de um ponto pequeno na borda | Conectar (tecla `C`) ou arrastar da borda do constructo |
| Inverter reflexivo/formativo | Botão direito, *Invert measurement model* | Não há | Igual, mais o painel lateral |
| Configurar o constructo | Duplo clique | Não há | Igual |
| Alinhar | Menu Alinhar | Não há | Menu Alinhar, guias magnéticas e "Organizar automaticamente" |
| Digitar o modelo | Não encontrado nos tutoriais consultados | Não há | **Tabela de hipóteses** (`H1: COMP → CUSA`) sincronizada com o desenho |
| Corrigir erro | Desfazer | Só limpar tudo | Desfazer e refazer ilimitados; salvamento automático |

**Correspondência estatística.** "Reflexivo" na interface equivale a `composite()` com Modo A, e "Formativo", a `composite()` com Modo B. É o padrão do livro e do SmartPLS, e foi o usado nas comparações deste relatório. A função `reflective()` do `seminr` aciona o PLSc, que corrige os coeficientes; ela só será usada se o usuário escolher PLSc.

A validação acontece durante o desenho e em linguagem comum: "CUSL não tem indicadores", "este caminho cria um ciclo", "constructo solto". O botão Calcular explica por que está desabilitado.

### 6.4 Resultados

O cálculo principal leva milissegundos no núcleo próprio. Assim, os coeficientes podem aparecer no desenho antes mesmo de o R terminar de carregar em segundo plano. O relatório segue a árvore que o usuário já conhece:

- **Resultados finais:** coeficientes de caminho, efeitos indiretos e totais, cargas externas, pesos externos.
- **Critérios de qualidade:** R², f², confiabilidade e validade, validade discriminante (HTMT primeiro), VIF.
- **Bootstrap:** amostra original (O), média (M), desvio-padrão, estatística t, valor-p, intervalo de confiança.
- **PLSpredict:** RMSE e MAE contra o modelo linear e Q²predict, que o motor precisa calcular, pois o resumo do `seminr` 2.5.0 não o traz.

Cada célula recebe um sinal (atende, atenção, não atende), sempre com texto além da cor, e o critério com a citação. Exportação em Excel, HTML e tabela pronta para artigo.

**Atenção ao valor-p.** O `seminr` calcula um valor-p por proporção das subamostras, diferente do valor-p derivado de t que aparece nas tabelas do livro. A proposta é mostrar o derivado de t como principal e identificar os dois.

### 6.5 Ajuda e vídeos

- **Tela inicial** com três portas: "Abrir exemplo do livro", "Importar meus dados" e "Fazer o tutorial guiado".
- **Tutorial guiado** dentro da própria interface, com o modelo simples do livro.
- **Barra de passos** no rodapé: dados, modelo, calcular, interpretar.
- **Botão ▶ em cada tela**, ligado a um arquivo `videos.json` (tela, título, endereço, duração). Enquanto não houver vídeo, o botão abre o passo a passo escrito com a etiqueta "vídeo em breve". Publicar um vídeo novo exige editar só esse arquivo.
- **"Vindo do SmartPLS?"**: uma página que associa cada comando ao equivalente.

Os cabeçalhos COOP/COEP atuais bloqueariam vídeos incorporados do YouTube. O teste confirmou que o webR funciona sem eles, pelo canal `PostMessage`, e a proposta é removê-los. A contrapartida é que cancelar um cálculo em R exige reiniciar o motor, em cerca de 5 s.

### 6.6 Exemplos

O exemplo principal passa a ser o **modelo de reputação corporativa** do livro do Hair, com `CUSA` (satisfação) e `CUSL` (lealdade). No aplicativo atual, `CUSA` aparece apenas como prefixo dos indicadores do `mobi`, que é outro modelo.

| Exemplo | Dados | Uso |
|---|---|---|
| 1. Reputação corporativa, simples | `corp_rep_data`, n = 344 | Capítulos 2 a 4; tutorial inicial |
| 2. Reputação corporativa, estendido | `corp_rep_data` | Capítulos 5 em diante; formativos |
| 3. Influenciadores | `influencer_data`, n = 222 | Prática adicional |
| 4. ECSI, telefonia móvel | `mobi`, n = 250 | Continuidade com a versão atual |

Os quatro conjuntos já vêm no `seminr`.

### 6.7 R como opção complementar

Fica em **Ferramentas → R**, fora do caminho principal:

1. **Ver código R:** script `seminr` equivalente ao desenho, para copiar, baixar e anexar ao artigo.
2. **Console R:** o usuário executa o próprio código com os objetos `dados` e `modelo` disponíveis.
3. **Trazer modelo do R:** se o script criar um modelo `seminr`, ele é desenhado na tela.
4. **Motor R local:** ver 7.3.

---

## 7. Proposta de arquitetura

### 7.1 Uma interface, um contrato, três executores

```
                    Interface única (React)
                             │
              Especificação do modelo em JSON validado
                             │
        ┌────────────────────┼─────────────────────┐
        ▼                    ▼                     ▼
  Núcleo rápido          R no navegador        R local (opcional)
  TypeScript, Workers    webR + seminr         mesmo motor.R
  estimação, bootstrap   relatório completo,   métodos pesados,
                         PLSpredict, console   scripts próprios
        └────────────────────┼─────────────────────┘
                             ▼
                   Resultado em JSON validado
```

O arquivo `motor.R` é **o mesmo** no navegador e no R local: recebe JSON e devolve JSON. Os nomes digitados pelo usuário são dados, nunca código. Isso elimina a divergência entre modos e a injeção de código.

O `seminr` continua sendo a autoridade estatística. A cada alteração, testes automáticos comparam o núcleo rápido com ele. O usuário também pode pedir "Conferir com seminr", que refaz a estimação pelos dois caminhos.

### 7.2 Tecnologias

| Camada | Hoje | Proposta | Motivo |
|---|---|---|---|
| Editor do modelo | `reactflow` 11 | `@xyflow/react` 13 com nós próprios | Sucessor direto, licença MIT; atualização por nó, útil ao arrastar constructos com indicadores |
| Linguagem | JavaScript | TypeScript | Evita erros como `kFolds is not defined` antes de rodar |
| Estado | 14 e 20 `useState` nas duas telas | Zustand com `zundo` | Desfazer/refazer e um único modelo de dados |
| Validação | Nenhuma | Zod | Contrato único entre interface e motores |
| Organização automática | Nenhuma | `elkjs` | Layout de grafos em camadas |
| Dados | Nenhum | Papa Parse, `read-excel-file`, TanStack Table | Importação e visualização |
| Armazenamento | Nenhum | IndexedDB (Dexie) e arquivo `.plsweb` | Projeto no computador do usuário |
| R no navegador | webR `latest` pela internet | webR 0.6.1 fixo e hospedado junto | Reprodutível; permite uso sem internet |
| Testes | Nenhum | Vitest, testthat, Playwright | Cálculo, motor e fluxo completo |

O `tldraw` foi descartado como base do editor porque sua licença não é livre. Um editor em SVG feito do zero daria mais trabalho sem ganho visível: um modelo PLS típico tem menos de 100 elementos.

### 7.3 R local à escolha do usuário

Um pequeno pacote R próprio, `plsweb`, com um comando:

```r
plsweb::abrir()
```

Ele serve a interface e a API no mesmo endereço, em `127.0.0.1`, com porta livre escolhida na hora e chave de sessão. Isso resolve de uma vez o CORS, a porta ocupada e a exposição à rede. Em **Motor: Navegador ▾**, o usuário escolhe "R local" e recebe o comando para copiar.

**Quando o R local compensa:** scripts próprios, CB-SEM, métodos ainda fora do núcleo rápido e bases grandes. Para o bootstrap comum, o navegador com o núcleo próprio é mais rápido que o R local.

---

## 8. Escopo da versão 1.0

| Grupo | Conteúdo |
|---|---|
| **Entra na 1.0** | Importação de dados; editor completo; Modos A e B e item único; ponderação por caminhos e fatorial; toda a avaliação da seção 6.4; mediação; moderação (dois estágios); bootstrap percentil; PLSpredict; exportação; quatro exemplos; tutorial; código R; R local |
| **1.x, já existe no `seminr`** | PLSc, constructos de ordem superior, efeito quadrático, análise multigrupo, CB-SEM e CFA |
| **1.x, já existe no `seminrExtras`** | IPMA e cIPMA, NCA, CVPAT, FIMIX, PLS-POS, CTA-PLS, coeficiente de congruência |
| **Não encontrado em nenhum dos dois** | MICOM, permutação, cópula gaussiana, SRMR, intervalo corrigido por viés, GSCA, PROCESS |

A última linha foi verificada pelos nomes das funções exportadas do `seminr` 2.5.0 e do `seminrExtras` 1.0.4. O MICOM merece atenção: a literatura o trata como pré-requisito da análise multigrupo, então os dois devem ser lançados juntos.

O `seminr` 2.6.0 saiu no CRAN em 13/10/2026 e corrige a predição de modelos PLSc; o repositório WASM ainda oferece a 2.5.0. As duas pontas devem usar a mesma versão. O pacote não tem código compilado, o que deve facilitar gerar a versão WASM.

---

## 9. Plano de execução

Cada fase termina com algo utilizável e só fecha quando o critério é atendido.

**Andamento da fase 0 (23/12/2026):** feitos a tag `legado`, o versionamento de `docs/`, o CI com Node 22 e a remoção dos dados sintéticos (item 2 da seção 3.1). Pendentes: a licença, os arquivos `.backup` e a primeira execução do CI no GitHub.

| Fase | Entrega | Critério de aceite |
|---|---|---|
| **0. Base** | Marcar a versão atual como `legado`; versionar `docs/`; definir a licença; CI com Node 22; remover `.backup` e dados sintéticos | CI verde |
| **1. Motor** | Contrato JSON, `motor.R`, núcleo rápido e testes de referência | Valores da seção 9.1 reproduzidos em Chromium, Firefox e Safari |
| **2. Dados e editor** | Importação, editor da seção 6.3, projetos e desfazer | Quem usa SmartPLS monta o modelo simples sem ler instruções |
| **3. Resultados** | Relatório, bootstrap, PLSpredict, mediação, exportação | Reproduz as tabelas dos capítulos 3 a 5 |
| **4. Complementos** | Moderação, código R, console, `plsweb::abrir()` | Mesmo JSON de resultado no navegador e no R local |
| **5. Lançamento** | Tutorial, exemplos, vídeos, acessibilidade, português e inglês | Teste com cinco usuários de SmartPLS; todos concluem do CSV ao relatório |

### 9.1 Valores de referência

Publicados nos estudos de caso do livro e já reproduzidos nesta análise com o `seminr`:

| Modelo | Medida | Livro | `seminr` |
|---|---|---|---|
| Simples | R² de CUSA; CUSL | 0,295; 0,562 | 0,295; 0,562 |
| Simples | ρA de COMP; CUSL; LIKE | 0,832; 0,839; 0,836 | iguais |
| Simples | ρC de COMP; CUSL; LIKE | 0,865; 0,899; 0,899 | iguais |
| Simples | AVE de COMP; CUSL; LIKE | 0,681; 0,748; 0,747 | iguais |
| Simples | HTMT de CUSA e COMP | 0,465 | 0,465 |
| Estendido | Peso (carga) de `qual_6` | 0,398 (0,856) | 0,398 (0,856) |
| Estendido | Peso (carga) de `attr_1` | 0,414 (0,755) | 0,414 (0,754) |

Para o bootstrap, a comparação exige tolerância, porque o SmartPLS usa outro gerador aleatório. Com 10.000 subamostras, o núcleo próprio obteve para `qual_6` t = 6,275 e IC [0,270; 0,521]; o livro traz 6,146 e [0,272; 0,527]. A tolerância sugerida é de 5% em t.

### 9.2 Riscos

| Risco | Tratamento |
|---|---|
| Núcleo rápido divergir do `seminr` em casos não testados | Testes com modelos gerados ao acaso; sem cobertura, usar o `seminr` |
| Moderação e ordem superior lentas no navegador | Estender o núcleo na fase 4; até lá, menos subamostras com aviso ou R local |
| PLSpredict de 3 a 4 min no navegador | Na 1.0, barra de progresso e opção de R local; em seguida, levar o PLSpredict ao núcleo rápido |
| Primeiro acesso em rede lenta | Núcleo rápido responde antes; R carrega em segundo plano e fica em cache |
| Memória em celulares | Suporte pleno em computador; no celular, leitura de resultados |
| `@xyflow/react` 13 é recente | Fixar a versão; o editor fica isolado em um módulo |

---

## 10. Decisões pendentes

> **Atualização (23/12/2026):** o autor adotou a GPL-3 no projeto inteiro, e a moderação entrou na 1.0. Resta o nome do produto.

1. **Licença.** O `seminr` é GPL-3, e a aplicação passaria a distribuí-lo; além disso, o núcleo rápido foi escrito a partir da leitura do código dele. A recomendação é adotar **GPL-3** no projeto inteiro, no lugar da MIT declarada no README.
2. **Moderação na 1.0.** A recomendação é incluí-la, pelo uso frequente em pesquisas de gestão. Retirá-la antecipa o lançamento.
3. **Nome do produto.** Deve evitar "SmartPLS" e parecidos. "PLS-SEM Web" serve como nome provisório.

---

## Fontes

- SmartPLS, *Your first PLS path model*: <https://www.smartpls.com/documentation/tutorials/first-pls-path-model>
- SmartPLS, *Algorithms and techniques*: <https://smartpls.com/documentation/algorithms-and-techniques>
- Hair et al., *A Primer on PLS-SEM*, estudos de caso dos capítulos 2 a 5: <https://www.smartpls.com/primer-book-case-studies/primer_3e_chap2_case_new.pdf> (e `chap3`, `chap4`, `chap5`)
- `seminr` no CRAN: <https://cran.r-project.org/package=seminr>
- `seminrExtras` no CRAN: <https://cran.r-project.org/package=seminrExtras>
- webR 0.6.0: <https://opensource.posit.co/blog/2026-06-18_webr-0-6-0/>
- React Flow, novidades: <https://reactflow.dev/whats-new>
