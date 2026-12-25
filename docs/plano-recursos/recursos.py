"""Catálogo do plano: um recurso por linha.
fase | área | recurso | para que serve | quem tem | onde calcular | conferência | tamanho | depende de (recurso) | risco
Quem tem: SP SmartPLS, WP WarpPLS, AD ADANCO, BA BabPls, XA PLS-Studio (Xavier), ST PLS Studio (Stol), OP OpenPLS, CA CANCHARI, AV AnalyVa, FP FreePLS, DR Data Analysis Robot, RR pacotes R e interfaces deles
Onde: N núcleo próprio, W R no navegador, L R local, I interface, S servidor. Tamanho: P, M, G."""
T = """
0|Base|Catálogo de análises|Lugar único para cada análise nova: opções, cálculo, tabela, critério, texto e registro|ST|I|Testes atuais continuam passando|G||Baixo
0|Base|Pacotes R sob demanda|Baixar cSEM, lavaan e outros só quando a análise pedir, servidos pelo próprio site|ST|W|Abrir o site continua leve|M||Médio: tamanho dos pacotes e limite de 25 MB por arquivo no Pages
0|Base|Registro e documento ABNT para análises novas|Toda análise nova entra nos passos, com texto e referências||I|Teste do documento em PDF e ODT|M|Catálogo de análises|Baixo
0|Base|Base de conferência ampliada|Gerar valores de referência em cSEM, seminr e seminrExtras|ST|N|Diferença relativa até 1e-7 onde não há sorteio|M||Baixo
0|Base|Contrato do cálculo ampliado|Aceitar grupos, pesos de caso, tipo de constructo e ordem superior|SP BA ST|N|Projetos antigos abrem sem perda|M||Médio: compatibilidade dos arquivos .plsweb
1|Qualidade do modelo|SRMR, d_ULS e d_G|Diz se o modelo reproduz as correlações observadas; saturado e estimado|SP AD BA XA ST OP FP RR|N|cSEM calculateSRMR, calculateDL, calculateDG|P|Catálogo de análises|Baixo
1|Qualidade do modelo|Qui-quadrado, NFI, RMS_theta e GoF|Outros índices de ajuste pedidos por revisores|SP BA XA OP RR|N|cSEM calculateChiSquare, calculateNFI, calculateGoF|P|SRMR, d_ULS e d_G|Baixo
1|Qualidade do modelo|Teste de ajuste exato por bootstrap|Limites HI95 e HI99 para o ajuste|SP AD BA ST RR|N|cSEM testOMF|M|SRMR, d_ULS e d_G|Médio: conferência por aproximação
1|Estimação|PLS consistente (PLSc)|Corrige a atenuação quando o constructo é fator comum|SP AD BA XA ST OP FP RR|N|seminr PLSc e cSEM|M|Contrato do cálculo ampliado|Baixo
1|Estimação|Bootstrapping consistente|Significância no PLSc|SP BA ST OP RR|N|seminr bootstrap_model com PLSc|P|PLS consistente (PLSc)|Médio: subamostras inadmissíveis
1|Estimação|Constructos de ordem superior|Constructo formado por outros: dois estágios (junto e separado) e indicadores repetidos|SP BA XA ST OP FP RR|N|seminr higher_composite e cSEM|G|Contrato do cálculo ampliado|Médio: desenho e relatório mudam
1|Inferência|Intervalos BCa, com correção de viés e studentizado|Alternativas ao intervalo percentil|SP BA ST CA FP RR|N|cSEM infer|P||Baixo
1|Inferência|Opções do bootstrapping|Mudança de sinal, gráfico de distribuição, jackknife e ajuste de Holm e Bonferroni|SP AD BA XA ST RR|N|cSEM resamplecSEMResults|M||Baixo
1|Validade|HTMT2 e teste de diferença do HTMT|Versão com média geométrica e intervalo contra 0,85, 0,90 e 1|BA XA ST OP RR|N|cSEM calculateHTMT|P||Baixo
1|Estimação|Esquema centroide e esquema PCA|Completa os esquemas de ponderação|SP BA ST OP RR|N|cSEM e plspm|P||Baixo
1|Dados e saída|Relatório em Word (.docx)|Tabelas prontas para artigo e tese|BA XA ST CA DR|I|Abrir no Word e no LibreOffice|M|Catálogo de análises|Baixo
1|Dados e saída|Importar SPSS (.sav), Stata (.dta), XLS e ODS|Ler os formatos mais usados, com rótulos|SP BA XA ST OP|N|haven e readxl|M||Médio: variantes antigas do .sav
1|Dados e saída|Saída em LaTeX, CSV e JSON|Copiar tabela pronta para LaTeX e reaproveitar os números|XA ST OP|I|Compilar a tabela em LaTeX|P||Baixo
1|Dados e saída|Texto pronto no padrão APA e ABNT|Parágrafo de método e de resultados, com citações|BA XA ST CA DR|I|Conferir com os números do relatório|M|Catálogo de análises|Baixo
2|Grupos|Definir grupos de casos|Separar a base por uma coluna ou faixa de valores|SP BA XA ST OP CA|I|Contagem por grupo|P|Contrato do cálculo ampliado|Baixo
2|Grupos|MICOM, três passos|Verifica se o constructo é medido igual nos grupos|SP BA XA ST OP CA RR|N|cSEM testMICOM|M|Definir grupos de casos|Baixo
2|Grupos|Análise multigrupo (MGA)|Compara caminhos: PLS-MGA, paramétrico, Welch e permutação|SP BA XA ST OP CA AV FP RR|N|seminr estimate_pls_mga e cSEM testMGD|G|Definir grupos de casos|Baixo
2|Grupos|Permutação e MGA para PLSc|As mesmas comparações com PLS consistente|SP BA|N|cSEM testMGD com PLSc|P|Análise multigrupo (MGA); PLS consistente (PLSc)|Médio
2|Importância e predição|IPMA|Mapa de importância e desempenho, por constructo e indicador|SP BA XA ST OP AV FP RR|N|cSEM doIPMA|M|Catálogo de análises|Baixo
2|Importância e predição|cIPMA|IPMA combinado com a análise de condição necessária|SP XA RR|N|seminrExtras cIPMA|P|IPMA; NCA|Baixo
2|Importância e predição|NCA|Mostra o nível mínimo necessário: CE-FDH, CR-FDH, permutação e gargalos|SP BA XA ST AV FP RR|N|NCA e seminrExtras|M|Catálogo de análises|Baixo
2|Importância e predição|CVPAT|Testa se o modelo prevê melhor que a média, o modelo linear ou outro modelo|SP BA XA OP RR|N|cSEM testCVPAT|M|Catálogo de análises|Baixo
2|Importância e predição|Blindfolding e Q²|Medida antiga de relevância preditiva, ainda pedida|SP BA XA ST CA AV|N|Livro de Hair e segunda implementação|P||Médio: seminr e cSEM não a exportam
2|Importância e predição|Comparar modelos (BIC, AIC, pesos de Akaike)|Escolhe entre modelos rivais|SP BA XA ST RR|N|seminr compute_itcriteria_weights e cSEM|P|Catálogo de análises|Baixo
2|Relações|Efeitos quadráticos e não lineares|Relação em curva, com gráfico|SP WP BA XA ST RR|N|seminr quadratic_term e cSEM|M|Contrato do cálculo ampliado|Baixo
2|Relações|Mediação moderada|Índice e efeitos indiretos condicionais|SP BA XA OP|N|Fórmulas de Hayes e manymome|M||Baixo
2|Relações|Johnson-Neyman e floodlight|Faixa do moderador em que o efeito é significativo|BA ST RR|N|cSEM doNonlinearEffectsAnalysis|P||Baixo
2|Relações|Outras formas de moderação|Indicador de produto, ortogonal e moderação de três vias|SP RR|N|seminr product_indicator e orthogonal|M||Baixo
2|Planejamento|Tamanho mínimo da amostra e poder|Raiz quadrada inversa, gama-exponencial e efeito mínimo|SP BA XA ST RR|N|Kock e Hadaya (2018)|P||Baixo
3|Robustez|Endogeneidade por cópula gaussiana|Detecta viés de variável omitida|SP BA XA OP CA|N|REndo e exemplo publicado de Hult et al.|M|Catálogo de análises|Médio: pressupostos e combinações
3|Robustez|CTA-PLS|Testa se o constructo é reflexivo ou formativo|SP BA RR|N|seminrExtras CTA|M|Catálogo de análises|Baixo
3|Robustez|Análise confirmatória de compósitos (CCA)|Avalia o ajuste do modelo de mensuração composto|SP AD BA ST|N|cSEM testOMF|P|Teste de ajuste exato por bootstrap|Baixo
3|Robustez|Viés do método comum|Harman, colinearidade completa e variável marcadora|WP ST OP FP|N|psych e fórmulas publicadas|M||Baixo
3|Robustez|Análise de redundância|Validade convergente do constructo formativo com item global|SP RR|N|cSEM doRedundancyAnalysis|P||Baixo
3|Robustez|Teste de Hausman, congruência e contribuição do mediador|Verificações extras dos pacotes R|RR|W|cSEM testHausman e seminrExtras|P|Pacotes R sob demanda|Baixo
3|Segmentação|FIMIX-PLS|Encontra grupos ocultos, com AIC3, CAIC, MDL5 e entropia|SP BA XA ST OP AV RR|N|seminrExtras FIMIX|M|Análise multigrupo (MGA)|Médio: depende do sorteio inicial
3|Segmentação|PLS-POS|Segmentos que maximizam a predição|SP BA ST RR|N|seminrExtras POS|M|FIMIX-PLS|Médio: ótimos locais
3|Segmentação|REBUS-PLS|Segmentos por resíduos|ST RR|W|plspm rebus.pls|P|Pacotes R sob demanda|Baixo
3|Segmentação|PATHMOX|Árvore que separa grupos por variáveis dos casos|ST RR|W|genpathmox|M|Pacotes R sob demanda|Médio
3|Estimação|PLS ponderado (WPLS)|Usa pesos amostrais|SP BA|N|Pesos inteiros iguais a repetir casos|M|Contrato do cálculo ampliado|Baixo
3|Estimação|GSCA e IGSCA|Método alternativo de componentes, com FIT, AFIT e GFI|SP BA RR|W|cSEM e gesca|M|Pacotes R sob demanda|Médio
3|Estimação|PCA, soma de itens e outros pesos|SUMCORR, MAXVAR, regressão e Bartlett|SP AD ST RR|W|cSEM|P|Pacotes R sob demanda|Baixo
3|Estimação|Indicadores ordinais (ordPLSc) e PLS robusto|Itens Likert como ordinais e resistência a casos extremos|RR|W|cSEM|P|Pacotes R sob demanda|Baixo
3|Relações|Índices de causalidade|SPR, RSCR e SSR, como no WarpPLS|WP ST|N|Fórmulas de Kock|P||Médio: sem o WarpPLS para conferir
3|Relações|PLS baseado em fatores e curva em S|Algoritmos próprios do WarpPLS|WP ST|N|Artigos de Kock e simulação|G|Efeitos quadráticos e não lineares|Alto: algoritmo do WarpPLS é fechado
3|Configurações|fsQCA sobre os escores|Combinações de condições que levam ao resultado|XA ST RR|W|QCA|M|Pacotes R sob demanda|Baixo
4|CB-SEM|CFA e CB-SEM|Fator comum por covariância: ML, MLM, MLR, GLS, ULS, WLSMV|SP BA ST AV RR|W|lavaan|G|Pacotes R sob demanda|Médio: tela e relatório próprios
4|CB-SEM|Ajuste, resíduos e índices de modificação|CFI, TLI, RMSEA, SRMR, AIC e BIC|SP BA ST RR|W|lavaan|M|CFA e CB-SEM|Baixo
4|CB-SEM|Bootstrap e Bollen-Stine|Significância sem supor normalidade|SP BA ST RR|W|lavaan|P|CFA e CB-SEM|Médio: lento no navegador
4|CB-SEM|Invariância e multigrupo|Configural, métrica, escalar e médias latentes|SP BA ST RR|W|lavaan e semTools|M|CFA e CB-SEM; Definir grupos de casos|Baixo
4|CB-SEM|Moderação latente|Interação entre fatores: LMS, QML e produto de indicadores|SP BA ST RR|W|modsem|M|CFA e CB-SEM|Médio
4|CB-SEM|Comparar modelos e PLS com CB-SEM|Diferença de qui-quadrado, Vuong e os dois métodos lado a lado|SP BA ST|W|lavaan e nonnest2|P|CFA e CB-SEM|Baixo
4|CB-SEM|MIIV-2SLS e SAM|Estimação equação por equação e estrutura após mensuração|ST RR|W|MIIVsem e lavaan sam|M|CFA e CB-SEM|Baixo
4|Regressão|Regressão linear e logística|Com erros robustos, bootstrap, blocos e diagnóstico|SP AD BA ST AV|N|lm e glm do R|M|Catálogo de análises|Baixo
4|Regressão|Regressão ordinal, multinomial e de contagem|Quando a resposta não é contínua|BA ST|W|MASS e nnet|M|Pacotes R sob demanda|Baixo
4|Regressão|PROCESS e análise de caminhos|Modelos prontos de mediação e moderação|SP BA ST|N|manymome e exemplos de Hayes|G|Regressão linear e logística|Médio: muitos modelos
4|Dados e saída|Matriz de covariância ou correlação como entrada|Refazer estudo sem a base original|SP BA ST|N|Mesmo resultado da base bruta|M|Contrato do cálculo ampliado|Baixo
5|Dados e saída|Preparar os dados|Inverter escala, calcular, recodificar, filtrar casos e rotular|BA ST AV|I|Comparar com o R|G||Médio
5|Dados e saída|Dados ausentes|Padrões, teste de Little e imputação por regressão, KNN e múltipla|BA ST AV RR|W|mice e misty|M|Pacotes R sob demanda|Médio
5|Dados e saída|Normalidade e casos extremos|Shapiro-Wilk, Mardia, Mahalanobis e assimetria|BA ST FP RR|N|psych e base do R|M||Baixo
5|Dados e saída|Escores e resultados como nova base|Salvar escores, segmentos e resíduos|SP BA ST RR|I|Reimportar o arquivo|P||Baixo
5|Aparência|Estilos do desenho|Cores, fontes, formas, preto e branco para revista e PNG em 300 e 600 dpi|SP BA XA ST FP|I|Conferência visual|M||Baixo
5|Aparência|Digitar o modelo em sintaxe|Editor no estilo do lavaan, em sincronia com o desenho|XA ST RR|I|Ida e volta sem perda|M||Baixo
5|Aparência|Gráficos dos resultados|Barras com critério, dispersão, mapa de calor e 3D|SP WP BA ST AV|I|Conferência visual|M|Catálogo de análises|Baixo
5|Uso|Comparar relatórios lado a lado|Ver o que mudou entre duas versões|SP BA ST|I|Teste de interface|M|Catálogo de análises|Baixo
5|Uso|Histórico de versões do modelo|Voltar a uma versão calculada e ver as diferenças|ST FP|I|Teste de interface|M|Catálogo de análises|Baixo
5|Uso|Pacote de replicação|Um .zip com dados, scripts em R e versões dos pacotes|ST CA|I|Rodar no R e obter os mesmos números|M|Catálogo de análises|Baixo
5|Uso|Lista de verificação para revisores|O que foi feito e o que falta no relatório|BA ST|I|Critérios de Hair et al.|P|Catálogo de análises|Baixo
5|Uso|Instalar como aplicativo e usar sem internet|Abre pelo ícone, mesmo desligado da rede|BA|I|Abrir com a rede desligada|M||Médio: atualização de versão
5|Uso|Instaladores para Windows, Mac e Linux|Programa de computador completo|SP WP AD BA AV FP|I|Instalar em cada sistema|M|Instalar como aplicativo e usar sem internet|Médio: assinatura digital é paga
5|Uso|Mais idiomas|Espanhol primeiro; depois francês e alemão|SP OP ST|I|Revisão por falante nativo|M||Baixo
6|Estatística geral|Testes de comparação|Testes t, ANOVA, ANCOVA, MANOVA, medidas repetidas e não paramétricos|BA ST AV RR|W|Base do R|G|Pacotes R sob demanda|Baixo
6|Estatística geral|Correlação e tabelas cruzadas|Pearson, Spearman, Kendall, parcial, qui-quadrado e Fisher|BA ST AV RR|W|Base do R e ppcor|M|Pacotes R sob demanda|Baixo
6|Estatística geral|Análise fatorial exploratória|KMO, Bartlett, análise paralela e rotação|SP BA ST AV RR|W|psych e GPArotation|M|Pacotes R sob demanda|Baixo
6|Estatística geral|Confiabilidade e concordância|Ômega, ICC, kappa e Bland-Altman|BA ST RR|W|psych|P|Pacotes R sob demanda|Baixo
6|Estatística geral|Testes bayesianos|Teste t, correlação, ANOVA e regressão|BA ST RR|W|BayesFactor|M|Pacotes R sob demanda|Baixo
6|Estatística geral|Meta-análise|Efeitos fixos e aleatórios, funil e Egger|BA ST DR|W|metafor|M|Pacotes R sob demanda|Baixo
6|Estatística geral|Curva ROC, sobrevivência, séries e poder|Demais análises avulsas|BA ST|W|pROC, survival e pwr|M|Pacotes R sob demanda|Baixo
6|Estatística geral|Importância relativa e análise discriminante|Dominância, correlação canônica e discriminante|ST|W|MASS e base do R|M|Pacotes R sob demanda|Baixo
7|Modelos avançados|Simulação de Monte Carlo|Poder, viés e cobertura para o seu modelo|ST|N|cSEM e simulação em R|G|PLS consistente (PLSc)|Médio
7|Modelos avançados|PLS-SEM multinível|Pessoas dentro de grupos|ST|L|plssem|M|Pacotes R sob demanda|Médio: exige versão recente do plssem
7|Modelos avançados|Modelos longitudinais|Curva de crescimento, painel cruzado e invariância no tempo|WP ST AV RR|W|lavaan|G|CFA e CB-SEM|Médio
7|Modelos avançados|TRI, classes latentes e misturas|Teoria de resposta ao item e perfis|ST|W|mirt e poLCA|G|Pacotes R sob demanda|Médio
7|Modelos avançados|Redes psicológicas (prioridade da fase)|Rede de correlações parciais, centralidade, estabilidade, comunidades (EGA) e comparação de grupos|ST|N|qgraph, bootnet, EGAnet e NetworkComparisonTest|G|Catálogo de análises|Médio: bootstrap demorado e índices de centralidade instáveis
7|Modelos avançados|Regressão multinível|Interceptos e inclinações aleatórios|ST|W|lme4|M|Pacotes R sob demanda|Baixo
7|Modelos avançados|Inferência causal|Escore de propensão, diferenças em diferenças e sensibilidade|ST|W|MatchIt, fixest e did|G|Pacotes R sob demanda|Médio
7|Modelos avançados|SEM por partes, díades, RSA e hipóteses ordenadas|Análises especializadas do PLS Studio de Stol|ST|W|piecewiseSEM, restriktor e lavaan|G|CFA e CB-SEM|Médio
7|Modelos avançados|Invariância avançada|Alinhamento, MNLFA, DIF, dMACS e SEM local|ST RR|W|sirt e semTools|G|Invariância e multigrupo|Médio
7|Modelos avançados|Busca de especificação e modelos equivalentes|Testa variações do modelo CB-SEM|ST RR|W|lavaan e cSEM doModelSearch|M|CFA e CB-SEM|Médio
7|Modelos avançados|SEM regularizado e meta-analítico|Penalização e síntese de matrizes de estudos|ST|W|lslx e metaSEM|M|CFA e CB-SEM|Alto: metaSEM usa o OpenMx, ausente no navegador
7|Modelos avançados|SEM bayesiano, árvores de SEM e gêmeos|Modelos que dependem de Stan ou OpenMx|ST|L|blavaan, semtree e OpenMx|M|CFA e CB-SEM|Alto: só no R instalado
8|Pesquisa e colaboração|Montar e aplicar questionário|Criar perguntas, publicar o link e importar as respostas|OP DR|S|Resposta de teste chega à base|G||Alto: guarda dados de terceiros e envolve a LGPD
8|Pesquisa e colaboração|Contas e projetos na nuvem|Abrir o mesmo projeto em outro computador|OP ST|S|Teste com duas contas|G||Alto: contraria “os dados não saem do computador”
8|Pesquisa e colaboração|Edição por várias pessoas|Desenhar juntos em tempo real|ST|S|Teste com duas pessoas|G|Contas e projetos na nuvem|Alto: servidor permanente
8|Pesquisa e colaboração|Assistente de IA|Explica resultados e sugere modelo ou perguntas|OP DR AV|S|Respostas conferidas com o relatório|G|Catálogo de análises|Alto: custo por uso e envio de dados
8|Pesquisa e colaboração|Conexão com assistentes (MCP)|Usar a ferramenta a partir de um assistente externo|OP|L|Chamada de teste|M|Catálogo de análises|Médio
8|Pesquisa e colaboração|Análise de texto e bibliometria|Codificação, sentimentos e mapas de citação|AV DR|W|Pacotes R próprios|G|Pacotes R sob demanda|Alto: é outro produto
"""
CAMPOS = ['fase','area','recurso','serve','tem','motor','conf','tam','dep','risco']
R = [dict(zip(CAMPOS, l.split('|'))) for l in T.strip().splitlines()]
for i, r in enumerate(R, 1):
    assert len(r) == 10, r
    r['id'] = f'R{i:03d}'; r['fase'] = int(r['fase']); r['tem'] = r['tem'].split()
