# PLS-SEM Web

Modelagem de equações estruturais por mínimos quadrados parciais (PLS-SEM) no navegador: desenhe o modelo, calcule e leia o relatório com o critério e a fonte de cada valor.

- **Sem instalação e sem cadastro.** Os dados ficam no computador de quem usa.
- **Gestos conhecidos.** Quem usa SmartPLS encontra os mesmos comandos; o menu Ajuda traz a correspondência.
- **Funciona sem internet** depois da primeira visita, e pode ser instalado como aplicativo.
- **R opcional.** O programa funciona sem ele. Quem quiser pode ver o código `seminr` do modelo, usar um console R dentro da página ou ligar o R instalado no computador.

## O que faz

| Etapa | Recursos |
|---|---|
| Dados | CSV (vírgula ou ponto e vírgula, vírgula decimal, UTF-8 ou Windows-1252), XLSX, ODS, XLS, SPSS (`.sav`, `.zsav`) e Stata (`.dta`); códigos de ausente; estatísticas descritivas; correção de um valor com um clique; matriz de correlação ou covariância no lugar dos casos; preparo das colunas (inverter escala, preencher brancos, escolher casos, trocar valores, faixas, média ou soma) |
| Modelo | Arrastar indicadores, montar a partir dos dados, tabela de hipóteses, reflexivo e formativo, item único, moderação, constructos de ordem superior (dois estágios), modelo em texto no estilo do lavaan, comparação de versões, alinhar e organizar, desfazer, vários modelos por projeto |
| Cálculo | Algoritmo PLS (ponderação por caminhos, fatorial ou centroide), PLS consistente, itens ordinais (OrdPLSc), correlações robustas, GSCA, componentes principais e soma dos itens, pesos amostrais, bootstrapping com intervalo percentil, BC ou BCa, teste de ajuste exato, PLSpredict com CVPAT |
| Mais análises | Comparação de grupos (MICOM, permutação e PLS-MGA), condições necessárias (NCA), comparação de modelos (BIC, AIC e CVPAT), relações em curva, tamanho da amostra, reflexivo ou formativo (CTA-PLS), análise de redundância, endogeneidade (cópula gaussiana e Hausman), grupos escondidos (FIMIX-PLS), segmentos pela predição (PLS-POS e REBUS-PLS), árvore de grupos (PATHMOX), contribuição do mediador (PCM), combinações que bastam (fsQCA), o mesmo modelo pelo CB-SEM (com ajuste, moderação por produto de itens, bootstrapping e Bollen-Stine) e invariância da mensuração |
| Outras análises, sem modelo | Exame dos dados (ausentes, teste de Little, normalidade e casos distantes); regressão linear, logística, ordinal, multinomial e de contagem, com conferência das suposições e importância de cada variável; mediação e moderação com variáveis observadas |
| Estatística geral, sem modelo | Comparação de médias (t, ANOVA, ANCOVA, MANOVA, medidas repetidas e testes por ordem, com fator de Bayes); tabela cruzada; correlação; análise fatorial; confiabilidade; concordância; discriminante e canônica; ROC; sobrevivência; séries no tempo; meta-análise; tamanho da amostra |
| Modelos avançados | Redes psicológicas, com estabilidade e comparação de grupos; pessoas dentro de grupos; mudança ao longo do tempo; tipos de pessoas; teoria de resposta ao item; perguntas que mudam conforme o grupo; comparação de pessoas parecidas e diferenças em diferenças; superfície de resposta; duplas; simulação de poder para o modelo; busca de setas e modelos equivalentes |
| Relatório | Coeficientes, efeitos indiretos e totais, cargas, pesos, R², f², confiabilidade, AVE, HTMT, Fornell-Larcker, cargas cruzadas, VIF, ajuste do modelo (SRMR, d_ULS, d_G, NFI), HTMT2, Q², importância e desempenho, mediação, moderação (com faixa de Johnson-Neyman e mediação moderada) e um rascunho do texto dos resultados; critérios de Hair et al. (2021), com a página, e limites de outras fontes para comparar; Word, Excel, HTML, LaTeX, CSV, JSON, SVG e PNG; figura para revista em 300 ou 600 dpi, lista para revisores e pacote de replicação |
| Registro | Tudo o que o usuário faz fica guardado, passo a passo; **Exportar, Passos da execução** gera um documento em PDF ou ODT, no formato ABNT |
| Projeto | Recarregar a página continua de onde parou; **Exportar, Projeto completo** leva tudo em um arquivo `.plsweb`, e **Importar** continua em outro computador |
| Ajuda | Tutorial guiado, vídeo e passo a passo por tela, quatro exemplos da literatura |

A interface está em português e inglês.

## Usar neste computador

