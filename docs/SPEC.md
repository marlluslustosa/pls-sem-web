# SPEC — PLS-SEM Web

> **Aviso (23/12/2026):** este documento descreve a prova de conceito, preservada na tag `legado`. A versão 1.0 tem outra interface, outro contrato e outra API; ver `README.md` e `PROGRESSO_V1.md`. Desde então, os dados sintéticos e o PLS simplificado (`simple_pls`, `simple_bootstrap`, `usingSeminr`) foram removidos do modo WebR: sem o `seminr`, a aplicação mostra erro. O diagnóstico e a proposta da versão 1.0 estão em `RELATORIO_PROPOSTA_V1.md`.

## 1. Documento
- **Projeto**: PLS-SEM Web
- **Tipo**: Especificação funcional e técnica — referência viva de engenharia
- **Objetivo**: servir como guia único para entendimento do sistema, base de requisitos, mapa de implementação e guia para extensão por agentes codificadores e equipe de engenharia.
- **Status**: referência viva — deve ser atualizada a cada mudança relevante de escopo, arquitetura ou API.
- **Versão**: 2.0

---

## 2. Contexto e problema

Modelagem PLS-SEM costuma exigir ferramentas desktop e fluxo técnico (R/SPSS/SmartPLS), dificultando:
- Adoção por usuários não técnicos.
- Colaboração rápida entre times.
- Execução em ambientes web sem setup complexo.

O projeto propõe uma aplicação web com interface visual para construção de modelos, execução estatística e visualização de resultados, com dois modos de operação:
1. **Backend Mode** — API R via Plumber rodando localmente.
2. **WebR Mode** — R rodando no navegador via WebAssembly (deploy 100% estático).

---

## 3. Objetivos do produto

### 3.1 Objetivo principal
Permitir que usuários construam e avaliem modelos PLS-SEM de forma visual e interativa no navegador, com resultados analíticos confiáveis.

### 3.2 Objetivos específicos
- Construção visual de constructos e relações estruturais (paths).
- Execução de estimação PLS com `seminr`.
- Execução de bootstrap para inferência estatística.
- Execução de PLSpredict para avaliação preditiva fora da amostra.
- Visualização de coeficientes, R², estatísticas bootstrap, métricas de predição.
- Disponibilizar modo sem backend (WebR) para deploy estático de baixo custo.

### 3.3 Não-objetivos (escopo inicial)
- Gestão multiusuário / autenticação.
- Persistência avançada de projetos em banco de dados.
- Catálogo completo de datasets customizáveis em produção.
- Pipeline MLOps / monitoramento preditivo contínuo.

---

## 4. Personas e casos de uso

### 4.1 Personas
- **Pesquisador(a)**: quer testar hipóteses estruturais sem escrever código.
- **Analista de dados**: quer comparar desempenho de modelos rapidamente.
- **Aluno(a)/professor(a)**: usa como ferramenta didática para PLS-SEM.
- **Desenvolvedor(a)/agente codificador**: quer estender o sistema adicionando novos endpoints ou features de UI.

### 4.2 Casos de uso principais
1. Criar constructos no editor visual.
2. Conectar constructos com paths direcionados.
3. Executar análise PLS e inspecionar coeficientes + R².
4. Executar bootstrap e analisar significância (t-value, IC95%).
5. Executar PLSpredict e comparar PLS vs LM por indicador.
6. Alternar entre modo Backend e WebR conforme contexto.
7. Inspecionar gráficos de erro de predição por indicador (Backend Mode).

---

## 5. Requisitos funcionais

### RF-01 — Editor visual de modelo
- **[IMPLEMENTADO ✅]** O sistema permite adicionar constructos (nós) via input de texto.
- **[IMPLEMENTADO ✅]** O sistema permite conectar constructos com arestas direcionadas (drag entre handles do ReactFlow).
- **[IMPLEMENTADO ✅]** O sistema permite limpar o modelo inteiro (`clearModel`).
- **[IMPLEMENTADO ✅]** O sistema permite carregar o modelo de exemplo ECSI (mobi dataset).
- **[IMPLEMENTADO ✅]** As arestas exibem labels de coeficientes β após estimação.
- **[BUG ⚠️]** No Backend Mode (`App.jsx`), a busca de coeficiente usa `"${source}  ->  ${target}"` (2 espaços ao redor de `->`) enquanto o backend retorna `"Image -> Expectation"` (1 espaço). Labels não aparecem nas arestas após estimação no Backend Mode. Ver Seção 20.
- **[PENDENTE ❌]** Permitir renomear ou remover constructos individuais sem limpar tudo.
- **[PENDENTE ❌]** Arrastar nós para posições arbitrárias deve ser persistido entre re-renders.

### RF-02 — Estimação PLS
- **[IMPLEMENTADO ✅]** Executa PLS-SEM via `seminr::estimate_pls()` (Backend e WebR seminr).
- **[IMPLEMENTADO ✅]** Fallback `simple_pls` em WebR quando seminr não carrega (regressão linear simples por path).
- **[IMPLEMENTADO ✅]** Retorna `path_coefficients` filtrado (sem linhas R²/AdjR² misturadas).
- **[IMPLEMENTADO ✅]** Retorna `r_squared` por constructo endógeno.
- **[IMPLEMENTADO ✅]** Salva modelo em `last_pls_model` (backend) / `.GlobalEnv$saved_pls_model` (WebR seminr).
- **Critério de aceite**: path coefficients devem ser apenas números de relações entre constructos; R² deve ser mapa `{construct: valor}`.

### RF-03 — Bootstrap
- **[IMPLEMENTADO ✅]** Executa `bootstrap_model()` no último modelo estimado (Backend Mode).
- **[IMPLEMENTADO ✅]** Usa `safe_bootstrap` com fallback manual em WebR para bug de cluster paralelo.
- **[IMPLEMENTADO ✅]** Retorna por path: estimativa original, média bootstrap, SD, t-value, IC 95%.
- **[IMPLEMENTADO ✅]** Frontend exibe tabela de bootstrap summary e tabela de IC 95%.
- **[IMPLEMENTADO ✅]** Frontend gera visualização ReactFlow com destaque de significância (|t| > 1.96).
- **[IMPLEMENTADO ✅]** Arestas significativas ficam verdes com animação; não-significativas ficam cinza.
- **Critério de aceite**: todas as 6 colunas de `bootstrap_summary` por path preenchidas; diagrama renderizado com cores corretas.