nomes = {r['recurso']: r for r in R}
assert len(nomes) == len(R)
for r in R:
    ds = [d for d in r['dep'].split('; ') if d]
    for d in ds:
        assert d in nomes, d
        assert (nomes[d]['fase'], nomes[d]['id']) < (r['fase'], r['id']) or nomes[d]['fase'] == r['fase'], (r['recurso'], d)
    r['dep'] = ', '.join(nomes[d]['id'] for d in ds)
FERR = [('SP','SmartPLS'),('WP','WarpPLS'),('AD','ADANCO'),('BA','BabPls'),('XA','PLS-Studio (Xavier)'),('ST','PLS Studio (Stol)'),('OP','OpenPLS'),('CA','CANCHARI'),('AV','AnalyVa'),('FP','FreePLS'),('DR','Data Analysis Robot'),('RR','R, JASP e jamovi')]
MOTOR = {'N':'Núcleo próprio','W':'R no navegador','L':'R instalado','I':'Interface','S':'Servidor'}
LINHAS = {'P':150,'M':400,'G':900}
FASES = [
 (0,'Base','Preparar a ferramenta para receber dezenas de análises sem ficar pesada','1.1'),
 (1,'O que falta para igualar','SRMR, PLSc, ordem superior, BCa, Word e SPSS','1.1'),
 (2,'Grupos, predição e relações','Multigrupo, MICOM, IPMA, NCA, CVPAT e não linear','1.2'),
 (3,'Robustez e segmentação','Cópula, CTA, FIMIX, POS, GSCA e fsQCA','1.3'),
 (4,'CB-SEM, regressão e PROCESS','lavaan dentro da página','2.0'),
 (5,'Dados, aparência e uso','Preparar dados, estilos, versões, replicação e aplicativo','2.1'),
 (6,'Estatística geral','O que se faz hoje no SPSS e no JASP','2.2'),
 (7,'Modelos avançados','Redes psicológicas primeiro; depois Monte Carlo, longitudinal, TRI e multinível','3.0'),
 (8,'Pesquisa e colaboração','Depende de servidor, exceto a conexão MCP e a análise de texto','A decidir'),
]
