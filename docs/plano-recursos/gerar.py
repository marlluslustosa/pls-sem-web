"""Gera a planilha e o relatório do plano a partir de recursos.py."""
from html import escape as e
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.formatting.rule import CellIsRule, FormulaRule
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter as L
from recursos import R, FERR, MOTOR, FASES, LINHAS
AUTOR = 'Marllus Lustosa'
AZ, CL = PatternFill('solid', fgColor='12324F'), PatternFill('solid', fgColor='E8F2FA')
fina = Side(style='thin', color='C9D1DB'); BD = Border(fina, fina, fina, fina)
wb = Workbook()
def folha(nome, cab, linhas, larg, topo=1):
    ws = wb.create_sheet(nome)
    for j, c in enumerate(cab, 1): ws.cell(topo, j, c)
    for i, l in enumerate(linhas, topo + 1):
        for j, v in enumerate(l, 1): ws.cell(i, j, v)
    for row in ws.iter_rows(min_row=topo, max_row=topo + len(linhas), max_col=len(cab)):
        for c in row:
            c.border = BD; c.alignment = Alignment(wrap_text=True, vertical='top'); c.font = Font(name='Calibri', size=10)
    for c in ws[topo]:
        if c.column <= len(cab): c.fill = AZ; c.font = Font(name='Calibri', size=10, bold=True, color='FFFFFF'); c.alignment = Alignment(wrap_text=True, vertical='center')
    for j, w in enumerate(larg, 1): ws.column_dimensions[L(j)].width = w
    ws.sheet_view.showGridLines = False
    ws.page_setup.orientation = 'landscape'; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0; ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.print_title_rows = f'{topo}:{topo}'
    return ws
# R033 ficou de fora da 1.2: a literatura recomenda os dois estágios, que a ferramenta já usa.
# R002 espera a primeira análise que rode em R no navegador. Em R011, R012 e R015 ficou uma parte de fora, por simplicidade.
PRONTO = {f'R{i:03d}' for i in [1, 3, 4, 5, 6, 7, 8, 9, 10, 14, 16, 17, 19, *range(20, 33), 34, 35, 36, 37, *range(39, 47), 49, 51, *range(52, 57), *range(58, 64), 65, 68, *range(70, 75), *range(77, 95)]}; PARTE = {'R095', 'R096', 'R057', 'R064', 'R066', 'R067', 'R069', 'R011', 'R012', 'R013', 'R015', 'R018', 'R038', 'R047', 'R048'}
TAM = {'P': 'Pequeno', 'M': 'Médio', 'G': 'Grande'}
cab = ['ID', 'Fase', 'Área', 'Recurso', 'Para que serve', 'Situação', 'Onde calcula', 'Como conferir', 'Tamanho', 'Depende de', 'Risco', 'Quantas têm'] + [n for _, n in FERR]
n0, n1 = 2, len(R) + 1
c0, c1 = L(13), L(12 + len(FERR))
linhas = [[r['id'], r['fase'], r['area'], r['recurso'], r['serve'], 'Pronto' if r['id'] in PRONTO else 'Fazendo' if r['id'] in PARTE else 'A decidir' if r['motor'] == 'S' else 'A fazer', MOTOR[r['motor']], r['conf'], TAM[r['tam']], r['dep'], r['risco'],
           f'=COUNTIF({c0}{i}:{c1}{i},"Sim")'] + ['Sim' if k in r['tem'] else None for k, _ in FERR] for i, r in enumerate(R, n0)]
ws = folha('Recursos', cab, linhas, [7, 6, 19, 32, 42, 11, 15, 33, 10, 13, 32, 9] + [10.5] * len(FERR))
ws.freeze_panes = 'E2'; ws.auto_filter.ref = f'A1:{c1}{n1}'; ws.row_dimensions[1].height = 42
for i in range(n0, n1 + 1):
    ws.cell(i, 4).font = Font(name='Calibri', size=10, bold=True)
    for j in (1, 2, 6, 9, 12, *range(13, 13 + len(FERR))): ws.cell(i, j).alignment = Alignment(horizontal='center', vertical='top', wrap_text=True)