### RF-04 — PLSpredict
- **[IMPLEMENTADO ✅]** Executa `predict_pls()` com parâmetros `k`, `reps`, `seed` (Backend).
- **[IMPLEMENTADO ✅]** Executa `predict_pls()` com `plsFolds` e `plsReps` (WebR seminr).
- **[IMPLEMENTADO ✅]** Retorna `indicator_metrics` com estrutura `{indicador: {PLS: {in_sample, out_sample}, LM: {in_sample, out_sample}}}`.
- **[IMPLEMENTADO ✅]** Retorna `construct_metrics` com IS/OOS MSE/MAE e overfit%.
- **[IMPLEMENTADO ✅]** Fallback de `construct_metrics` por prefixo quando `construct_level_metrics` é NULL.
- **[IMPLEMENTADO ✅]** Frontend exibe tabela construct-level com overfit colorido e indicator-level PLS vs LM.
- **[BUG ⚠️]** `AppWebR.jsx` referencia `${plsPredictReps}` na string R mas o state se chama `plsReps`. Ver Seção 20.
- **[PENDENTE ❌]** PLSpredict sem seminr no WebR retorna erro imediato (sem fallback implementado).
- **Critério de aceite**: tabelas de construct e indicator level renderizadas sem erros `toFixed is not a function`.

### RF-05 — Plotagem de erro de predição
- **[IMPLEMENTADO ✅]** `GET /pls-predict-plot?indicator=X` retorna PNG do plot de erro.
- **[IMPLEMENTADO ✅]** `GET /pls-predict-indicators` retorna lista de indicadores agrupados por constructo.
- **[PENDENTE ❌]** Frontend exibe os plots em nova aba via `window.open` (não inline).
- **[PENDENTE ❌]** WebR Mode não possui plotagem de erro (warning box exibido na UI).

### RF-06 — Alternância de modo
- **[IMPLEMENTADO ✅]** `main.jsx` renderiza `<App />` (Backend) ou `<AppWebR />` (WebR) conforme estado `mode`.
- **[IMPLEMENTADO ✅]** Botão flutuante fixo no canto inferior direito para alternar modos.
- **[IMPLEMENTADO ✅]** Painel de instruções com diferenças entre modos.

### RF-07 — Feedback de status e erros
- **[IMPLEMENTADO ✅]** Indicadores de loading com spinner durante operações assíncronas.
- **[IMPLEMENTADO ✅]** Painel de erro com mensagem descritiva na sidebar.
- **[IMPLEMENTADO ✅]** Feedback de status WebR (loading/ready/error) com mensagem textual.
- **[PARCIAL ⚠️]** Erros de R são capturados via `tryCatch` mas algumas mensagens podem ser técnicas demais para o usuário.

---

## 6. Requisitos não funcionais

### RNF-01 — Usabilidade
- Interface com fluxo guiado: construir → estimar → validar.
- Tabelas e legendas com terminologia estatística clara e seção de interpretação.

### RNF-02 — Performance
- Backend Mode: respostas de análise abaixo de 5s para dataset mobi (250 obs).
- WebR Mode: inicialização pode levar 30–60s; execução subsequente deve ser fluida.

### RNF-03 — Portabilidade
- Frontend deve funcionar em todos os navegadores modernos.
- WebR requer `Cross-Origin-Opener-Policy: same-origin` + `Cross-Origin-Embedder-Policy: require-corp`.

### RNF-04 — Confiabilidade
- API deve manter último modelo em memória para bootstrap/predict subsequentes.
- Respostas JSON devem ter tipos estáveis (nunca arrays de 1 item quando esperado escalar).
- O padrão `toJSON(auto_unbox=TRUE)` deve ser usado em todos endpoints com `@serializer json` customizado.

### RNF-05 — Manutenibilidade
- Código dividido por modo (Backend/WebR) e responsabilidades.
- Contratos de API explícitos e versionáveis.

### RNF-06 — Segurança
- Sem endpoints de controle de processo expostos publicamente.
- CORS restrito ao necessário em produção.

### RNF-07 — Observabilidade
- Backend deve logar início/fim de cada operação e erros com contexto.
- Frontend deve remover `console.log` de debug em produção.

---

## 7. Escopo de dados e modelagem estatística

### 7.1 Dataset de referência
- `mobi` do pacote `seminr` (n=250, 24 variáveis observadas).
- Em WebR com seminr: carregado via `data("mobi", package="seminr")`.
- Em WebR sem seminr: gerado sinteticamente com correlações realistas via `set.seed(123)`.

### 7.2 Modelo de mensuração (baseline backend)

| Constructo   | Tipo      | Indicadores          |
|-------------|-----------|----------------------|
| Image        | composite | IMAG1..IMAG5         |
| Expectation  | composite | CUEX1..CUEX3         |
| Quality      | composite | PERQ1..PERQ7         |
| Value        | composite | PERV1..PERV2         |
| Satisfaction | composite | CUSA1..CUSA3         |
| Complaints   | composite | CUSCO (single item)  |
| Loyalty      | composite | CUSL1..CUSL3         |

> **Nota**: O modelo backend usa 7 constructos incluindo `Complaints`. O modelo WebR usa 6 (sem `Complaints`). Isso gera divergência nos resultados entre os dois modos.

### 7.3 Modelo estrutural (baseline)
- Image → Expectation, Satisfaction, Loyalty
- Expectation → Quality, Value, Satisfaction
- Quality → Value, Satisfaction
- Value → Satisfaction
- Satisfaction → Complaints, Loyalty
- Complaints → Loyalty

### 7.4 Métricas principais
- **Estimação**: coeficientes de caminho (β), R².
- **Bootstrap**: original estimate, bootstrap mean, SD, t-value, IC 95% (2.5% / 97.5%).
- **PLSpredict**: RMSE/MAE in-sample e out-of-sample, comparação PLS vs LM, overfit%.

---

## 8. Arquitetura de solução

### 8.1 Visão lógica

```
┌─────────────────────────────────────────────────────────────┐
│                      Browser (React SPA)                    │
│  ┌──────────┐  ┌──────────────────┐  ┌───────────────────┐  │
│  │ main.jsx │  │    App.jsx       │  │  AppWebR.jsx      │  │
│  │ (seletor)│→ │ (Backend Mode)   │  │  (WebR Mode)      │  │
│  └──────────┘  │ Axios HTTP       │  │  WebR WASM        │  │
│                └────────┬─────────┘  └────────┬──────────┘  │
└─────────────────────────┼────────────────────┼─────────────┘
                          │ HTTP REST           │ R in WASM
                          ▼                     ▼
              ┌──────────────────┐    ┌──────────────────────┐
              │ backend/api.R    │    │ webr.r-wasm.org      │
              │ Plumber :8000    │    │ seminr (opcional)    │
              └──────────────────┘    └──────────────────────┘
```

### 8.2 Stack tecnológica