Requer Node.js 20.19 ou mais novo.

```bash
./start.sh
```

Na primeira vez, o comando instala as dependências e compila. Depois, abra `http://localhost:5173`.

### Com o R local

É opcional. Na ferramenta, abra o menu **R, Motor de cálculo, R local**:

- **Windows:** baixe `abrir-plsweb.cmd` e dê dois cliques. Ele acha o R instalado e abre a ferramenta.
- **Mac, Linux ou RStudio:** cole no console do R a linha que a tela mostra, `source("endereço/abrir.R")`.

Os dois instalam na primeira vez o que falta (`seminr`, `jsonlite`, `httpuv` e o pacote `plsweb`, gerado na compilação) e depois só atualizam o `plsweb` quando o site muda. Sem internet, `plsweb::abrir()` abre a versão já instalada.

A página e os cálculos são servidos só em `127.0.0.1`, com uma chave por sessão. A porta é a 27613 ou, se ela estiver ocupada, outra livre. O navegador guarda os projetos por porta.

## Como funciona

```mermaid
graph LR
    UI[Interface<br>React, React Flow] --> C{Contrato JSON}
    C --> N[Núcleo rápido<br>TypeScript em Web Workers]
    C --> W[R no navegador<br>webR + seminr]
    C --> L[R local<br>pacote plsweb]
```

Os três motores recebem o mesmo pedido e devolvem o mesmo formato. O núcleo rápido é o padrão. Ele reproduz o `seminr` 2.5.0 em 21 modelos de referência, com diferença relativa máxima de 1e-7, e usa o mesmo gerador aleatório do R, por isso a mesma semente dá as mesmas subamostras. O menu **R, Conferir com o seminr** repete essa comparação com o modelo do usuário.

O bootstrapping usa o processador do computador. O diálogo mede a máquina e mostra o tempo esperado antes de começar.

## Desenvolvimento

```bash
cd frontend
npm ci
npm run dev        # http://localhost:5173, sem o R local
npm run lint
npm test           # cálculo, importação, código R, registro e documento
npm run build      # gera dist/ e dist/plsweb.tar.gz
npm run e2e        # interface e motores em R; precisa de dist/ e de um Chromium
```

| Pasta | Conteúdo |
|---|---|
| `frontend/src/core` | Núcleo de cálculo |
| `frontend/src/engines` | Os três motores |
| `frontend/src/editor`, `views`, `dialogs` | Telas |
| `frontend/src/report` | Relatório, critérios, referências, exportação e código R |
| `frontend/src/audit` | Registro do que o usuário faz e agrupamento em passos |
| `frontend/src/document` | Documento de passos: textos, blocos, PDF e ODT. Como citar a ferramenta está em `tool.ts` |
| `frontend/public/fonts` | Fontes livres do PDF, preparadas por `frontend/scripts/fontes.py` |
| `frontend/public/videos.json` | Endereço (MP4) e duração do vídeo de cada tela |
| `frontend/vendor/r-wasm` | Pacotes R compilados para o navegador |
| `r/plsweb` | Pacote R; `inst/motor/motor.R` é o mesmo arquivo usado no navegador |
| `r/abrir.R` | Instala o que falta e abre o R local; publicado com a página |
| `frontend/src/analyses` | Análises complementares: cálculo, opções e seção do relatório |
| `r/testes` | Geram os valores de referência dos testes, com `seminr`, `cSEM` e `haven` |

## Publicar

O resultado é um site estático: publique `frontend/dist`. Há configuração pronta para GitHub Pages, Netlify e Vercel. Não são necessários cabeçalhos especiais.

Para o Cloudflare, `docs/roteiros-videos/publicar/publicar.sh` envia a ferramenta ao Pages e os vídeos ao R2; o passo a passo está em `docs/roteiros-videos/README.md`.

## Referências

- Hair, J. F., Hult, G. T. M., Ringle, C. M., & Sarstedt, M. (2022). *A Primer on Partial Least Squares Structural Equation Modeling (PLS-SEM)* (3rd ed.). Sage.
- Hair, J. F., et al. (2021). *Partial Least Squares Structural Equation Modeling (PLS-SEM) Using R*. Springer.

## Autor

Desenvolvido por Marllus Lustosa: [marllus.com/sobre](https://marllus.com/sobre). Código-fonte: [github.com/marlluslustosa/pls-sem-web](https://github.com/marlluslustosa/pls-sem-web).

## Licença

Copyright (C) 2026 Marllus Lustosa. Distribuído sob a [GNU General Public License, versão 3](LICENSE), a mesma do `seminr`, que acompanha a ferramenta. As licenças dos pacotes R incluídos estão em `frontend/vendor/r-wasm/LEIAME.md`.