dv = DataValidation(type='list', formula1='"A fazer,Fazendo,Pronto,A decidir,Não fazer"', allow_blank=False); ws.add_data_validation(dv); dv.add(f'F{n0}:F{n1}')
cor = lambda h: PatternFill('solid', bgColor=h)
for v, h in (('Pronto', 'BFE5CC'), ('Fazendo', 'FFE9A8'), ('A decidir', 'F9D2B4'), ('Não fazer', 'DDDDDD')): ws.conditional_formatting.add(f'F{n0}:F{n1}', CellIsRule(operator='equal', formula=[f'"{v}"'], fill=cor(h)))
ws.conditional_formatting.add(f'{c0}{n0}:{c1}{n1}', CellIsRule(operator='equal', formula=['"Sim"'], fill=cor('D5EEDD')))
ws.conditional_formatting.add(f'K{n0}:K{n1}', FormulaRule(formula=[f'LEFT(K{n0},4)="Alto"'], fill=cor('F6C9C4')))
# Resumo
rs = wb.create_sheet('Resumo', 0); rs.sheet_view.showGridLines = False
rs['A1'] = 'PLS-SEM Web: plano para cobrir os recursos dos concorrentes'; rs['A1'].font = Font(name='Calibri', size=15, bold=True, color='12324F')
rs['A2'] = f'{AUTOR}, 24/12/2026. Mude a Situação na aba Recursos; este resumo se atualiza.'; rs['A2'].font = Font(name='Calibri', size=10, color='59657A')
h = ['Fase', 'Nome', 'O que entra', 'Versão', 'Recursos', 'Prontos', 'Fazendo', 'A decidir', 'Pronto (%)']
for j, c in enumerate(h, 1): x = rs.cell(4, j, c); x.fill = AZ; x.font = Font(name='Calibri', bold=True, color='FFFFFF', size=10); x.border = BD
rg = lambda c: f'Recursos!${c}${n0}:${c}${n1}'
for i, (f, n, d, v) in enumerate(FASES, 5):
    vals = [f, n, d, v, f'=COUNTIF({rg("B")},A{i})'] + [f'=COUNTIFS({rg("B")},$A{i},{rg("F")},"{s}")' for s in ('Pronto', 'Fazendo', 'A decidir')] + [f'=IF(E{i}=0,0,F{i}/E{i})']
    for j, x in enumerate(vals, 1): rs.cell(i, j, x)
t = 5 + len(FASES)
for j, x in enumerate([None, 'Total', None, None] + [f'=SUM({c}5:{c}{t-1})' for c in 'EFGH'] + [f'=IF(E{t}=0,0,F{t}/E{t})'], 1): rs.cell(t, j, x)
for row in rs.iter_rows(min_row=5, max_row=t, max_col=9):
    for c in row: c.border = BD; c.font = Font(name='Calibri', size=10, bold=c.row == t); c.alignment = Alignment(wrap_text=True, vertical='top', horizontal='center' if c.column not in (2, 3) else None)
    row[8].number_format = '0%'
q = t + 3
for j, c in enumerate(['Concorrente', None, 'Recursos do plano que ele já tem'], 1):
    if c: rs.cell(q, j, c)
for j in (1, 2, 3): x = rs.cell(q, j); x.fill = AZ; x.font = Font(name='Calibri', bold=True, color='FFFFFF', size=10); x.border = BD
rs.merge_cells(start_row=q, start_column=1, end_row=q, end_column=2)
for i, (k, n) in enumerate(FERR, q + 1):
    rs.cell(i, 1, n); rs.merge_cells(start_row=i, start_column=1, end_row=i, end_column=2)
    col = L(13 + i - q - 1); rs.cell(i, 3, f'=COUNTIF(Recursos!${col}${n0}:${col}${n1},"Sim")')
    for j in (1, 2, 3): rs.cell(i, j).border = BD; rs.cell(i, j).font = Font(name='Calibri', size=10); rs.cell(i, j).alignment = Alignment(horizontal='left')
