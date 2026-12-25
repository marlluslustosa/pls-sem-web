"""Gera comparativo-softwares-pls.html; o PDF sai dele pelo Chromium."""
from html import escape
css = """@page{size:A4 landscape;margin:14mm 13mm}*{box-sizing:border-box}body{font:10.3pt/1.4 Carlito,Calibri,sans-serif;color:#1d2430;margin:0}
ol{margin:2pt 0 4pt}h1{font-size:21pt;line-height:1.15;margin:0 0 4pt;color:#12324f}h2{font-size:14.5pt;color:#12324f;margin:18pt 0 5pt;break-after:avoid}h3{font-size:11.5pt;margin:11pt 0 3pt;break-after:avoid}
p{margin:0 0 6pt;max-width:215mm}ul{margin:2pt 0 7pt;padding-left:15pt}li{margin:.5pt 0;max-width:215mm}.by{color:#59657a;margin-bottom:10pt}
table{border-collapse:collapse;width:100%;font-size:8.6pt;line-height:1.3;margin:4pt 0 8pt}th,td{border:.5pt solid #b9c3d0;padding:3pt 4.5pt;text-align:left;vertical-align:top}thead{display:table-header-group}tr{break-inside:avoid}
th{background:#12324f;color:#fff}td:first-child{font-weight:700}.ours{background:#e8f2fa}.m td:not(:first-child),.m th:not(:first-child){text-align:center}.s{color:#0b6b3a;font-weight:700}.n{color:#a3261b;font-weight:700}.q{color:#6b7280}
.box{border-left:3pt solid #12324f;background:#f1f5f9;padding:7pt 10pt;margin:6pt 0 9pt;break-inside:avoid}.cap{font-weight:700;margin:9pt 0 2pt;break-after:avoid}.nota{font-size:8.6pt;color:#4a5568}.duo{display:grid;grid-template-columns:1fr 1fr;gap:12pt}.ref p{font-size:9pt;margin-bottom:4pt;max-width:none;overflow-wrap:anywhere}"""
def table(head, rows, cls=''):
    h = ''.join(f'<th>{c}</th>' for c in head)
    b = ''.join(f'<tr{" class=ours" if r[0].startswith("PLS-SEM Web (nossa)") else ""}>' + ''.join(f'<td>{c}</td>' for c in r) + '</tr>' for r in rows)
    return f'<table class="{cls}"><thead><tr>{h}</tr></thead><tbody>{b}</tbody></table>'

