# Roteiros dos vídeos do PLS-SEM Web

Autor: Marllus Lustosa

São nove roteiros, um para cada tema da janela **Vídeos** da ferramenta. Cada um traz o objetivo, a preparação, as cenas com os cliques e a fala pronta, um modelo de texto para o artigo, os erros comuns e um exercício.

## Ordem, chave e duração

| Nº | Roteiro | Chave | Cenas | Narração | Vídeo |
|---|---|---|---|---|---|
| 1 | [Visão geral da ferramenta](01-start-visao-geral.md) | `start` | 10 | 6:26 | 6:34 |
| 2 | [Importar e conferir os dados](02-data-importar-e-conferir.md) | `data` | 12 | 7:17 | 7:26 |
| 3 | [Desenhar o modelo](03-model-desenhar.md) | `model` | 13 | 6:31 | 6:40 |
| 4 | [Ler o relatório](04-report-ler-o-relatorio.md) | `report` | 17 | 12:09 | 12:21 |
| 5 | [Rodar o bootstrapping](05-bootstrap-significancia.md) | `bootstrap` | 17 | 12:12 | 12:25 |
| 6 | [Avaliar a predição com PLSpredict](06-predict-plspredict.md) | `predict` | 13 | 7:18 | 7:28 |
| 7 | [Adicionar uma moderação](07-moderation-moderacao.md) | `moderation` | 14 | 7:09 | 7:18 |
| 8 | [Guardar, levar e relatar o que você fez](08-steps-guardar-e-relatar.md) | `steps` | 12 | 4:45 | 4:53 |
| 9 | [Usar o R junto com a ferramenta](09-r-usar-com-a-ferramenta.md) | `r` | 10 | 5:25 | 5:32 |

Total: 71 minutos.

A ferramenta aceita um vídeo por tema e idioma. Por isso, os temas longos são um vídeo só, com capítulos, e não uma sequência de partes.

Para publicar aos poucos, comece por `start`, `data`, `model` e `report`: são os abertos pelos botões das telas principais. Depois, `bootstrap`.

## Para quem são

Para quem nunca estudou estatística. Todo termo técnico é explicado na primeira vez, com uma comparação do dia a dia, e só depois aparece o número. Quem já conhece o método pode ir direto às cenas de prática pelos capítulos.

Cada recurso segue a mesma sequência: que pergunta ele responde, como funciona, como fazer na tela, como ler o resultado e o que ele não prova.

## Vídeos prontos

A pasta `video/` tem os nove vídeos, com a tela gravada e a narração juntas, em 1920 × 1080. Para cada um:

- `video/<roteiro>.mp4`: o vídeo;
- `video/<roteiro>.srt`: legenda em português, sincronizada;
- `video/<roteiro>.capitulos.txt`: capítulos com o tempo real de cada cena.

Os vídeos e os áudios ficam fora do git, por causa do tamanho.

A gravação é automática. O programa `gravacao/gravar.mjs` abre a ferramenta, faz os cliques de `gravacao/cenas/N.mjs` e espera a voz chegar a cada palavra marcada. O cursor, o contorno laranja, a aproximação e os cartões são desenhados só na gravação; não existem na ferramenta. O botão ▶ aparece com a duração, como ficará depois de publicado.

Para regravar um vídeo, troque `N` pelo número:

```bash
cd frontend && npm run build && npx vite preview --host 127.0.0.1 --port 5187 --strictPort   # deixe aberto
cd docs/roteiros-videos/gravacao                                                             # em outro terminal
node gravar.mjs N --ensaio   # percorre tudo em cerca de um minuto e lista as falhas
node gravar.mjs N            # grava em tempo real e junta o áudio
```

Se a fala mudou, gere o áudio (seção a seguir) e refaça os tempos das palavras antes de gravar:

```bash
~/Documentos/git_repos/periodico-recomendador/video/.venv/bin/python docs/roteiros-videos/gravacao/tempos.py N
```

## Narração em áudio

A pasta `audio/` tem a narração pronta, com a mesma voz do Radar Científico: Kokoro, voz `pf_dora`, velocidade 0,9, gerada neste computador, com pausa de 0,6 segundo entre frases e 0,7 depois de pergunta.

- `audio/<roteiro>.mp3`: o vídeo inteiro, para ouvir e revisar.
- `audio/<roteiro>/NN.wav`: um arquivo por cena, para montar o vídeo.
- `audio/<roteiro>/duracoes.json`: duração de cada cena, em segundos.

Mudou a fala no roteiro? Gere de novo só aquele vídeo, trocando `N` pelo número:

```bash
~/Documentos/git_repos/periodico-recomendador/video/.venv/bin/python docs/roteiros-videos/narracao/narrar.py N
```

Com `--texto`, o comando só mostra o que será falado, com siglas e números por extenso. A pronúncia das siglas fica na lista `SIGLAS` do script.

## Vídeos em inglês