| Camada        | Tecnologia               | Versão   |
|--------------|--------------------------|----------|
| Frontend UI  | React                    | 18.x     |
| Build        | Vite                     | 7.x      |
| Grafo visual | ReactFlow                | 11.x     |
| HTTP client  | Axios                    | 1.x      |
| R WASM       | WebR                     | 0.5.8    |
| API server   | R + Plumber              | —        |
| PLS-SEM      | seminr (dev/GitHub)      | main     |
| JSON         | jsonlite                 | —        |
| Deploy       | Netlify                  | —        |

### 8.3 Estrutura de arquivos

```
pls-sem-web/
├── frontend/
│   ├── src/
│   │   ├── main.jsx          # Seletor de modo (AppSelector component)
│   │   ├── App.jsx           # UI completa do Backend Mode (934 linhas)
│   │   ├── AppWebR.jsx       # UI completa do WebR Mode (1881 linhas)
│   │   └── App.css           # Estilos globais
│   ├── public/
│   ├── index.html
│   ├── vite.config.js
│   ├── package.json
│   └── netlify.toml          # Headers COOP/COEP para WebR
├── backend/
│   ├── api.R                 # Todos os endpoints Plumber (437 linhas)
│   └── start_api.R           # Inicia servidor Plumber na porta 8000
├── docs/
│   └── SPEC.md               # Este documento
├── README.md
├── .gitignore
└── start.sh                  # Script para iniciar backend + frontend
```

### 8.4 Fluxo de dados — Backend Mode

```
User action → App.jsx handler → axios.post(API_URL/endpoint)
           → api.R tryCatch → seminr function
           → JSON response → setState(results)
           → React re-render → tabelas + edge labels
```

### 8.5 Fluxo de dados — WebR Mode

```
useEffect([]) → dynamic import WebR
             → webR.init()
             → webR.installPackages(['seminr'])  ← pode falhar
             → setUsingSeminr(true/false)
             → setWebRStatus('ready')

User action  → runAnalysisWebR()
             → webR.evalRString(rCode)   ← R string template com JS vars interpolados
             → JSON.parse(resultStr)
             → setState(data)
             → React re-render
```

---

## 9. Mapa de implementação — arquivos e funções-chave

### 9.1 `backend/api.R` (437 linhas)

#### Variáveis globais

| Variável              | Tipo         | Descrição                                                    |
|----------------------|-------------|--------------------------------------------------------------|
| `last_pls_model`     | seminr model | Último modelo estimado; reutilizado por bootstrap e predict |
| `last_predict_result`| predict obj  | Último PLSpredict; reutilizado pelo endpoint de plot         |

#### Endpoints

| Endpoint                  | Método | Entrada                 | Saída principal                                       | Serializer     |
|--------------------------|--------|------------------------|------------------------------------------------------|----------------|
| `/`                      | GET    | —                       | `{message, version, seminr_version}`                 | padrão         |
| `/run-analysis`          | POST   | —                       | `{success, path_coefficients, r_squared}`            | padrão         |
| `/bootstrap`             | POST   | `nboot, seed` (query)   | `{success, nboot, bootstrap_summary}`                | padrão         |
| `/pls-predict`           | POST   | `k, reps, seed` (query) | `{success, folds, reps, construct_metrics, indicator_metrics}` | `@serializer json` |
| `/pls-predict-plot`      | GET    | `indicator` (query)     | PNG                                                  | `@serializer png` |
| `/pls-predict-indicators`| GET    | —                       | `{success, indicators, by_construct}`                | padrão         |
| `/plot-model`            | GET    | —                       | PNG do modelo                                        | `@serializer png` |

#### Padrões críticos em `api.R`

**Filtro de linhas R²** (obrigatório em toda extração de path coefficients):
```r
construct_rows <- rownames(paths)[!rownames(paths) %in% c("R^2", "AdjR^2")]
```

**Serialização segura** (obrigatório em `/pls-predict` e qualquer endpoint com escalares):
```r
#* @post /pls-predict
#* @serializer json
function(req, res, ...) {
  res$body <- toJSON(result, auto_unbox = TRUE, digits = 6)
  return(res)
}
```

**Listas vazias como objetos JSON** (evitar `[]` em vez de `{}`):
```r
if (length(construct_metrics) == 0) {
  construct_metrics <- structure(list(), names = character(0))
}
```

---

### 9.2 `frontend/src/main.jsx` (116 linhas)

**Componente:** `AppSelector`

| State              | Tipo   | Default     | Descrição               |
|-------------------|--------|-------------|-------------------------|
| `mode`            | string | `'backend'` | `'backend'` ou `'webr'` |
| `showInstructions`| bool   | `false`     | Painel informativo      |

**Lógica central:**
```jsx
{mode === 'backend' ? <App /> : <AppWebR />}
```
Botão flutuante no canto inferior direito alterna entre os modos sem recarregar a página.

---

### 9.3 `frontend/src/App.jsx` (934 linhas) — Backend Mode

**Constante global:**
```js
const API_URL = 'http://localhost:8000'
```

#### Estado (state variables)

| State              | Tipo   | Inicial        | Descrição                          |
|-------------------|--------|---------------|------------------------------------|
| `nodes`           | array  | `initialNodes` | Nós ReactFlow (constructos)       |
| `edges`           | array  | `[]`           | Arestas ReactFlow (paths)         |
| `results`         | object | `null`         | Resultado de `/run-analysis`      |
| `loading`         | bool   | `false`        | Loading da análise PLS            |
| `error`           | string | `null`         | Mensagem de erro                  |
| `bootstrapResults`| object | `null`         | Resultado de `/bootstrap`         |
| `bootstrapping`   | bool   | `false`        | Loading do bootstrap              |
| `predictResults`  | object | `null`         | Resultado de `/pls-predict`       |
| `predicting`      | bool   | `false`        | Loading do PLSpredict             |
| `modelNodes`      | array  | `[]`           | Nós do diagrama bootstrap         |
| `modelEdges`      | array  | `[]`           | Arestas do diagrama bootstrap     |
| `activeView`      | string | `'builder'`    | `'builder'` ou `'model'`          |
| `rightPanel`      | string | `'results'`    | `'results'` ou `'properties'`     |
| `newConstructName`| string | `''`           | Input de novo constructo          |
| `nboot`           | number | `1000`         | Iterações bootstrap               |
| `randomSeed`      | number | `123`          | Seed de reprodutibilidade         |
| `kFolds`          | number | `10`           | K-folds para PLSpredict           |
| `plsPredictReps`  | number | `10`           | Repetições para PLSpredict        |

#### Funções principais

