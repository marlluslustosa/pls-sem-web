# 🚀 Fluxo de Desenvolvimento: Agentes IA + Scrum

Este guia define a sequência de interações entre você e os agentes de IA para garantir um desenvolvimento organizado e sem erros.

| Passo | Fase | Agente Responsável | Prompt Típico (Entrada) | Entrega Esperada (Saída) |
| --- | --- | --- | --- | --- |
| **1** | **Triagem** | **Product Owner** | "Quais as funcionalidades pendentes no `SPEC.md`?" | Lista numerada de features com status `[ ]`. |
| **2** | **Refinamento** | **Product Owner** | "Escolhi a funcionalidade [X]. Refine e atualize o `BACKLOG.md`." | `BACKLOG.md` atualizado com critérios de aceite. |
| **3** | **Planejamento** | **Scrum Master** | "Planeje a Sprint para a funcionalidade [X] com passos atômicos." | `SPRINT_ATUAL.md` criado com tarefas curtas e `KANBAN.md` iniciado. |
| **4** | **Setup Git** | **Usuário (Você)** | *(Execução no terminal)* | `git checkout -b feature/nome-da-feature` |
| **5** | **Execução** | **Developer** | "Implemente o Passo [N] definido na Sprint Atual." | Código implementado e arquivos criados/editados. |
| **6** | **Validação** | **QA / Tester** | "Valide a implementação do Passo [N] e execute os testes." | Relatório de Sucesso/Erro e logs de teste. |
| **7** | **Sincronia** | **Scrum Master** | "O Passo [N] passou nos testes. Atualize o status e indique o próximo." | `KANBAN.md` atualizado e indicação da próxima micro-tarefa. |
| **8** | **Finalização** | **Usuário (Você)** | *(Execução no terminal)* | `git add .`, `git commit` e Merge da branch. |

---

### 💡 Regras de Ouro para o Sucesso:

1. **Não pule etapas:** Nunca peça para o Developer implementar algo que não foi "moído" (decomposto) pelo Scrum Master no passo 3.
2. **Branches Limpas:** Cada funcionalidade (feature) deve ter sua própria branch. Nunca misture duas funcionalidades do `SPEC.md` na mesma branch.
3. **Atomicidade:** Se o Developer gerar mais de 50 linhas de código de uma vez, pergunte ao Scrum Master se a tarefa pode ser dividida em duas menores.
4. **O "Done" (Pronto):** Uma funcionalidade só volta para o `SPEC.md` como concluída `[x]` após todos os passos da Sprint serem validados pelo QA e a branch sofrer o merge.
