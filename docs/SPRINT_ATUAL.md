# SPRINT ATUAL — BUG-01

> Data de início: 16/03/2026
> Scrum Master: Agente Scrum Master
> Branch: `bug/BUG-01-path-key-spacing`

---

## 🎯 Objetivo da Sprint

Corrigir a incompatibilidade de lookup do coeficiente β nas arestas do Model Builder no **Modo Backend**, causada por espaçamento incorreto ao redor de `->` na construção do `pathKey` em `App.jsx`.

---

## 🌿 Comando para criar a branch

```bash
git checkout -b bug/BUG-01-path-key-spacing
```

---

## ✅ Checklist de Tarefas Atômicas

### TASK-01 — Localizar a linha exata do bug
- **Arquivo:** `frontend/src/App.jsx`
- **Ação:** Confirmar que a linha 151 contém `"  ->  "` (2 espaços de cada lado).
- **Critério:** Linha identificada e confirmada antes de qualquer edição.
- [x] Concluído

---

### TASK-02 — Aplicar a correção do espaçamento
- **Arquivo:** `frontend/src/App.jsx`, linha 151
- **Ação:** Substituir:
  ```js
  // ANTES (errado — 2 espaços)
  const pathKey = `${edge.source}  ->  ${edge.target}`;

  // DEPOIS (correto — 1 espaço)
  const pathKey = `${edge.source} -> ${edge.target}`;
  ```
- **Critério:** Somente essa linha é alterada; nenhuma outra parte do arquivo é tocada.
- [x] Concluído

---

### TASK-03 — Verificar ausência de outros `"  ->  "` no projeto
- **Ação:** Executar busca global por `"  ->  "` (2 espaços) nos arquivos `.jsx` e `.js` do frontend.
- **Comando sugerido:**
  ```bash
  grep -rn "  ->  " frontend/src/
  ```
- **Critério:** Nenhum outro arquivo contém o padrão com 2 espaços.
- [x] Concluído

---

### TASK-04 — Testar manualmente no Modo Backend
- **Ação:**
  1. Iniciar o backend (`Rscript backend/start_api.R` ou equivalente).
  2. Abrir o frontend em modo Backend.
  3. Construir um modelo simples no Model Builder (ex.: A → B).
  4. Clicar em "Calculate PLS".
- **Critério:** Aresta exibe `β = X.XXX` após o cálculo.
- [x] Concluído

---

### TASK-05 — Verificar que o Modo WebR não foi afetado
- **Ação:**
  1. Trocar para o Modo WebR na interface.
  2. Executar o mesmo modelo.
- **Critério:** Comportamento idêntico ao anterior à mudança (WebR já funcionava corretamente).
- [x] Concluído

---

### TASK-06 — Verificar que Bootstrap → PLSpredict continua funcionando (Backend)
- **Ação:**
  1. Após "Calculate PLS" com β visíveis, executar Bootstrap.
  2. Após Bootstrap, executar PLSpredict.
- **Critério:** Nenhuma regressão; fluxo completo conclui sem erro.
- [x] Concluído

---

### TASK-07 — Commit e push da correção
- **Ação:** Commitar a alteração com mensagem semântica e subir a branch.
- **Comandos:**
  ```bash
  git add frontend/src/App.jsx
  git commit -m "fix: corrige espaçamento do pathKey em runAnalysis (BUG-01)"
  git push origin bug/BUG-01-path-key-spacing
  ```
- **Critério:** Branch disponível remotamente para revisão / merge.
- [ ] Concluído

---

## 📌 Notas Técnicas

| Item | Detalhe |
|---|---|
| **Arquivo alvo** | `frontend/src/App.jsx` |
| **Função afetada** | `runAnalysis()` |
| **Linha afetada** | 151 |
| **Padrão errado** | `` `${edge.source}  ->  ${edge.target}` `` (2 espaços) |
| **Padrão correto** | `` `${edge.source} -> ${edge.target}` `` (1 espaço) |
| **Modo afetado** | Backend Mode |
| **Modo não afetado** | WebR Mode |

---

## 🔗 Referências

- Backlog: `docs/BACKLOG.md` → BUG-01
- Spec: `docs/SPEC.md` §15.2 / §20
- Kanban: `docs/KANBAN.md`