A = [
['PLS-SEM Web (nossa)','Navegador; R local opcional','No computador do usuário [T]','Grátis; GPL-3','Português e inglês','21 modelos de referência contra o seminr 2.5.0, diferença relativa até 1e-7. Feita por nós [C]'],
['SmartPLS 4','Programa: Windows, macOS, Linux','No computador','EUR 600 por ano e assento, 50% de desconto acadêmico. Estudante: grátis, até 100 casos e com métodos cortados [F]','Não verificado','Referência do mercado; métodos com literatura revisada por pares [A]'],
['WarpPLS 8','Programa: Windows','No computador','US$ 226 por ano; teste de 3 meses [F]','Inglês','Não verificado'],
['ADANCO 2.4','Programa: Windows, macOS','No computador','Grátis para pessoa física (PPL3a); instituição precisa de outra licença [F]','Não verificado','Não verificado'],
['AnalyVa','Programa: Windows, macOS','No computador','US$ 7 por mês, US$ 70 por ano ou US$ 499 vitalícia [F]','Não verificado','Contra o SmartPLS 4, em uma base (n = 344) e sem o bootstrapping. Feita pelos autores do programa; sem revisão por pares [A]'],
['FreePLS','Programa: Electron','No computador [F]','Grátis; CC BY-NC 4.0 (não permite uso comercial)','Indonésio','Não declarada'],
['BabPls (antes YouPls)','Navegador; também instalável','No computador do usuário [T]','Grátis; MIT','Árabe e inglês','Contra implementação própria em NumPy, até 1e-6 [F]'],
['PLS-Studio, de B. Xavier','Navegador','No computador do usuário [T]','Grátis, com anúncios; código aberto não declarado','Inglês','Não declarada'],
['PLS Studio, de K.-J. Stol','Navegador (webR); auxiliar opcional para R local','No computador do usuário [C]','Grátis; GPL-2 ou posterior','Inglês','A mais extensa: seminr, cSEM, lavaan, plspm e resultados publicados [C]'],
['OpenPLS','Site com conta; também instalável em servidor próprio','Dados guardados no Google Cloud na versão hospedada [F]','Grátis; motor GPL-3','Oito, com português do Brasil','“Validado contra o SmartPLS 4”, sem números na página [F]'],
['CANCHARI PLS-SEM PRO','Site em Shiny','Servidor [T]','Grátis; código aberto','Espanhol e outros','Contra o SmartPLS 4, diferença até 0,001 [S]'],
['Data Analysis Robot','Site em Python; versão para Windows','Servidor; diz não guardar o arquivo [F]','Grátis para uso acadêmico','Turco e inglês','Não declarada'],
['cSEMGUI e ShinyPLSp','Shiny, abertos a partir do R','No computador, com R instalado','Grátis; cSEMGUI é MIT','Inglês','cSEMGUI: uma base contra o SmartPLS 4 [F]. O ShinyPLSp exporta script em R [F]'],
['JASP (módulo SEM)','Programa livre','No computador','Grátis','Não verificado','Calcula com o pacote cSEM [C]; o modelo é escrito em sintaxe, sem desenho'],
['jamovi (Composite-SEM)','Módulo de programa livre','No computador','Grátis','Não verificado','Calcula principalmente com o cSEM [F]'],
['seminr, cSEM, plspm (R)','Pacotes; exigem programar','No computador','Grátis; código aberto','Inglês','São a base usada para validar várias das outras'],
['plssem (Stata)','Pacote; exige Stata 17','No computador','Pacote grátis; Stata é pago','Inglês','Artigo no Journal of Statistical Software [A]'],
]
S,N,Q='<span class=s>Sim</span>','<span class=n>Não</span>','<span class=q>n.e.</span>'
M = [
['Desenho do modelo']+[S]*7,
['Bootstrapping']+[S]*7,
['HTMT',S,S,N,S,S,S,S],
['Mediação e efeitos indiretos',S,S,N,S,S,S,S],
['Moderação',S,S,N,S,S,S,S],
['PLSpredict',S,S,N,S,S,S,S],
['PLS consistente (PLSc)',N,S,S,S,S,S,S],
['Constructos de ordem superior',N,S,N,S,S,S,S],
['Multigrupo e MICOM',N,S,N,S,S,S,S],
['IPMA',N,S,N,S,S,S,S],
['FIMIX (segmentação)',N,S,N,S,S,S,S],
['Ajuste do modelo (SRMR)',N,S,N,S,S,S,S],
['CVPAT',N,S,N,S,S,Q,S],
['Cópula gaussiana',N,S,N,S,S,Q,S],
['NCA',N,S,N,S,S,S,Q],
['CB-SEM no mesmo programa',N,S,S,S,N+'<br>(outro app do site)',S,Q],
['Importa SPSS (.sav)',N,S,N,S,N,S,S],
['Código R que refaz a análise',S,Q,Q,Q,Q,S,Q],
['seminr rodando dentro da página',S,Q,Q,Q,Q,S,Q],
['Histórico da análise',S+'<br>cada ação, com data e hora',Q,Q,Q,Q,S+'<br>versões do modelo e análises',Q],
['Relatório','Excel, HTML; passos em PDF e ODT (ABNT)','Excel, HTML','Não exporta','Excel, HTML, texto APA','Word, Excel, HTML, LaTeX','HTML, Word, script R','PDF, Excel, LaTeX'],
['Interface em português',S,Q,Q,Q,Q,Q,S],
]
def pc(t,pro,con,vs): return f'<tr><td>{t}</td><td>{pro}</td><td>{con}</td><td>{vs}</td></tr>'
PC = ''.join(pc(*x) for x in [
('SmartPLS 4','Mais de 40 métodos; padrão nos artigos e nos livros de Hair; suporte pago.','Preço. A licença de estudante não inclui HTMT, mediação, moderação, PLSpredict nem exportação de relatório.','Ele ganha em métodos e reconhecimento. Ganhamos do plano de estudante no uso comum de dissertação, sem limite de casos.'),
('WarpPLS','Relações não lineares; colinearidade completa, usada para viés do método comum.','Pago; só Windows; interface por etapas. A versão 8 é de 2022.','Ele ganha se a hipótese é não linear. Ganhamos em acesso e facilidade de instalar.'),
('ADANCO','Grátis para pessoa física; PLSc por padrão; testes de ajuste; análise confirmatória de compósitos.','Exige instalação; foco confirmatório.','Ele ganha em modelos de fator comum e em ajuste. Ganhamos em uso sem instalar e no relatório com critérios de leitura.'),
('AnalyVa','Junta PLS-SEM, CB-SEM, estatística geral e análise de texto.','Pago; validação só pelos próprios autores.','Ele cobre mais áreas. Somos gratuitos e de código aberto.'),
('BabPls','Aberto, sem servidor, funciona sem internet, cobertura declarada próxima à do SmartPLS Enterprise.','Validação própria, sem confronto declarado com seminr ou SmartPLS; sem português; projeto de novembro de 2026.','<b>Concorrente direto.</b> Ele ganha com folga em métodos. Ganhamos na conferência com o seminr, no código R e no português.'),
('PLS-Studio (Xavier)','Sem conta; muitos métodos; fsQCA sobre os escores; tabelas em Word.','Só inglês; página com anúncios e rastreadores; validação e código não publicados.','<b>Concorrente direto.</b> Ele ganha em métodos e em Word. Ganhamos em transparência do código e da validação.'),
('PLS Studio (Stol)','Usa os próprios pacotes R; exporta script e pacote de replicação; histórico de versões; colaboração; validação exemplar.','Não encontramos site público: hoje exige instalar pelo código. A primeira conta com R baixa centenas de MB. Muito amplo para iniciante.','<b>O mais próximo da nossa proposta, e o mais completo.</b> Ganhamos em estar no ar, na leveza, no português e no foco em PLS-SEM.'),
('OpenPLS','Português; muitos métodos; assistente de IA; questionários; servidor próprio possível.','Exige conta; na versão hospedada, os dados ficam na nuvem.','Ele ganha em métodos e recursos. Ganhamos em privacidade e em uso sem cadastro.'),
('CANCHARI','Artigo em revista (SoftwareX); multigrupo, MICOM e cópula; relatório APA em Word.','Dados vão a um servidor; modelo descrito por formulário, sem desenho [S].','Ele ganha em métodos e em já ter artigo. Ganhamos em desenho e privacidade.'),
('JASP e jamovi','Projetos consolidados, livres, com outras análises estatísticas.','Exigem instalação; o JASP pede o modelo em sintaxe.','Eles ganham para quem já os usa. Ganhamos no desenho e nos critérios de leitura.'),
('Pacotes R e Stata','Máxima flexibilidade e reprodutibilidade.','Exigem programar.','Eles ganham para quem programa. Oferecemos o código seminr pronto como ponte.'),
])
R = [
'CANCHARI-PRECIADO, M. A. CANCHARI PLS-SEM PRO: a reproducible web-based application for partial least squares structural equation modeling. <b>SoftwareX</b>, v. 34, 102718, 2026. DOI: 10.1016/j.softx.2026.102718. [resumo]',
'CHEAH, J.-H.; MAGNO, F.; CASSIA, F. Reviewing the SmartPLS 4 software: the latest features and enhancements. <b>Journal of Marketing Analytics</b>, v. 12, n. 1, p. 97-107, 2024. DOI: 10.1057/s41270-023-00266-y. [resumo]',
'CHUAH, F. <i>et al.</i> PLS-SEM using R: an introduction to cSEM and SEMinR. <b>Journal of Applied Structural Equation Modeling</b>, v. 5, n. 2, p. 1-35, 2021. DOI: 10.47263/JASEM.5(2)01. [texto completo]',
'DEMIR, S.; UŞAK, M. Analyzing the implementation of PLS-SEM in educational technology research: a review of the past 10 years. <b>Sage Open</b>, v. 15, n. 2, 2025. DOI: 10.1177/21582440251345950. [resumo]',
'HWANG, H.; CHO, G.; CHOO, H. GSCA Pro: free stand-alone software for structural equation modeling. <b>Structural Equation Modeling</b>, v. 31, n. 4, p. 696-711, 2024. DOI: 10.1080/10705511.2023.2272294. [registro]',
'MEMON, M. A. <i>et al.</i> PLS-SEM statistical programs: a review. <b>Journal of Applied Structural Equation Modeling</b>, v. 5, n. 1, p. i-xiv, 2021. DOI: 10.47263/JASEM.5(1)06. [texto completo]',
'SAKARIA, D.; MAAT, S. M.; MOHD MATORE, M. E. E. Examining the optimal choice of SEM statistical software packages for sustainable mathematics education: a systematic review. <b>Sustainability</b>, v. 15, n. 4, 3209, 2023. DOI: 10.3390/su15043209. [trechos do texto]',
'SARSTEDT, M.; CHEAH, J.-H. Partial least squares structural equation modeling using SmartPLS: a software review. <b>Journal of Marketing Analytics</b>, v. 7, n. 3, p. 196-202, 2019. DOI: 10.1057/s41270-019-00058-3. [resumo]',
'SARSTEDT, M. <i>et al.</i> Progress in partial least squares structural equation modeling use in marketing research in the last decade. <b>Psychology &amp; Marketing</b>, v. 39, n. 5, p. 1035-1064, 2022. DOI: 10.1002/mar.21640. [trecho em busca]',
'TEMME, D.; KREIS, H.; HILDEBRANDT, L. <b>PLS path modeling: a software review</b>. Berlin: Humboldt-Universität, 2006. https://edoc.hu-berlin.de/handle/18452/4666. [resumo]',
'VENTURINI, S.; MEHMETOGLU, M. plssem: a Stata package for structural equation modeling with partial least squares. <b>Journal of Statistical Software</b>, v. 88, n. 8, p. 1-35, 2019. DOI: 10.18637/jss.v088.i08. [registro]',
]
W = [('SmartPLS, preços e planos','https://smartpls.com/pricing/'),('SmartPLS, técnicas','https://smartpls.com/documentation/algorithms-and-techniques'),('WarpPLS','https://www.scriptwarp.com/warppls/'),('WarpPLS, preço','https://scriptwarp.com/buy/warppls.htm'),('ADANCO','https://www.utwente.nl/en/et/dpm/chair/pmr/ADANCO/'),('AnalyVa','https://analyva.com/'),('AnalyVa, validação (preprint de Bouzar e El Idrissi)','https://papers.ssrn.com/sol3/papers.cfm?abstract_id=7174458'),('FreePLS','https://github.com/faruq1997/freepls'),('BabPls','https://github.com/motqenacademy-droid/babpls'),('PLS-Studio, de Xavier','https://freestatisticaltools.com/pls-sem/'),('PLS Studio, de Stol','https://github.com/stolucc/pls-studio'),('OpenPLS','https://openpls.app/'),('OpenPLS, privacidade','https://openpls.app/privacy/'),('CANCHARI','https://canchari.shinyapps.io/pls-sem-app/'),('Data Analysis Robot','https://plssem.com/en/'),('cSEMGUI','https://github.com/waqasalimangla/cSEMGUI'),('ShinyPLSp','https://github.com/patricioramirezcorrea/ShinyPLSp'),('JASP, módulo SEM','https://github.com/jasp-stats/jaspSem'),('Composite-SEM para jamovi','https://github.com/AbdullahAlarfaj101/Composite-SEM'),('seminr','https://cran.r-project.org/package=seminr'),('cSEM','https://cran.r-project.org/package=cSEM'),('plspm','https://cran.r-project.org/package=plspm'),('plssem','https://github.com/sergioventurini/plssem'),('PLS-SEM Web','https://github.com/marlluslustosa/pls-sem-web')]
body = f"""<h1>Programas para PLS-SEM: revisão e comparação com o PLS-SEM Web</h1><p class=by>Marllus Lustosa · 24 de dezembro de 2026</p>
<div class=box><p><b>Conclusão.</b> O PLS-SEM Web é competitivo em acesso, privacidade, conferência dos resultados e uso em português. Perde em quantidade de métodos: faltam PLSc, ordem superior, multigrupo, IPMA e SRMR, que os concorrentes diretos já oferecem.</p>
<p><b>Rodar no navegador, sem servidor, não é inovação exclusiva.</b> BabPls, PLS-Studio (Xavier) e PLS Studio (Stol) também fazem isso. O último ainda roda o seminr na página, exporta código R e guarda um histórico das análises.</p>
<p><b>O que ainda sustenta a contribuição é o conjunto:</b> registro de cada ação do usuário com documento em formato ABNT, conferência do próprio modelo com o seminr em um comando, critérios de leitura com a página da fonte, português, código aberto e site já no ar. Não encontramos outra ferramenta com todos esses itens. Isso não prova que não exista.</p></div>
<h2>1. Como a revisão foi feita</h2>
<p>As buscas foram feitas em 24/12/2026, na web, no GitHub, no Crossref e no OpenAlex. Entraram programas que estimam modelos PLS-SEM e têm interface gráfica, no navegador ou no computador. Pacotes de R e Stata entraram como referência. Não houve busca em Scopus nem Web of Science, portanto <b>esta não é uma revisão sistemática</b>.</p>
<p>O autor desta comparação é o autor do PLS-SEM Web, o que é um conflito de interesse. Por isso, cada informação sensível traz a origem: <b>[T]</b> testado por nós; <b>[C]</b> lido no código ou na documentação técnica; <b>[F]</b> declarado pelo fornecedor; <b>[A]</b> artigo ou preprint; <b>[S]</b> fonte secundária, a confirmar.</p>
<p>No teste [T], a base pública de reputação corporativa foi importada no BabPls e no PLS-Studio de Xavier, e os pedidos de rede foram registrados: nenhum levou os dados. No CANCHARI, observou-se só a abertura da página. <b>Não comparamos resultados numéricos nem velocidade entre os programas.</b></p>
<h2>2. O que a literatura diz</h2>
<ul><li><b>Existe pouca comparação de programas.</b> Temme, Kreis e Hildebrandt (2006) compararam os da época e viram que os sinais de pesos, cargas e caminhos podiam mudar de um programa para outro.</li>
<li><b>A principal revisão com vários programas cobre só três.</b> Memon et al. (2021) descrevem SmartPLS, WarpPLS e ADANCO, com informações passadas pelos próprios desenvolvedores. É um editorial descritivo, sem teste numérico, e não cobre nenhuma ferramenta de navegador.</li>
<li><b>O SmartPLS domina.</b> Em educação matemática, 23 estudos o usaram, contra 2 com WarpPLS e 1 com plspm (Sakaria; Maat; Mohd Matore, 2023). Em marketing, seriam 166 estudos, 69,5% do total (Sarstedt et al., 2022) [S]. Em tecnologia educacional, Demir e Uşak (2025) descrevem o domínio como conformidade, e não diversidade.</li>
<li><b>Os preços subiram.</b> Memon et al. (2021) registram o SmartPLS acadêmico a EUR 220 por ano e o WarpPLS a US$ 127. Hoje são EUR 300 (EUR 600 com 50% de desconto) e US$ 226. O ADANCO fez o caminho contrário e ficou grátis para pessoa física.</li>
<li><b>As ferramentas de navegador são recentes.</b> O CANCHARI é a única delas para a qual encontramos artigo em revista (2026). BabPls e PLS Studio (Stol) têm repositórios criados entre outubro e novembro de 2026.</li>
<li><b>Lacuna.</b> Não encontramos estudo independente que compare numericamente as ferramentas de navegador entre si e com o SmartPLS e o seminr. É uma oportunidade de artigo.</li></ul>
<h2>3. Panorama dos programas</h2><p class=cap>Tabela 1. Tipo, local do cálculo, custo e validação</p>
{table(['Programa','Tipo','Onde calcula','Custo e licença','Idiomas','Validação e quem a fez'],A)}
<p class=nota>Fora da tabela: Explonia e NAVAL-SEM, cujas páginas não abriram; QuickPLS e Metis, citados só em fóruns; GSCA Pro, que usa outro método (GSCA). Há também um projeto homônimo do nosso, <i>luongvanminh2024/pls-sem-web</i>, em desenvolvimento, que calcula em servidor com o seminr.</p>
<h2>4. Métodos e recursos</h2><p class=cap>Tabela 2. Nossa ferramenta, o SmartPLS e os concorrentes mais próximos</p>
{table(['Recurso','PLS-SEM Web (nossa)','SmartPLS 4 pago','SmartPLS estudante','BabPls','PLS-Studio (Xavier)','PLS Studio (Stol)','OpenPLS'],M,'m')}
<p class=nota>n.e.: não encontrado nas páginas, na documentação ou no código consultado; não significa que não exista. Fora a primeira coluna, “Sim” indica recurso declarado, e não testado por nós.</p>
<h2>5. Prós e contras de cada um</h2><p class=cap>Tabela 3. Comparação direta com o PLS-SEM Web</p>
<table><thead><tr><th style="width:12%">Programa</th><th style="width:29%">Prós</th><th style="width:28%">Contras</th><th>Diante da nossa</th></tr></thead><tbody>{PC}</tbody></table>
<h2 style="break-before:page">6. Prós e contras do PLS-SEM Web</h2>
<div class=duo><div><h3>Prós</h3><ul><li>Abre no navegador, sem instalar, sem conta e sem limite de casos imposto.</li><li>Os dados não saem do computador. Testamos com a internet desligada: bootstrapping e PLSpredict funcionaram.</li><li>Primeira visita leve: 0,57 MB. O R só é baixado se o usuário pedir.</li><li>O usuário pode conferir o próprio modelo com o seminr e levar o código R.</li><li>Cada ação fica registrada e vira documento em PDF ou ODT, no formato ABNT.</li><li>Critérios de Hair et al. com a página da fonte, ao lado dos resultados.</li><li>Tutorial e nove vídeos, em português e inglês.</li><li>Código aberto (GPL-3).</li></ul></div>
<div><h3>Contras</h3><ul><li>Faltam PLSc, ordem superior, multigrupo e MICOM, IPMA, FIMIX, SRMR, CVPAT, cópula e NCA.</li><li>Não importa arquivos do SPSS nem exporta relatório em Word.</li><li>O bootstrapping traz só o intervalo percentil, sem BCa.</li><li>A validação foi feita por nós; falta avaliação independente.</li><li>Não há artigo publicado que o usuário possa citar.</li><li>Tem um só mantenedor e ainda não tem base de usuários.</li><li>Não foi testado no Safari.</li></ul></div></div>
<h2 style="margin-top:9pt">7. Qual usar</h2><ul><li><b>Dissertação com modelo comum</b> (mediação, moderação, PLSpredict), em português e sem orçamento: PLS-SEM Web.</li><li><b>Multigrupo, IPMA ou ordem superior sem pagar:</b> BabPls ou PLS-Studio (Xavier), conferindo os números em R.</li><li><b>Exigência de programa consagrado ou métodos avançados com suporte:</b> SmartPLS pago.</li><li><b>Fator comum e teste de ajuste:</b> ADANCO, ou cSEM no R.</li><li><b>Relações não lineares:</b> WarpPLS.</li></ul>
<h2 style="margin-top:9pt">8. O que fazer para a ferramenta avançar</h2><ol><li><b>SRMR, PLSc e ordem superior</b>, nessa ordem. São lacunas que todos os concorrentes diretos já cobrem.</li><li><b>Multigrupo com MICOM, depois IPMA.</b></li><li><b>Relatório em Word e importação de SPSS.</b></li><li><b>Um artigo com comparação numérica</b> entre as ferramentas, com a mesma base e o mesmo modelo, que preencheria a lacuna da seção 2.</li></ol>
<div class=box><p><b>Frase segura para divulgação:</b> “Ferramenta aberta de PLS-SEM, em português e inglês, que calcula no navegador sem enviar os dados, permite conferir o modelo com o seminr e documenta cada passo da análise.” Evite “primeira”, “única” e “melhor que o SmartPLS”.</p></div>
<h2 style="break-before:page">Referências</h2><p class=nota>Entre colchetes, o que foi de fato lido de cada obra.</p><div class=ref>{''.join(f'<p>{r}</p>' for r in R)}</div>
<h3>Páginas consultadas em 24/12/2026</h3><div class=ref style="columns:2">{''.join(f'<p>{escape(n)}: {u}</p>' for n,u in W)}</div>"""
open('comparativo-softwares-pls.html','w').write(f'<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="author" content="Marllus Lustosa"><title>Programas para PLS-SEM: revisão e comparação com o PLS-SEM Web</title><style>{css}</style></head><body>{body}</body></html>')