| Função                       | Linha aprox. | Descrição                                                         |
|-----------------------------|-------------|-------------------------------------------------------------------|
| `onConnect()`               | ~30         | Callback ReactFlow para nova aresta                              |
| `addConstruct()`            | ~50         | Adiciona nó ao grafo com nome digitado                           |
| `runAnalysis()`             | ~120        | POST `/run-analysis`, atualiza edges com β — **[BUG-01: 2 espaços]** |
| `runBootstrap()`            | ~155        | POST `/bootstrap`, chama `createModelVisualization()`            |
| `clearModel()`              | ~195        | Reset de todos os states                                         |
| `runPLSPredict()`           | ~209        | POST `/pls-predict?k=&reps=&seed=`                               |
| `createModelVisualization()`| ~234        | Constrói nodes/edges ReactFlow a partir do bootstrap summary     |
| `loadExample()`             | ~322        | Carrega modelo ECSI de exemplo                                   |

**Bug documentado em `runAnalysis()` (~linha 140):**
```js
// BUGADO — usa 2 espaços ao redor de ->
const pathKey = `${edge.source}  ->  ${edge.target}`;
// Backend retorna: "Image -> Expectation" (1 espaço)
// Resultado: labels β nunca aparecem nas arestas do builder
// CORREÇÃO: mudar para `${edge.source} -> ${edge.target}`
```

---

### 9.4 `frontend/src/AppWebR.jsx` (1881 linhas) — WebR Mode

#### Estado adicional (além dos compartilhados com App.jsx)

| State           | Tipo   | Inicial     | Descrição                                        |
|----------------|--------|------------|--------------------------------------------------|
| `webRStatus`   | string | `'loading'` | `'loading'`, `'ready'`, `'error'`               |
| `webRMessage`  | string | `''`        | Mensagem de status do WebR                       |
| `usingSeminr`  | bool   | `false`     | `true` se seminr carregou com sucesso            |
| `webR`         | ref    | `null`      | Instância WebR (useRef)                          |
| `maxIterations`| number | `300`       | `maxIt` para `estimate_pls()`                   |
| `stopCriterion`| number | `7`         | `stopCriterion` para `estimate_pls()`           |
| `plsFolds`     | number | `10`        | `noFolds` para `predict_pls()`                  |
| `plsReps`      | number | `10`        | `reps` para `predict_pls()` (**state é `plsReps`**) |
| `plsNoFolds`   | bool   | `false`     | Modo sem folds (não usado atualmente)            |

> **Atenção**: App.jsx usa `kFolds` e `plsPredictReps`. AppWebR.jsx usa `plsFolds` e `plsReps`. Nomes distintos para os mesmos conceitos — fonte de BUG-02.

#### Funções principais

| Função                      | Linha aprox. | Descrição                                                              |
|----------------------------|-------------|------------------------------------------------------------------------|
| `initWebR()` (useEffect)   | ~85         | Inicializa WebR, instala seminr, define `usingSeminr`, carrega mobi   |
| `addConstruct()`           | ~318        | Adiciona nó (mesma lógica de App.jsx)                                 |
| `runAnalysisWebR()`        | ~337        | Roda R via `webR.evalRString()`, seminr ou `simple_pls` fallback      |
| `runBootstrapWebR()`       | ~635        | Roda bootstrap — seminr com `safe_bootstrap` ou `simple_bootstrap`    |
| `runPLSPredictWebR()`      | ~939        | Roda PLSpredict — somente com seminr; erro se não disponível          |
| `createModelVisualization()`| ~1140      | Mesma lógica de App.jsx                                               |
| `clearModel()`             | ~1175       | Reset de todos os states                                              |
| `loadExample()`            | ~1185       | Carrega modelo ECSI de exemplo                                        |

**Bug documentado em `runPLSPredictWebR()` (~linha 961):**
```js
// State declarado como: const [plsReps, setPlsReps] = useState(10)
// Mas na string R interpola:
`reps = ${plsPredictReps}`  // ← plsPredictReps é undefined!
// CORREÇÃO: mudar para `reps = ${plsReps}`
```

#### Sequência de inicialização WebR
```
1. dynamic import('webr')
2. new WebR({ baseUrl: 'https://webr.r-wasm.org/latest/' })
3. webR.init()
4. options(repos = "https://repo.r-wasm.org/")
5. webR.installPackages(['seminr'])
6a. SUCCESS → library(seminr), data("mobi"), setUsingSeminr(true)
6b. FAIL    → carrega dataset sintético, define simple_pls() e simple_bootstrap()
```

#### R code global definido no fallback (sem seminr)
- `mobi` — data.frame 250 obs, 22 vars, gerado com `set.seed(123)` e `scale_var()`
- `simple_pls(data, constructs, relationships)` — PLS por regressão linear simples
- `simple_bootstrap(data, constructs, relationships, nboot)` — bootstrap manual em loop

---

## 10. Contratos de API (Backend)

### 10.1 `GET /`

```json
{
  "message": "PLS-SEM API está rodando!",
  "version": "2.0",
  "seminr_version": "2.3.2",
  "endpoints": ["/run-analysis", "/bootstrap", "/pls-predict"]
}
```

### 10.2 `POST /run-analysis`

**Entrada:** sem body (modelo fixo — mobi dataset completo com 7 constructos).

**Saída 200:**
```json
{
  "success": true,
  "path_coefficients": {
    "Image -> Expectation": 0.502,
    "Satisfaction -> Loyalty": 0.541
  },
  "r_squared": {
    "Expectation": 0.252,
    "Loyalty": 0.514
  }
}
```

**Saída de erro:**
```json
{ "success": false, "error": "Erro na análise: <mensagem R>" }
```

### 10.3 `POST /bootstrap`

**Query params:** `nboot` (default 100), `seed` (default 123)

**Saída 200:**
```json
{
  "success": true,
  "nboot": 1000,
  "bootstrap_summary": {
    "Image -> Expectation": {
      "original_estimate": 0.502,
      "bootstrap_mean": 0.498,
      "bootstrap_sd": 0.052,
      "t_value": 9.57,
      "ci_lower": 0.396,
      "ci_upper": 0.601
    }
  }
}
```

**Requer estado:** `last_pls_model` (executar `/run-analysis` primeiro).

### 10.4 `POST /pls-predict`

**Query params:** `k` (default 10), `reps` (default 10), `seed` (default 123)

**Serializer obrigatório:** `@serializer json` + `toJSON(auto_unbox=TRUE)`

