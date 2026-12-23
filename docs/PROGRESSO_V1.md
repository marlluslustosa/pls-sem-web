# Progresso da versão 1.0

**Autor:** Marllus Lustosa

Lista curta para acompanhar a reescrita proposta em `RELATORIO_PROPOSTA_V1.md`. Branch local: `feat/v1`.

## Fatias

- [x] 1. Contrato JSON, núcleo de cálculo e testes contra o `seminr`
- [ ] 2. Interface mínima de ponta a ponta com o exemplo do livro
- [ ] 3. Editor completo (seção 6.3 da proposta)
- [ ] 4. Importação de dados
- [ ] 5. Bootstrap e PLSpredict em Workers, com progresso, cancelamento e estimativa de tempo
- [ ] 6. Moderação na interface
- [ ] 7. Exportação, ajuda, tutorial, vídeos e exemplos
- [ ] 8. R no navegador: código, console, trazer modelo, conferir com `seminr`
- [ ] 9. R local com `plsweb::abrir()`
- [ ] 10. Inglês

## Decisões

- O motor só recebe identificadores internos (`c1`, `i1`, `x1`). Nomes do usuário não chegam ao R.
- `r/plsweb/inst/motor/motor.R` é o único código estatístico em R, igual no navegador e no R local.
- Os valores de referência em `frontend/tests/golden/` são gerados por `r/testes/gera_golden.R`.
- O PLSpredict difere do `seminr` 2.5.0 em dois defeitos do pacote: `reps` repete a mesma divisão, e o termo de interação entra fora da escala do coeficiente. Com uma repetição e sem moderação, os números são idênticos.
- Um indicador pertence a um só constructo.
- Ferramentas presas ao Node 20.19: Vite 7, Vitest 4, TypeScript 6.0.

## Em aberto (decisão do autor)

- Licença do projeto; exclusão dos arquivos `.backup`.