for c, w in zip('ABCDEFGHI', (7, 30, 58, 10, 10, 9, 9, 10, 11)): rs.column_dimensions[c].width = w
rs.page_setup.orientation = 'landscape'; rs.page_setup.fitToHeight = 0; rs.sheet_properties.pageSetUpPr.fitToPage = True
JA = [('Dados', 'CSV e XLSX, vírgula decimal, códigos de ausente, descritivas, correção de célula'), ('Modelo', 'Desenho por arrastar, reflexivo e formativo, item único, moderação em dois estágios, tabela de hipóteses, vários modelos, desfazer'), ('Cálculo', 'Algoritmo PLS com ponderação por caminhos ou fatorial; média ou exclusão para ausentes'), ('Inferência', 'Bootstrapping percentil, uni ou bicaudal, até 50.000 subamostras, com semente'), ('Predição', 'PLSpredict com Q², RMSE, MAE e modelo linear'), ('Qualidade', 'Cargas, pesos, alfa, rho_A, rho_C, AVE, HTMT, Fornell-Larcker, cargas cruzadas, VIF, R², f²'), ('Relações', 'Efeitos indiretos e totais, mediação com VAF, inclinações da moderação'), ('Saída', 'Excel, HTML, SVG, PNG, código seminr, projeto .plsweb'), ('Registro', 'Cada ação guardada; documento dos passos em PDF e ODT, no formato ABNT'), ('R', 'Console R na página, conferência com o seminr e R instalado opcional'), ('Ajuda', 'Tutorial, nove vídeos em português e inglês, critérios com a página da fonte')]
folha('O que já temos', ['Área', 'Recursos prontos na versão 1.0'], JA, [18, 110])
DEC = [('D1', 'Recursos com servidor (fase 8)', 'Questionário, contas, edição conjunta e assistente de IA guardam ou enviam dados. Isso muda a promessa “os dados não saem do computador”, gera custo mensal e obrigações da LGPD.', 'Deixar para depois. Se fizer, separar da ferramenta e desligado por padrão.'), ('D2', 'Estatística geral e modelos avançados (fases 6 e 7)', 'Não são PLS-SEM. Podem confundir quem vem do SmartPLS.', 'Fazer em um menu à parte, “Outras análises”, baixado só quando usado.'), ('D3', 'Instaladores para computador', 'A assinatura digital do Windows e da Apple é paga. Sem ela, o sistema mostra aviso de segurança.', 'Começar por “Instalar aplicativo” do navegador, sem custo.'), ('D4', 'Conferência com o SmartPLS', 'Nem tudo tem referência em R. O teste grátis do SmartPLS dura 30 dias e vale uma vez por computador.', 'Você instala o teste perto do fim da fase 3 e exporta os resultados dos exemplos.')]
folha('Decisões', ['ID', 'Assunto', 'O que está em jogo', 'Recomendação'], DEC, [7, 38, 75, 60])
LER = [('Quem tem', '“Sim” quando o recurso apareceu na página, na documentação ou no código consultado em 24/12/2026. Célula vazia é “não encontrado”, e não “não tem”. Quase tudo é declarado pelo fornecedor.'), ('Agrupamento', 'Recursos parecidos ficam na mesma linha. “Sim” pode significar parte da linha. As análises muito específicas do PLS Studio de Stol foram reunidas nas fases 6 e 7.'), ('Não verificados', 'Explonia, NAVAL-SEM, QuickPLS e Metis não puderam ser lidos; o que só eles tiverem não está aqui. Do SmartPLS, WarpPLS, ADANCO, AnalyVa e CANCHARI, usou-se só o que está público.'), ('Núcleo próprio', 'Escrito em TypeScript, rápido, sem baixar nada.'), ('R no navegador', 'Pacote R que roda dentro da página, baixado na primeira vez que a análise é usada.'), ('R instalado', 'Só funciona com o R no computador, que a ferramenta já sabe usar.'), ('Tamanho', f'Pequeno: cerca de {LINHAS["P"]} linhas de código, testes e textos. Médio: {LINHAS["M"]}. Grande: {LINHAS["G"]} ou mais.'), ('Pronto', 'Cálculo conferido com a referência, tabela com critério e fonte, português e inglês, passo no documento ABNT, código R quando existir, ajuda na tela e testes passando.')]
folha('Como ler', ['Termo', 'Significado'], LER, [22, 120])
del wb['Sheet']; wb.properties.creator = wb.properties.lastModifiedBy = AUTOR; wb.properties.title = 'Plano de recursos do PLS-SEM Web'
wb.save('plano-recursos-pls.xlsx')
# Relatório
cnt = lambda f=None, m=None: sum((f is None or r['fase'] == f) and (m is None or r['motor'] in m) for r in R)
css = """@page{size:A4;margin:16mm 15mm}*{box-sizing:border-box}body{font:10.6pt/1.42 Carlito,Calibri,sans-serif;color:#1d2430;margin:0}h1{font-size:20pt;line-height:1.15;margin:0 0 3pt;color:#12324f}h2{font-size:13.5pt;color:#12324f;margin:14pt 0 4pt;break-after:avoid}h3{font-size:11pt;margin:9pt 0 2pt;break-after:avoid}p{margin:0 0 6pt}ul,ol{margin:2pt 0 6pt;padding-left:15pt}li{margin:1pt 0}.by{color:#59657a}table{border-collapse:collapse;width:100%;font-size:9pt;line-height:1.3;margin:4pt 0 8pt}th,td{border:.5pt solid #b9c3d0;padding:3pt 5pt;text-align:left;vertical-align:top}thead{display:table-header-group}tr{break-inside:avoid}th{background:#12324f;color:#fff}.box{border-left:3pt solid #12324f;background:#f1f5f9;padding:7pt 10pt 2pt;margin:7pt 0;break-inside:avoid}.nota{font-size:9pt;color:#4a5568}"""
tb = lambda c, ls: '<table><thead><tr>' + ''.join(f'<th>{x}</th>' for x in c) + '</tr></thead><tbody>' + ''.join('<tr>' + ''.join(f'<td>{x}</td>' for x in l) + '</tr>' for l in ls) + '</tbody></table>'
det = ''.join(f'<h3>Fase {f}. {e(n)}</h3><p class=nota>' + '; '.join(e(r['recurso']) + f' <b>{r["id"]}</b>' for r in R if r['fase'] == f) + '.</p>' for f, n, *_ in FASES)
corpo = f"""<h1>Plano para completar o PLS-SEM Web</h1><p class=by>{AUTOR} · 24 de dezembro de 2026</p>
<div class=box><p><b>Dá para fazer quase tudo.</b> O levantamento juntou {len(R)} itens: 5 de preparação e {len(R)-5} recursos que os concorrentes oferecem e nós não. Desses {len(R)}, {cnt(m='NWI')} cabem na ferramenta atual, sem servidor. Outros {cnt(m='L')} precisam do R instalado ou de um programa local. Os {cnt(m='S')} restantes exigem servidor, e isso é decisão sua.</p>
<p><b>Primeira entrega recomendada: versão 1.1</b>, com as fases 0 e 1 ({cnt(0)+cnt(1)} itens). Ela fecha SRMR, PLSc, ordem superior, intervalos BCa, relatório em Word e leitura de arquivos do SPSS.</p></div>
<h2>1. As fases</h2>{tb(['Fase','O que entra','Itens','Versão'],[(f'{f}. {e(n)}',e(d),cnt(f),v) for f,n,d,v in FASES])}
<p>A ordem segue três critérios: primeiro o que quase todos os concorrentes têm, depois o que serve de base a outros recursos, por fim o que é menos usado em PLS-SEM. Ao fim da fase 3, cobrimos os métodos de PLS-SEM que encontramos nos concorrentes, menos o multinível e a simulação, que ficam na fase 7.</p>
<h2>2. Como cada recurso será calculado</h2>
<ul><li><b>Núcleo próprio ({cnt(m='N')} itens).</b> O que é de PLS-SEM ou precisa ser rápido, como as redes psicológicas. Não exige baixar nada.</li><li><b>R dentro do navegador ({cnt(m='W')} itens).</b> CB-SEM, estatística geral e métodos raros. O pacote é baixado só na primeira vez.</li><li><b>Interface ({cnt(m='I')} itens).</b> Relatório, importação, aparência e uso.</li></ul>
<h3>O que já foi testado</h3><p>Rodamos os pacotes no navegador, neste computador, em 24/12/2026:</p>
{tb(['Pacote','Resultado do teste','Tempo para baixar','Serve para'],[('cSEM','Calculou SRMR, PLSc, MICOM e IPMA','110 s, 88 pacotes','Conferir as fases 1 a 3'),('seminrExtras','Calculou FIMIX; traz também POS, CTA, NCA, CVPAT e cIPMA','96 s, 89 pacotes','Conferir as fases 2 e 3'),('lavaan','Calculou uma análise fatorial confirmatória','9 s, 22 pacotes','Base da fase 4'),('NCA','Não terminou em 2 minutos','Sem medida','Terá cálculo próprio')])}
<p>O cSEM demora por causa das dependências. Já resolvemos isso com o seminr, que passou de 74 pacotes para 1. Faremos o mesmo corte antes de oferecê-lo ao usuário. Os demais pacotes da planilha existem na versão para navegador, exceto blavaan e OpenMx, mas ainda não foram executados.</p>
<h2>3. Quando um recurso conta como pronto</h2><ol><li>O número bate com a referência: cSEM, seminr, exemplo publicado ou outra implementação.</li><li>A tabela mostra critério, leitura e fonte, em português e inglês.</li><li>O uso fica registrado e aparece no documento ABNT.</li><li>O código R é gerado, quando existe pacote equivalente.</li><li>Há ajuda na tela, e todos os testes antigos e novos passam.</li></ol>
<h2>4. Riscos</h2><ul><li><b>Página pesada.</b> Hoje a primeira visita baixa 0,57 MB. As análises novas serão carregadas só quando usadas, para manter isso.</li><li><b>Tela confusa.</b> Dezenas de métodos podem afastar quem vem do SmartPLS. O menu Calcular fica com os mais usados; o resto vai para “Mais análises”.</li><li><b>Resultado sem referência em R.</b> Blindfolding, cópula, PLS ponderado e os algoritmos do WarpPLS pedem conferência extra, com exemplos publicados ou com o SmartPLS.</li><li><b>Algoritmo fechado.</b> A curva em S do WarpPLS só pode ser refeita pelos artigos. O resultado pode não ser idêntico.</li><li><b>Vídeos.</b> Telas novas deixam parte dos nove vídeos desatualizada. É melhor regravar uma vez, ao fim da fase 3.</li></ul>
<h2>5. Decisões que dependem de você</h2>{tb(['Assunto','O que está em jogo','Recomendação'],[tuple(map(e,d[1:])) for d in DEC])}
<h2>6. Tudo o que será feito</h2><p>O código em negrito é o da planilha, que traz para cada item a utilidade, quem já tem, como calcular, como conferir, o tamanho, a dependência e o risco.</p>{det}
<h2>7. Limites do levantamento</h2><p>A lista vem do que os concorrentes mostram em público: páginas, documentação e código. Explonia, NAVAL-SEM, QuickPLS e Metis não puderam ser lidos. Recursos parecidos foram agrupados em uma linha, sobretudo as dezenas de análises do PLS Studio de Stol. Como essas ferramentas mudam rápido, vale repetir a consulta ao fim de cada fase.</p>"""
open('relatorio-plano-recursos.html', 'w').write(f'<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="author" content="{AUTOR}"><title>Plano para completar o PLS-SEM Web</title><style>{css}</style></head><body>{corpo}</body></html>')