**Saída 200:**
```json
{
  "success": true,
  "folds": 10,
  "repetitions": 10,
  "method": "seminr_predict_pls_dev",
  "construct_metrics": {
    "Satisfaction": {
      "IS_MSE": 0.112,
      "IS_MAE": 0.262,
      "OOS_MSE": 0.139,
      "OOS_MAE": 0.289,
      "overfit": 0.241
    }
  },
  "indicator_metrics": {
    "CUSA1": {
      "PLS": {
        "in_sample":  { "RMSE": 0.312, "MAE": 0.241 },
        "out_sample": { "RMSE": 0.369, "MAE": 0.285 }
      },
      "LM": {
        "in_sample":  { "RMSE": 0.331, "MAE": 0.255 },
        "out_sample": { "RMSE": 0.395, "MAE": 0.305 }
      }
    }
  },
  "summary_available": true
}
```

**Requer estado:** `last_pls_model`.

### 10.5 `GET /pls-predict-plot`

| Param     | Obrigatório | Descrição                       |
|-----------|-------------|----------------------------------|
| indicator | não         | Nome do indicador (ex: `CUSA1`) |

**Resposta:** PNG binário.

### 10.6 `GET /pls-predict-indicators`

```json
{
  "success": true,
  "indicators": ["CUSA1", "CUSA2", "CUSA3", "CUSL1"],
  "by_construct": {
    "CUSA": ["CUSA1", "CUSA2", "CUSA3"],
    "CUSL": ["CUSL1", "CUSL2", "CUSL3"]
  }
}
```

---

## 11. UX / Interface

### 11.1 Estrutura de layout (ambos os modos)
- **Header**: logo, menu fake (File/Edit/Calculate/View/Help), versão.
- **Sidebar esquerda** (Project Explorer): navegação por views.
- **Canvas central**: ReactFlow editável ou diagrama bootstrap.
- **Toolbar**: ações principais acima do canvas.
- **Sidebar direita**: Results e Properties.
- **Botão flutuante** (main.jsx): alternador de modo, canto inferior direito.

### 11.2 Views disponíveis

| View    | Trigger                          | Conteúdo                               |
|---------|----------------------------------|----------------------------------------|
| Builder | Default / "Model Builder"        | Grafo editável com toolbar             |
| Model   | Após bootstrap bem-sucedido      | Diagrama com cores de significância    |

### 11.3 Painéis sidebar direita

| Painel     | Conteúdo                                                                    |
|-----------|-----------------------------------------------------------------------------|
| Results   | Path coefficients, R², bootstrap summary, IC 95%, PLSpredict construct/indicator tables |
| Properties| Configurações de bootstrap (nboot, seed) e PLSpredict (k, reps)            |

### 11.4 Regras de apresentação
- Paths exibem `β = X.XXX` nos labels de aresta após estimação.
- Arestas significativas (|t| > 1.96): verde `#28a745`, `strokeWidth: 3`, `animated: true`.
- Arestas não-significativas: cinza `#999`, `strokeWidth: 2`, sem animação.
- Overfit < 15% → verde com ✓; ≥ 15% → amarelo.
- PLS < LM no out-of-sample RMSE → linha com destaque (`significant` class).

---

## 12. Modo WebR — especificações adicionais

### 12.1 Headers HTTP obrigatórios
```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```
Configurados em `frontend/netlify.toml`. Necessários para `SharedArrayBuffer`.

### 12.2 Flag `usingSeminr` — impacto na experiência

| Feature          | usingSeminr=true              | usingSeminr=false               |
|-----------------|-------------------------------|---------------------------------|
| PLS Analysis    | `estimate_pls()` real         | `simple_pls()` por regressão    |
| Bootstrap       | `bootstrap_model()` real      | `simple_bootstrap()` manual     |
| PLSpredict      | `predict_pls()` real          | Erro: feature não disponível    |
| Dataset         | mobi real (seminr pkg)        | mobi sintético (set.seed(123))  |

### 12.3 Diferenças de nomenclatura de parâmetros entre modos

| Parâmetro       | App.jsx         | AppWebR.jsx    | Notas                       |
|----------------|----------------|---------------|-----------------------------|
| Bootstrap iter  | `nboot`        | `nboot`       | Idêntico                    |
| Seed            | `randomSeed`   | `randomSeed`  | Idêntico                    |
| K-folds         | `kFolds`       | `plsFolds`    | **Nomes diferentes**        |
| Repetições PLS  | `plsPredictReps`| `plsReps`    | **Nomes diferentes — BUG-02** |
| Max iterations  | —              | `maxIterations`| WebR only                  |
| Stop criterion  | —              | `stopCriterion`| WebR only                  |

---

## 13. Configuração e execução

### 13.1 Desenvolvimento local
```bash
# Frontend
cd frontend && npm install && npm run dev   # http://localhost:5173

# Backend (outro terminal)
cd backend && Rscript start_api.R           # http://localhost:8000

# Atalho integrado
./start.sh
```

### 13.2 Instalação do seminr (versão dev obrigatória)
```r
# Versão CRAN tem bug com parallel clusters (issue #333)
install.packages("devtools")
devtools::install_github("sem-in-r/seminr")
```

### 13.3 Dependências frontend
```json
{
  "react": "^18.x", "react-dom": "^18.x",
  "reactflow": "^11.x", "axios": "^1.x", "webr": "^0.5.8"
}
```

### 13.4 `backend/start_api.R`
```r
library(plumber)
pr <- plumb("api.R")
pr$run(port = 8000, host = "0.0.0.0")
```

---

## 14. Deploy

### 14.1 Estratégia recomendada
- **Frontend estático com WebR** no Netlify/Vercel — sem custo de servidor.
- **Backend API** em VPS/container para Backend Mode (opcional).

### 14.2 Netlify (`frontend/netlify.toml`)
```toml
[build]
  base = "frontend"
  command = "npm run build"
  publish = "dist"

[[headers]]
  for = "/*"
  [headers.values]
    Cross-Origin-Opener-Policy = "same-origin"
    Cross-Origin-Embedder-Policy = "require-corp"
```

### 14.3 Backend em produção
- Containerizar com Docker.
- Adicionar autenticação e rate-limiting.
- Configurar CORS para domínio do frontend.
- **Remover `cat("DEBUG - ...")` antes de produção.**

---

## 15. Status de implementação

### 15.1 Tabela de features