A pasta `en/` tem a versão em inglês: falas em `en/0N-*.md`, com as mesmas cenas e os mesmos números, tela da ferramenta em inglês, e `en/video/` com mp4, legenda e capítulos.

| Nº | Vídeo | Duração |
|---|---|---|
| 1 | [Overview of the tool](en/01-start-overview.md) | 5:35 |
| 2 | [Import and check the data](en/02-data-import-and-check.md) | 6:30 |
| 3 | [Draw the model](en/03-model-draw.md) | 5:59 |
| 4 | [Read the report](en/04-report-read.md) | 10:55 |
| 5 | [Run bootstrapping](en/05-bootstrap-significance.md) | 10:53 |
| 6 | [Assess prediction with PLSpredict](en/06-predict-plspredict.md) | 6:44 |
| 7 | [Add a moderation](en/07-moderation-add.md) | 6:35 |
| 8 | [Keep, take along and report what you did](en/08-steps-keep-and-report.md) | 4:30 |
| 9 | [Use R together with the tool](en/09-r-use-with-the-tool.md) | 4:51 |

Total: 63 minutos.

A voz é a Harper, do Phonon 31M (`gradium/phonon-31m-en`, licença Apache 2.0), gerada neste computador. Prepare o ambiente uma vez:

```bash
uv venv --python 3.12 ~/.venvs/phonon && uv pip install --python ~/.venvs/phonon/bin/python ptts numpy soundfile faster-whisper
```

Para refazer um vídeo, com a ferramenta aberta na porta 5187:

```bash
cd docs/roteiros-videos
~/.venvs/phonon/bin/python narracao/narrar_en.py N             # voz
~/.venvs/phonon/bin/python narracao/conferir_en.py N --numeros # ouve de volta e refaz a frase em que um número saiu errado
~/.venvs/phonon/bin/python gravacao/tempos.py N --en
node gravacao/gravar.mjs N --ensaio --en
node gravacao/gravar.mjs N --en
```

Os cliques em inglês ficam em `gravacao/cenas-en/`. Mudou um botão ou uma cena em português? Mude também lá.

## Exemplos usados

| Exemplo na ferramenta | Casos | Para que serve nos vídeos |
|---|---|---|
| Reputação corporativa: modelo simples | 344 | Fio condutor da série, com todos os critérios da estimação atendidos |
| Reputação corporativa: modelo estendido | 344 | Constructos formativos, VIF e pesos |
| Satisfação em telefonia móvel (ECSI) | 250 | Relatório com problemas e o que fazer |
| Influenciadores digitais | 222 | Moderação sem apoio e predição em outra escala |

O arquivo `material/reputacao-corporativa.csv` é a base do primeiro exemplo em CSV, com -99 nas respostas ausentes. Serve para gravar a importação do vídeo 2.

### Siglas, para falar sempre do mesmo jeito

| Sigla | Fale | Significado |
|---|---|---|
| COMP | "competência" | O quanto a empresa parece competente |
| LIKE | "simpatia" | O quanto a pessoa gosta da empresa |
| CUSA | "satisfação" | Satisfação do cliente (item único) |
| CUSL | "lealdade" | Lealdade do cliente |
| QUAL, PERF, CSOR, ATTR | "qualidade", "desempenho", "responsabilidade social", "atratividade" | Antecedentes formativos do modelo estendido |
| SC | "custo de troca" | Dificuldade de mudar de operadora |

Na primeira aparição, diga a sigla e o significado. Depois, use só o significado.

## Como ler um roteiro

- **Tela:** o que clicar. Os nomes em negrito são os rótulos da ferramenta.
- **Fala:** texto para ler ou adaptar.
- **Destacar:** o que ampliar ou circular na edição.
- **Nota:** aviso para quem grava. Não vai para o vídeo.

## Padrão de gravação

Valem para quem quiser gravar à mão.

1. Tela em 1920 × 1080 e zoom do navegador em 125% ou mais, para os números serem legíveis no celular.
2. Janela anônima, sem favoritos, notificações nem dados pessoais visíveis.
3. Ferramenta no idioma do vídeo.
4. Mouse devagar. Pare um segundo antes de cada clique e dois depois que um número aparece.
5. Diga o número com vírgula e no máximo três casas: "zero vírgula quatro dois quatro".
6. Mostre o número na tela antes de dizer o que ele significa.
7. Legendas em português e capítulos com os nomes das cenas.
8. Configuração fixa: 10.000 subamostras, bicaudal, 5%, semente 123; PLSpredict com 10 grupos e 10 repetições. Com ela, os números saem iguais aos dos roteiros.

## Glossário de bolso

