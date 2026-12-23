# Progresso da versão 1.0

**Autor:** Marllus Lustosa

Lista curta para acompanhar a reescrita proposta em `RELATORIO_PROPOSTA_V1.md`. Branch local: `feat/v1`.

## Fatias

- [x] 1. Contrato JSON, núcleo de cálculo e testes contra o `seminr`
- [x] 2. Interface mínima de ponta a ponta com o exemplo do livro
- [x] 3. Editor completo (seção 6.3 da proposta)
- [x] 4. Importação de dados
- [x] 5. Bootstrap e PLSpredict em Workers, com progresso, cancelamento e estimativa de tempo
- [x] 6. Moderação na interface
- [x] 7. Exportação, ajuda, tutorial, vídeos e exemplos
- [x] 8. R no navegador: código, console, trazer modelo, conferir com `seminr`
- [x] 9. R local com `plsweb::abrir()`
- [x] 10. Inglês
- [x] 11. Critérios do livro de Hair et al. (2021), com página, e limites de outras fontes
- [x] 12. Continuar de onde parou, correção de células e passo aceso no rodapé
- [x] 13. Botões Importar e Exportar; `.plsweb` com tudo
- [x] 14. Registro do que o usuário faz e documento de passos em PDF e ODT (ABNT)

## Decisões

- O motor só recebe identificadores internos (`c1`, `i1`, `x1`). Nomes do usuário não chegam ao R.
- `r/plsweb/inst/motor/motor.R` é o único código estatístico em R, igual no navegador e no R local.
- Os valores de referência em `frontend/tests/golden/` são gerados por `r/testes/gera_golden.R`.
- O PLSpredict difere do `seminr` 2.5.0 em dois defeitos do pacote: `reps` repete a mesma divisão, e o termo de interação entra fora da escala do coeficiente. Com uma repetição e sem moderação, os números são idênticos.
- Um indicador pertence a um só constructo.
- O relatório é uma estrutura única (`src/report/types.ts`); tela, Excel e HTML são desenhos dela.
- Um resultado de bootstrap ou PLSpredict vale só para a chave do modelo que o gerou. Mudou o modelo, os dados ou as opções, ele some e a tela pede para recalcular; desfazer a mudança o traz de volta.
- Testes de interface em `frontend/e2e/`; `PLSWEB_URL` aponta para um servidor já aberto.
- O pacote `plsweb` leva a interface compilada, sem o R do navegador; `npm run build` o deixa em `frontend/dist/plsweb.tar.gz`. A API antiga (`backend/`) e os arquivos `.backup` foram excluídos; continuam na tag `legado`.
- O R local abre com dois cliques no Windows (`abrir-plsweb.cmd`, gerado em `frontend/src/launcher/windows.ts` com o endereço da página) ou com uma linha no R. Os dois rodam `r/abrir.R`, que instala o que falta e atualiza o `plsweb` pela marca `plsweb-versao.txt`.
- Licença: GPL-3 em todo o projeto, decidida pelo autor em 23/12/2026.
- Ferramentas presas ao Node 20.19: Vite 7, Vitest 4, TypeScript 6.0.

- `plsweb::abrir()` prefere sempre a porta 27613, porque o navegador guarda os projetos por endereço e porta.

- O registro (`src/audit`) guarda dados, não frases: nomes e parâmetros do momento. Cada cálculo consultado guarda também os seus números (`Snapshot`), sem os dados; por isso, corrigir uma célula ou renomear um constructo depois não muda os passos antigos do documento.
- O documento (`src/document`) é uma lista de blocos com dois desenhos, PDF e ODT. Os sinais das tabelas vêm sempre do livro principal; limites de outras fontes só informam.
- Rever a mesma tabela com os mesmos números não abre outro passo; a visita fica no Apêndice A.
- No ODT, a capa é a página 0: o LibreOffice refaz os números do sumário ao abrir.
- Importar um projeto que seguiu adiante neste navegador cria uma cópia, para nunca apagar trabalho.
- Um só arquivo JSON basta para o projeto; não há `.zip`.

## Conferido em 23/12/2026

- Núcleo, importação, script R, arquivo do Windows, citações, registro e documento de passos: 147 testes.
- Interface: 23 testes no Chromium e no Firefox. R no navegador: 3 testes nos dois. R local: 2 testes, com `seminr` 2.5.0 e 2.6.0, mais uma sessão interativa do R e a primeira abertura em biblioteca vazia, feitas à mão no Linux.
- `abrir-plsweb.cmd`: executado no Wine com o R 4.6.2 para Windows. Conferidos: R ausente, primeira abertura (pacotes prontos do CRAN, sem Rtools), reabertura, busca pelo registro e por pasta, site fora do alcance e 40 subamostras de bootstrap idênticas às do Linux.
- Documento de passos: páginas do sumário e das listas conferidas uma a uma com as páginas reais, no PDF e no ODT aberto no LibreOffice 26.2.
- **Não testado:** o ODT no Word; Safari (WebKit não abre nesta máquina), Windows de verdade (só no Wine; faltam o aviso do SmartScreen e os acentos na janela), macOS, RStudio e celular.

## Diferenças em relação à proposta

- Não há menu Exibir: as opções do que mostrar ficam na própria tela de desenho.
- O painel do constructo oferece reflexivo ou formativo, sem a opção separada de peso "Auto".

## Em aberto (decisão do autor)

- Nome do produto. Se mudar, a citação da ferramenta muda em `frontend/src/document/tool.ts`.
- Conferir no original os limites de Chin (1998), Falk e Miller (1992), Bagozzi e Yi (1988), Diamantopoulos e Siguaw (2006), Cohen (1988, para o R²) e Hair et al. (2011, 2014): vieram de fontes secundárias. Os de Hair et al. (2021), que decidem os sinais, foram lidos no livro.
- Conferir a NBR 6023:2025 e a NBR 10719: o formato segue manuais universitários.