| Feature                               | Backend | WebR          | Status global      |
|--------------------------------------|---------|---------------|--------------------|
| Editor visual (add/connect/clear)     | ✅      | ✅            | ✅ Implementado    |
| Load Example (mobi ECSI)              | ✅      | ✅            | ✅ Implementado    |
| PLS Estimation (seminr)               | ✅      | ✅ (seminr)   | ✅ Implementado    |
| PLS Estimation (fallback simple_pls)  | N/A     | ✅            | ✅ Implementado    |
| β labels nas arestas do builder       | ⚠️ BUG  | ✅            | ⚠️ Bug ativo       |
| Bootstrap com seminr                  | ✅      | ✅            | ✅ Implementado    |
| Bootstrap fallback manual             | N/A     | ✅            | ✅ Implementado    |
| Bootstrap diagram view                | ✅      | ✅            | ✅ Implementado    |
| PLSpredict construct metrics          | ✅      | ✅ (seminr)   | ✅ Implementado    |
| PLSpredict indicator metrics          | ✅      | ✅ (seminr)   | ✅ Implementado    |
| PLSpredict construct fallback (prefixo)| ✅     | ✅            | ✅ Implementado    |
| PLSpredict sem seminr (WebR)          | N/A     | ❌ erro       | ❌ Pendente        |
| Gráfico de erro por indicador         | ✅      | ❌ aviso      | ⚠️ Backend only    |
| Lista de indicadores disponíveis      | ✅      | N/A           | ✅ Implementado    |
| Alternância de modo                   | ✅      | ✅            | ✅ Implementado    |
| Feedback de loading/erro              | ✅      | ✅            | ✅ Implementado    |
| Configuração de parâmetros (UI)       | ✅      | ✅            | ✅ Implementado    |
| Painel de interpretação               | ✅      | ✅            | ✅ Implementado    |
| Headers COOP/COEP (Netlify)           | N/A     | ✅            | ✅ Implementado    |
| Debug cat() removidos (api.R)         | ❌      | N/A           | ❌ Pendente        |
| Debug console.log removidos           | ❌      | ❌            | ❌ Pendente        |
| Testes de contrato de API             | ❌      | N/A           | ❌ Pendente        |

### 15.2 Bugs ativos

| ID     | Arquivo          | Linha | Descrição                                                             | Impacto                                             | Correção                             |
|-------|-----------------|-------|-----------------------------------------------------------------------|-----------------------------------------------------|--------------------------------------|
| BUG-01 | App.jsx         | ~140  | `runAnalysis()` usa `"  ->  "` (2 espaços) no path key lookup        | Labels β não aparecem nas arestas do builder (Backend Mode) | Mudar para `" -> "` (1 espaço)  |
| BUG-02 | AppWebR.jsx     | ~961  | `${plsPredictReps}` em template R mas state é `plsReps`              | PLSpredict usa `undefined` como reps               | Corrigir para `${plsReps}`           |
| BUG-03 | api.R           | ~207  | `cat("DEBUG - ...")` no handler `/pls-predict`                       | Poluição de logs em produção                       | Remover ou substituir por logger     |
| BUG-04 | App.jsx, AppWebR.jsx | vários | `console.log` de debug em handlers de análise               | Poluição de console em produção                    | Remover                              |

---

## 16. Guia para implementar novas funcionalidades

### 16.1 Padrão geral

Toda nova funcionalidade deve tocar **3 camadas**:
1. `backend/api.R` — novo endpoint ou extensão de endpoint existente.
2. `frontend/src/App.jsx` — nova função handler + novo bloco de display.
3. `frontend/src/AppWebR.jsx` — equivalente R via `webR.evalRString()`.

---

### 16.2 Adicionando um novo endpoint de análise

**Exemplo**: `POST /mediation-analysis`

#### Passo 1 — `backend/api.R`
```r
#* Análise de mediação
#* @post /mediation-analysis
function(via = NULL) {
  tryCatch({
    if (!exists("last_pls_model", envir = .GlobalEnv)) {
      return(list(success = FALSE, error = "Execute /run-analysis primeiro."))
    }
    pls_model <- get("last_pls_model", envir = .GlobalEnv)
    # ... lógica ...
    return(list(success = TRUE, mediation_results = list(...)))
  }, error = function(e) {
    return(list(success = FALSE, error = paste("Erro:", e$message)))
  })
}
```
> **Regra**: sempre envolva em `tryCatch`. Se retornar escalares em listas, use `@serializer json` + `toJSON(auto_unbox=TRUE)` e trate listas vazias com `structure(list(), names=character(0))`.

#### Passo 2 — `frontend/src/App.jsx`

**a) Adicionar states** (próximo dos outros states ~linha 60):
```js
const [mediationResults, setMediationResults] = useState(null);
const [mediating, setMediating] = useState(false);
```

**b) Adicionar handler** (após `runPLSPredict`, ~linha 230):
```js
const runMediation = async () => {
  setMediating(true);
  setError(null);
  try {
    const response = await axios.post(`${API_URL}/mediation-analysis`);
    if (response.data.success) {
      setMediationResults(response.data);
    } else {
      setError(response.data.error || 'Erro na mediação');
    }
  } catch (err) {
    setError(err.response?.data?.error || err.message);
  } finally {
    setMediating(false);
  }
};
```

**c) Adicionar botão na toolbar** (~linha 410):
```jsx
<button onClick={runMediation} disabled={mediating || !results} className="toolbar-button success">
  {mediating ? '⏳ Analisando...' : '🔗 Mediation'}
</button>
```

**d) Adicionar display no sidebar Results** (~linha 740, após bloco PLSpredict):
```jsx
{mediationResults && mediationResults.success && (
  <div className="fade-in">
    <div className="results-section">
      <div className="results-title">🔗 Mediation Analysis</div>
      {/* tabelas */}
    </div>
  </div>
)}
```

**e) Resetar em `clearModel()`** (~linha 195):
```js
setMediationResults(null);
```

#### Passo 3 — `frontend/src/AppWebR.jsx`
Adicionar os mesmos states e criar `runMediationWebR()`:
```js
const runMediationWebR = async () => {
  setMediating(true);
  try {
    const rCode = `
      library(seminr)
      pls_model <- .GlobalEnv$saved_pls_model
      # lógica R...
      '{"success": true, "mediation_results": {}}'
    `;
    const resultStr = await webR.evalRString(rCode);
    const data = JSON.parse(resultStr);
    if (data.success) setMediationResults(data);
  } catch (err) {
    setError(`Erro: ${err.message}`);
  } finally {
    setMediating(false);
  }
};
```

---

### 16.3 Adicionando um novo parâmetro configurável

**Exemplo**: `convergenceCriteria`

**Em `App.jsx`:**
```js
// 1. State (~linha 60)
const [convergenceCriteria, setConvergenceCriteria] = useState(1e-7);

// 2. Passar na chamada (~linha 120)
const response = await axios.post(`${API_URL}/run-analysis`, null, {
  params: { convergence: convergenceCriteria }
});

// 3. Controle no painel Properties (~linha 820)
<input type="number" value={convergenceCriteria}
  onChange={(e) => setConvergenceCriteria(parseFloat(e.target.value))} />
```