| Termo | Em uma frase |
|---|---|
| Constructo | Ideia que não se mede diretamente, como satisfação |
| Indicador | Pergunta do questionário que ajuda a medir a ideia |
| Coeficiente de caminho | Força e direção da relação entre dois constructos |
| R² | Parte das diferenças entre as pessoas que o modelo explica |
| Carga | Quanto a pergunta anda junto com o constructo |
| Peso | Quanto a pergunta contribui sozinha para o constructo |
| AVE | Em média, quanto das respostas vem do constructo, e não de ruído |
| HTMT | Quanto dois constructos se confundem |
| VIF | Quanto uma informação já está contida nas outras |
| f² | Falta que uma peça faria se saísse do modelo |
| Bootstrapping | Refazer a análise milhares de vezes, sorteando com devolução entre os próprios dados |
| Valor-p | Quão raro seria um resultado tão distante de zero se não houvesse efeito |
| Intervalo de confiança | Faixa de valores compatíveis com os dados |
| PLSpredict | Teste do modelo com pessoas que ele não viu |
| Mediação | O efeito passa por um terceiro constructo |
| Moderação | A força do efeito depende de um terceiro constructo |

## Publicar no Cloudflare

Os vídeos ficam no R2 e a ferramenta no Pages, como no Radar Científico. Os endereços são `videos-pls-sem.marllus.com` e `webplssem.marllus.com`; os dos vídeos já estão em `frontend/public/videos.json`.

1. Neste computador, entre na conta do Cloudflare. O navegador abre e pede a sua autorização:

   ```bash
   npx --yes wrangler@4.60.0 login
   ```

2. Envie tudo:

   ```bash
   bash docs/roteiros-videos/publicar/publicar.sh videos site
   ```

   O script cria o bucket `videos-pls-sem` e o projeto `webplssem`, envia os 18 vídeos, compila a ferramenta e a envia. Para repetir uma parte, use só `videos` ou só `site`.

3. No painel, ligue os dois domínios. O próprio Cloudflare cria os registros de DNS; feitos à mão, eles dão erro.
   - Vídeos: R2 > `videos-pls-sem` > Settings > Custom Domains > Add > `videos-pls-sem.marllus.com` > Continue > Connect Domain.
   - Ferramenta: Workers & Pages > `webplssem` > Custom domains > Set up a custom domain > `webplssem.marllus.com` > Continue.

4. Confira se está tudo no ar:

   ```bash
   bash docs/roteiros-videos/publicar/publicar.sh conferir
   ```

**Só pelo painel:** `frontend/webplssem.zip` é a ferramenta pronta para o Pages. Em Workers & Pages > Create application > Get started > Drag and drop your files, dê o nome `webplssem` e solte o zip. Os vídeos não vão nele, porque o Pages aceita arquivos de até 25 MiB.

Um projeto do Pages criado assim, por envio direto, não pode ser ligado ao GitHub depois; seria preciso criar outro.

## Publicar um vídeo

Se um vídeo for regravado, atualize a duração e envie de novo. A versão antiga pode aparecer por até um dia, que é o tempo do cache.

```bash
node docs/roteiros-videos/publicar/enderecos.mjs https://videos-pls-sem.marllus.com
bash docs/roteiros-videos/publicar/publicar.sh videos site
```

O vídeo toca no player da própria ferramenta (Plyr), com velocidade, tela cheia e retorno ao ponto em que a pessoa parou. O endereço, em `frontend/public/videos.json`, precisa ser o de um arquivo MP4 em https; links do YouTube não servem.

Os nove temas já têm lugar no arquivo.

Os dois idiomas são obrigatórios, mesmo com `url` vazia. Se faltar um, ou se houver erro de vírgula, a ferramenta ignora o arquivo inteiro e todos os vídeos voltam a "Vídeo em breve".

Depois de publicar, confira:

- [ ] o vídeo abre na janela **Vídeos**;
- [ ] `start`, `data`, `model` e `report` abrem também pelo botão da tela correspondente;
- [ ] com a ferramenta em inglês, o tema sem vídeo em inglês continua mostrando o passo a passo;
- [ ] os outros temas não mudaram.

## O que foi conferido e o que falta

**Conferido na versão compilada da ferramenta:** os números foram calculados pelo núcleo da própria ferramenta, e os principais caminhos de clique foram ensaiados no navegador, incluindo a importação do CSV, o desenho do modelo, a moderação, o bootstrapping, o PLSpredict, a conferência com o seminr e o download de cada tipo de exportação. O conteúdo dos arquivos exportados não foi revisto página a página.

**Falta conferir:**

- R local no Windows, no Mac e no RStudio (vídeo 9, cena 8);
- abertura do ODT no Word (vídeo 8);
- página do livro para o limite de 0,708 na análise de redundância (vídeo 4, cena 11);
- tradução das perguntas dos questionários, que é livre. Os textos originais em inglês estão na ajuda do pacote seminr.

Se a ferramenta mudar, repita os cliques do roteiro antes de gravar.

## Referência

HAIR, Joseph F.; HULT, G. Tomas M.; RINGLE, Christian M.; SARSTEDT, Marko; DANKS, Nicholas P.; RAY, Soumya. **Partial least squares structural equation modeling (PLS-SEM) using R**: a workbook. Cham: Springer, 2021. DOI: 10.1007/978-3-030-80519-7. As páginas citadas nos roteiros são as que a ferramenta mostra no quadro **Critério**.
