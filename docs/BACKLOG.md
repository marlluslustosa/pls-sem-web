# BACKLOG — PLS-SEM Web

> Gerado em: 16/03/2026  
> Fonte: `docs/SPEC.md`  
> Responsável: Agente Product Owner

---

## 🔴 Em andamento

### [BUG-01] Corrigir path key em `App.jsx` — espaçamento ao redor de `->`

**Origem:** SPEC.md §15.2 / §20 (Curto prazo)  
**Prioridade:** Alta  
**Modo afetado:** Backend Mode  

**Problema:**  
Em `frontend/src/App.jsx`, função `runAnalysis()` (~linha 140), o path key é montado com 2 espaços ao redor de `->`:

```
`${edge.source}  ->  ${edge.target}`
```

O backend retorna as chaves com 1 espaço (`"Image -> Expectation"`), causando **incompatibilidade no lookup** — os labels β nunca aparecem nas arestas do Model Builder no modo Backend.

**Impacto para o usuário:**  
Após executar "Calculate PLS" no modo Backend, as arestas do grafo ficam sem o coeficiente β, impedindo a leitura visual do modelo estimado.

**Correção esperada:**  
Substituir `"  ->  "` (2 espaços) por `" -> "` (1 espaço) na construção do path key em `runAnalysis()`.

**Progresso atual:**  
TASK-01 a TASK-06 concluídas em `16/03/2026`. Validações de Backend e WebR aprovadas. Resta apenas a publicação da branch na `TASK-07`.

**Critérios de aceite:**
- [x] Após "Calculate PLS", as arestas do builder exibem `β = X.XXX`.
- [x] Nenhuma regressão no fluxo Bootstrap → PLSpredict.
- [x] Modo WebR não é afetado (já funciona corretamente).

**Próxima ação operacional:**  
Executar `git add`, `git commit` e `git push` da branch `bug/BUG-01-path-key-spacing`.

---

## 🟡 Backlog — Curto Prazo

### [BUG-02] Corrigir variável `plsPredictReps` → `plsReps` em `AppWebR.jsx`

**Origem:** SPEC.md §15.2 / §20  
**Prioridade:** Alta  
**Modo afetado:** WebR Mode  

**Problema:**  
Em `frontend/src/AppWebR.jsx`, função `runPLSPredictWebR()` (~linha 961), a interpolação no código R usa `${plsPredictReps}`, mas o state declarado é `plsReps`. Resultado: PLSpredict passa `undefined` como número de repetições.

**Critérios de aceite:**
- [ ] PLSpredict no modo WebR executa com o número de repetições configurado pelo usuário.
- [ ] Sem `undefined` nos parâmetros enviados ao R.

---

### [BUG-03] Remover `cat("DEBUG - ...")` de `api.R`

**Origem:** SPEC.md §15.2 / §18.1  
**Prioridade:** Média  
**Modo afetado:** Backend Mode  

**Problema:**  
O handler `/pls-predict` em `backend/api.R` (~linha 207) contém múltiplas chamadas `cat("DEBUG - ...")` que poluem os logs em ambiente de produção.

**Critérios de aceite:**
- [ ] Nenhum `cat("DEBUG")` nos handlers de produção.
- [ ] Comportamento funcional dos endpoints mantido.

---

### [BUG-04] Remover `console.log` de debug dos handlers

**Origem:** SPEC.md §15.2 / §18.1  
**Prioridade:** Média  
**Modo afetado:** Backend Mode e WebR Mode  

**Problema:**  
`App.jsx` e `AppWebR.jsx` possuem `console.log` espalhados nos handlers de análise, poluindo o console do browser em produção.

**Critérios de aceite:**
- [ ] Console do browser limpo durante uso normal da aplicação.
- [ ] Sem remoção acidental de tratamento de erros.

---

### Fallback de PLSpredict sem seminr (WebR Mode) — ENCERRADO em 23/12/2026

> Sem o `seminr` não há mais cálculo no modo WebR; a aplicação mostra erro. Ver `RELATORIO_PROPOSTA_V1.md`, seção 3.1.

**Origem:** SPEC.md §15.1 / §20  
**Prioridade:** Média  
**Modo afetado:** WebR Mode  

**Problema:**  
Quando `usingSeminr = false`, o PLSpredict retorna erro imediato ("PLSpredict requires seminr package"). Usuários sem seminr não têm alternativa de avaliação preditiva.

**Critérios de aceite:**
- [ ] Exibir mensagem clara informando a limitação quando seminr não está disponível.
- [ ] Ou: oferecer implementação simplificada de predição out-of-sample.

---

### Unificar nomenclatura de parâmetros entre `App.jsx` e `AppWebR.jsx`

**Origem:** SPEC.md §12.3 / §20  
**Prioridade:** Baixa  
**Modo afetado:** Ambos  

**Problema:**  
Os mesmos parâmetros têm nomes diferentes nos dois componentes (`kFolds` vs `plsFolds`, `plsPredictReps` vs `plsReps`), dificultando manutenção e sendo fonte de bugs.

**Critérios de aceite:**
- [ ] Nomenclatura consistente entre `App.jsx` e `AppWebR.jsx`.
- [ ] Sem quebra de funcionalidade em nenhum dos modos.

---

## 🟠 Backlog — Médio Prazo

- **Definição dinâmica de indicadores por constructo na UI** — hoje o mapeamento constructo→indicadores é fixo no código.
- **Importação de datasets CSV** com mapeamento assistido de colunas para indicadores.
- **Exportação de resultados** em CSV e/ou PDF.
- **Testes de contrato de API automatizados** — garantir shape JSON correto por endpoint.
- **Plots inline de erro de predição** — hoje só disponível via nova aba no Backend Mode.

---

## 🔵 Backlog — Longo Prazo

- **Persistência de projetos** em localStorage ou backend.
- **Comparação de múltiplos modelos** lado a lado.
- **Camada colaborativa com versionamento** de modelos.
- **Suporte a múltiplos datasets** além de `mobi`.

---

## 🧪 Testes Pendentes

| Tipo | Descrição | Status |
|------|-----------|--------|
| Contrato de API | Cada endpoint retorna shape JSON correto | ❌ Pendente |
| Serialização JSON | Escalares não viram arrays (`auto_unbox`) | ❌ Pendente |
| Renderização | Tabelas não geram erros `toFixed` com dados válidos | ❌ Pendente |
| Fluxo E2E | Builder → PLS → Bootstrap → PLSpredict sem regressão | ❌ Pendente |
| WebR init | Flags corretas após seminr disponível/indisponível | ❌ Pendente |