**Em `api.R`:**
```r
function(convergence = 1e-7) {
  pls_model <- estimate_pls(..., stopCriterion = as.numeric(convergence))
}
```

**Em `AppWebR.jsx`:** adicionar state equivalente e interpolar no rCode:
```r
`estimate_pls(..., stopCriterion = ${convergenceCriteria})`
```

---

### 16.4 Adicionando uma nova view de visualização

**Em `App.jsx`:**

**a)** Expandir `activeView` para novo valor:
```js
// Valores: 'builder' | 'model' | 'loadings'
const [activeView, setActiveView] = useState('builder');
```

**b)** Item no sidebar esquerdo (~linha 475):
```jsx
<div className={`project-item ${activeView === 'loadings' ? 'active' : ''}`}
  onClick={() => setActiveView('loadings')}>
  📐 Loadings/Weights
</div>
```

**c)** Bloco no canvas central (~linha 510):
```jsx
) : activeView === 'loadings' ? (
  <div className="loadings-view">
    {/* conteúdo da view */}
  </div>
) : (
  // view model existente
```

---

### 16.5 Adicionando extração de nova métrica do R

**Exemplo**: `composite_reliability` do `summary(pls_model)`.

**Em `api.R`** (dentro de `/run-analysis`):
```r
reliability <- summary_result$reliability
composite_reliability <- list()
for (construct in rownames(reliability)) {
  composite_reliability[[construct]] <- as.numeric(reliability[construct, "rhoC"])
}
return(list(
  success = TRUE,
  path_coefficients = path_coefficients,
  r_squared = r_squared,
  composite_reliability = composite_reliability  # novo campo
))
```

**Em `App.jsx`** — o novo campo já vem no objeto `results`:
```jsx
{results.composite_reliability && (
  <div className="results-section">
    <div className="results-title">📐 Composite Reliability</div>
    {Object.entries(results.composite_reliability).map(([c, v]) => (
      <tr key={c}><td>{c}</td><td>{(v || 0).toFixed(3)}</td></tr>
    ))}
  </div>
)}
```

**Em `AppWebR.jsx`** — adicionar ao JSON construído na string R:
```r
rho_parts <- sapply(names(rel), function(c) paste0('"', c, '": ', rel[[c]]))
paste0('..., "composite_reliability": {', paste(rho_parts, collapse=','), '}')
```

---

### 16.6 Checklist para nova feature

- [ ] Endpoint com `tryCatch` e retorno de erro padronizado `{success, error}`.
- [ ] Se retornar escalares, usar `@serializer json` + `toJSON(auto_unbox=TRUE)`.
- [ ] Listas potencialmente vazias tratadas com `structure(list(), names=character(0))`.
- [ ] Handler em `App.jsx` com loading state, error state e reset em `clearModel()`.
- [ ] Display com guards numéricos: `(value || 0).toFixed(3)`.
- [ ] Equivalente em `AppWebR.jsx` com `webR.evalRString()`.
- [ ] Parâmetros novos no painel Properties de ambos os modos.
- [ ] RF adicionado à Seção 5 com status correto.
- [ ] SPEC.md atualizado.

---

## 17. Problemas técnicos resolvidos (referência histórica)

| ID  | Problema                              | Causa                                     | Solução                                        |
|----|---------------------------------------|-------------------------------------------|------------------------------------------------|
| P-01 | Parallel cluster bug no seminr (CRAN) | `bootstrap_model()` cria clusters que falham | Usar `devtools::install_github("sem-in-r/seminr")` |
| P-02 | JSON arrays-de-1 (`"folds": [10]`)   | Plumber serializa escalares como arrays   | `@serializer json` + `toJSON(auto_unbox=TRUE)` |
| P-03 | R²/AdjR² em path_coefficients        | Iteração sobre todas as linhas da matriz  | `construct_rows <- rownames()[!%in% c("R^2","AdjR^2")]` |
| P-04 | `construct_metrics: []` (array vazio)| Lista R vazia → `[]` em vez de `{}`       | `structure(list(), names=character(0))`        |
| P-05 | `toFixed is not a function`           | Valores `null`/`undefined` sem guards     | `(metrics?.IS_MSE || 0).toFixed(4)`            |
| P-06 | `kFolds is not defined` no WebR       | Template usava `${kFolds}` mas state é `plsFolds` | Corrigir interpolação para `${plsFolds}` |

---

## 18. Observabilidade e qualidade

### 18.1 Logs atuais
- Backend: `cat()` para logging — substituir por logger estruturado antes de produção.
- Frontend: `console.log` em handlers de análise — remover antes de produção.

### 18.2 Testes esperados (alvo de evolução)

| Tipo                    | Descrição                                               | Status     |
|------------------------|---------------------------------------------------------|------------|
| Contrato de API        | Cada endpoint retorna shape JSON correto                | ❌ Pendente |
| Serialização JSON      | Escalares não viram arrays (auto_unbox)                 | ❌ Pendente |
| Renderização           | Tabelas com dados válidos não geram erros `toFixed`     | ❌ Pendente |
| Fluxo E2E              | Builder → PLS → Bootstrap → PLSpredict sem regressão   | ❌ Pendente |
| WebR init              | Flags corretas após seminr disponível/indisponível      | ❌ Pendente |

### 18.3 Critérios mínimos de aceite por feature
1. Não quebrar fluxo Builder → Analysis → Bootstrap → Predict.
2. Manter compatibilidade de contrato entre backend e frontend.
3. Tratar erros sem causar tela branca.
4. Funcionar em ambos os modos ou documentar a limitação explicitamente.
5. Atualizar este SPEC quando houver alteração de escopo/arquitetura.

---

## 19. Riscos e mitigação

| Risco | Prob. | Impacto | Mitigação |
|-------|-------|---------|-----------|
| Incompatibilidade de versão do seminr | Média | Alto | Fixar versão no script de instalação |
| Divergência de estrutura JSON entre modos | Alta | Alto | Definir contrato único e adaptadores explícitos |
| Performance de bootstrap no navegador (WebR) | Alta | Médio | Limite padrão de 100 iterações no WebR |
| Headers COOP/COEP ausentes em outros deploys | Alta | Alto | Documentar e incluir em templates |
| BUG-01 (path key spacing) causando confusão | Alta | Médio | Correção imediata (1 linha) |
| BUG-02 (`plsReps` vs `plsPredictReps`) | Alta | Médio | Correção imediata (1 linha) |
| Erros silenciosos no frontend | Média | Alto | Guard clauses + fallback values + painéis de erro |

---

## 20. Roadmap de evolução

### Curto prazo (bugs e dívida técnica)
- [ ] **BUG-01**: corrigir path key em `App.jsx` `runAnalysis()` (2 espaços → 1).
- [ ] **BUG-02**: corrigir `${plsPredictReps}` → `${plsReps}` em `AppWebR.jsx`.
- [ ] **BUG-03**: remover `cat("DEBUG - ...")` de `api.R`.
- [ ] **BUG-04**: remover `console.log` de debug dos handlers.
- [ ] Adicionar fallback de PLSpredict sem seminr no WebR.
- [ ] Unificar nomenclatura de parâmetros entre `App.jsx` e `AppWebR.jsx`.

### Médio prazo
- [ ] Permitir definição dinâmica de indicadores por constructo na UI.
- [ ] Importação de datasets CSV com mapeamento assistido.
- [ ] Exportação de resultados (CSV/PDF).
- [ ] Testes de contrato de API automatizados.
- [ ] Plots inline de erro de predição (sem abrir nova aba).

### Longo prazo
- [ ] Persistência de projetos em localStorage ou backend.
- [ ] Comparação de múltiplos modelos.
- [ ] Camada colaborativa com versionamento.
- [ ] Suporte a múltiplos datasets além de `mobi`.

---

## 21. Convenções para agentes codificadores

### 21.1 Princípios
- Preservar contratos de API e shape de objetos usados no frontend.
- Evitar mudanças de naming sem migração compatível.
- Priorizar correção de causa raiz sobre workaround superficial.
- Testar em ambos os modos antes de marcar como concluído.

### 21.2 Checklist antes de merge
- [ ] Endpoint alterado mantém formato JSON esperado.
- [ ] Fluxo Backend e WebR continua funcional para as features afetadas.
- [ ] Estado de erro é tratado e exibido na UI.
- [ ] Sem `cat("DEBUG")` ou `console.log` de debug no código de produção.
- [ ] Bugs da Seção 15.2 não foram reintroduzidos.
- [ ] README e SPEC atualizados quando necessário.

### 21.3 Regra de ouro para nova funcionalidade
Qualquer nova funcionalidade deve declarar:
1. **RF** — Requisito funcional (adicionar à Seção 5).
2. **Impacto em UX** — nova view, botão, tabela ou comportamento.
3. **Impacto em contrato de dados** — novo campo no JSON de resposta.
4. **Impacto em deploy/operação** — dependências, headers, flags.
5. **Plano de teste** — critério de aceite verificável.

### 21.4 Padrões de código obrigatórios

**Backend — endpoint seguro com serialização correta:**
```r
#* @post /novo-endpoint
#* @serializer json
function(req, res, param = default) {
  tryCatch({
    if (!exists("last_pls_model", envir = .GlobalEnv)) {
      res$body <- toJSON(list(success=FALSE, error="..."), auto_unbox=TRUE)
      return(res)
    }
    # lógica...
    res$body <- toJSON(result, auto_unbox=TRUE, digits=6)
    return(res)
  }, error = function(e) {
    res$body <- toJSON(list(success=FALSE, error=e$message), auto_unbox=TRUE)
    return(res)
  })
}
```

**Frontend — display seguro de valores numéricos:**
```jsx
{(metrics?.IS_MSE || 0).toFixed(4)}
{typeof coeff === 'number' ? coeff.toFixed(3) : parseFloat(coeff || 0).toFixed(3)}
```

**Frontend — path key correto:**
```js
// CORRETO (1 espaço ao redor de ->)
const pathKey = `${edge.source} -> ${edge.target}`;

// ERRADO (2 espaços — BUG-01)
const pathKey = `${edge.source}  ->  ${edge.target}`;
```

---

## 22. Definição de pronto (DoD)

Uma entrega é considerada pronta quando:
- Funcionalidade atende todos os critérios de aceite do RF correspondente.
- Não há regressão nos fluxos principais (Builder → PLS → Bootstrap → Predict).
- Documentação mínima atualizada (SPEC + README se aplicável).
- Modo Backend e/ou WebR afetado foi validado manualmente.
- Mensagens de erro são compreensíveis para o usuário final.
- Sem código de debug em produção.
- Bugs documentados na Seção 15.2 não foram reintroduzidos.

---

## 23. Glossário

| Termo          | Definição |
|---------------|-----------|
| PLS-SEM        | Técnica de modelagem de equações estruturais baseada em variância |
| Constructo     | Variável latente representada por indicadores observáveis |
| Path coefficient (β) | Força e direção da relação entre constructos |
| R²             | Variância explicada de constructos endógenos |
| Bootstrap      | Reamostragem para inferência estatística sem assumir distribuição |
| PLSpredict     | Avaliação preditiva fora da amostra comparando PLS e benchmark linear |
| WebR           | Runtime R compilado para WebAssembly — executa R no browser |
| `auto_unbox`   | Opção do jsonlite que converte listas de 1 elemento em escalares JSON |
| `construct_rows` | Filtro que exclui linhas "R^2" e "AdjR^2" da matriz de paths |
| COOP/COEP      | Headers HTTP necessários para `SharedArrayBuffer` no WebR |
| mobi           | Dataset de exemplo do seminr — pesquisa de satisfação com operadora móvel |
| `usingSeminr`  | Flag booleana no WebR Mode indicando se seminr foi carregado com sucesso |

---

## 24. Anexos (templates)

### 24.1 Template de proposta de nova funcionalidade
```markdown
## Feature: [Nome]

### Problema
[Descreva o problema que esta feature resolve]

### Solução proposta
[Descreva a solução técnica]

### Impacto em UX
[Novos botões, views, tabelas afetadas]

### Impacto em API/contratos
[Novos endpoints ou campos no JSON de resposta]

### Arquivos a modificar
- [ ] `backend/api.R`: [descrição da mudança]
- [ ] `frontend/src/App.jsx`: [estados, handlers, display]
- [ ] `frontend/src/AppWebR.jsx`: [equivalente WebR]
- [ ] `docs/SPEC.md`: [novo RF + status]

### Critérios de aceite
- [ ] ...

### Plano de testes
- [ ] ...
```

### 24.2 Template de mudança de endpoint
```markdown
## Endpoint: [MÉTODO /caminho]

### Versão atual
[Shape JSON atual]

### Nova versão
[Shape JSON novo]

### Compatibilidade retroativa
[O frontend existente quebra? Como adaptar?]

### Estratégia de migração
[Versionamento / feature flags / migração em paralelo]
```

### 24.3 Template de bug report
```markdown
## Bug: [ID] — [Título curto]

### Arquivo e linha
[ex: App.jsx linha 120]

### Comportamento atual
[O que acontece errado]

### Comportamento esperado
[O que deveria acontecer]

### Passos para reproduzir
1. ...

### Causa raiz
[Explicação técnica]

### Correção proposta
[Diff ou código corrigido]
```
