import fs from 'node:fs'
import { lista } from '../cartoes.mjs'
const csv = new URL('../../material/reputacao-corporativa.csv', import.meta.url)
const linhas = fs.readFileSync(csv, 'utf8').trim().split(/\r?\n/).map((l) => l.split(';'))
const cols = [2, 3, 4, 5, 27, 28, 29, 30, 31, 32], est = (l, c) => ({ alvo: [l, c] })
void est
export default { cenas: [
  async (t) => { await t.move(700, 480); await t.ate('Hoje eu vou'); await t.aponta(t.botao('Usar meus dados')); await t.ate('estragar os dados'); await t.limpa() },
  async (t) => {
    const cel = (r, i) => `<td class="c${i}">${r[cols[i]]}</td>`
    await t.cartao(`<h1>Uma linha por pessoa, uma coluna por pergunta</h1><table class="v-plan"><thead><tr>${cols.map((c, i) => `<th class="c${i}">${linhas[0][c]}</th>`).join('')}</tr></thead><tbody>${linhas.slice(1, 9).map((r) => `<tr>${cols.map((_, i) => cel(r, i)).join('')}</tr>`).join('')}</tbody></table><p data-p="1">Aceita <strong>CSV, TXT, TSV e XLSX</strong></p>`)
    const c = t.p.locator('.v-plan')
    await t.ate('uma linha por pessoa'); await t.aponta(c.locator('tbody tr').first()); await t.ate('uma coluna por pergunta'); await t.aponta(...[0, 4, 8].map((i) => c.locator(`tbody tr:nth-child(${i + 1 > 8 ? 8 : i + 1}) td`).first()).slice(0, 1))
    await t.ate('o nome da pergunta'); await t.aponta(c.locator('thead tr')); await t.ate('comp_1'); await t.aponta(...[4, 5, 6].map((i) => c.locator(`thead th.c${i}`))); await t.ate('Deixe uma coluna'); await t.limpa(); await t.ate('São aceitos'); await t.revela(1)
  },
  async (t) => {
    await t.fecha(); await t.clica(t.botao('Usar meus dados')); await t.seg(0.8); await t.aponta(t.p.locator('.dropzone')); await t.ate('Antes de importar', 1, 1.2)
    await t.p.getByTestId('data-file').setInputFiles(csv.pathname); await t.p.getByText(/Separador/).waitFor(); await t.aponta(t.p.getByText(/Separador/)); await t.ate('Se uma pergunta de nota'); await t.aponta(t.dialogo().locator('.table-scroll'))
  },
  async (t) => {
    const campo = t.p.getByLabel('Códigos de valor ausente'); await t.aponta(campo); await t.ate('Muita gente'); await t.limpa(); await t.ate('A ferramenta reconheceu'); await t.aponta(campo)
    await t.ate('Eu confirmo'); await t.clica(t.dialogo().getByRole('button', { name: 'Importar', exact: true })); await t.p.locator('.page-head').waitFor(); await t.aponta(t.p.locator('.page-head p'))
    await t.ate('E o que acontece'); await t.limpa(); await t.ate('Acima disso'); await t.aponta(t.p.locator('thead th').filter({ hasText: 'Ausentes' }))
  },
  async (t) => {
    await t.inicio(); await t.exemplo('modelo simples'); await t.ate('o R² da satisfação é'); await t.aponta(t.num('R² 0,295')); await t.ate('0,562'); await t.aponta(t.num('R² 0,562'))
    await t.ate('Agora vou apagar'); await t.clica(t.aba('Dados')); await t.digita(t.p.getByLabel('Códigos de ausente'), '', { enter: true }); await t.ate('A ferramenta passa'); await t.aponta(t.p.locator('.page-head p'))
    await t.ate('Olhe o modelo'); await t.clica(t.aba('Modelo')); await t.num('R² 0,015').waitFor(); await t.aponta(t.num('R² 0,015')); await t.ate('O caminho de LIKE'); await t.aponta(t.num('−0,047')); await t.ate('E a carga de cusl_1'); await t.aponta(t.num('−0,002'), t.num('cusl_1')); await t.ate('São 11 células'); await t.limpa()
  },
  async (t) => {
    await t.clica(t.aba('Dados')); const l = t.p.locator('tbody tr').filter({ has: t.p.locator('th', { hasText: /^cusl_1$/ }) })
    await t.ate('Comece sempre'); await t.aponta(...['Mínimo', 'Máximo'].map((x) => t.p.locator('thead th').filter({ hasText: x }))); await t.ate('Aqui o mínimo'); await t.aponta(l.locator('td').nth(5))
    await t.ate('O desvio-padrão também'); await t.aponta(l.locator('td').nth(7)); await t.ate('Devolvo'); await t.digita(t.p.getByLabel('Códigos de ausente'), '-99', { enter: true }); await t.seg(0.3); await t.ate('média de 5,129'); await t.aponta(l.locator('td').nth(3)); await t.ate('desvio-padrão de 1,515'); await t.aponta(l.locator('td').nth(7))
  },
  async (t) => {
    const h = (x) => t.p.locator('thead th').filter({ hasText: x })
    for (const [f, c] of [['Válidos', 'Válidos'], ['A média você', 'Média'], ['A mediana', 'Mediana'], ['Assimetria mostra', 'Assimetria'], ['Curtose em excesso', 'Curtose']]) { await t.ate(f); await t.aponta(h(c)) }
    await t.ate('Valores além'); await t.aponta(h('Curtose'), h('Assimetria')); await t.ate('O PLS-SEM não'); await t.limpa()
  },
  async (t) => {
    await t.clica(t.p.getByRole('tab', { name: 'Casos' })); const b = t.p.getByRole('button', { name: /^comp_1, caso 1:/ }); await t.ate('Vou fazer'); await b.evaluate((e) => e.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })); await t.seg(0.9); await t.aponta(b)
    await t.ate('e eu vou digitar'); await t.clica(b); await t.seg(0.3); await t.p.locator('td.cell input').fill(''); await t.p.keyboard.type('55', { delay: 250 }); await t.p.keyboard.press('Enter'); await t.seg(0.3); await t.p.keyboard.press('Escape')
    await t.ate('A barrinha'); await t.aponta(b); await t.ate('Se eu passar'); const [x, y] = await t.centro(b); await t.move(x, y)
    await t.ate('No modelo', 1, 1.2); await t.clica(t.aba('Modelo')); await t.num('0,511').waitFor(); await t.ate('fez a carga'); await t.aponta(t.num('0,511'), t.num('comp_1')); await t.ate('e o efeito'); await t.aponta(t.num('0,073'))
  },
  async (t) => {
    await t.limpa(); await t.seg(0.3); await t.p.keyboard.press('Control+z'); await t.num('R² 0,295').waitFor(); await t.aponta(t.num('R² 0,295'), t.num('0,162')); await t.ate('Um cuidado'); await t.clica(t.aba('Dados')); await t.seg(0.3); await t.clica(t.p.getByRole('tab', { name: 'Casos' }))
    await t.ate('apague a célula'); await t.aponta(t.p.locator('p.hint').last())
  },
  async (t) => {
    await t.menu('Calcular', /Opções do algoritmo/); await t.ate('A alternativa'); const s = t.p.getByLabel(/Valores ausentes/); await t.aponta(s); await t.ate('Em Opções'); await t.escolhe(s, 'casewise'); await t.seg(0.6); await t.clica(t.botao('Concluir')); await t.clica(t.aba('Modelo'))
    await t.num('R² 0,296').waitFor(); await t.ate('sobram 336'); await t.aponta(t.p.locator('dl.facts')); await t.ate('e o R² da satisfação'); await t.aponta(t.num('R² 0,296')); await t.ate('Quando a escolha'); await t.limpa()
    await t.ate('Vou deixar', 1, 4); await t.menu('Calcular', /Opções do algoritmo/); await t.seg(0.3); await t.escolhe(s, 'mean'); await t.seg(0.3); await t.clica(t.botao('Concluir'))
  },
  async (t) => { await t.clica(t.aba('Dados')); await t.ate('Use Substituir'); await t.aponta(t.botao('Substituir dados')) },
  async (t) => {
    await t.cartao(lista('Antes de sair desta tela', ['O número de casos é o esperado?', 'As colunas são numéricas?', 'Os códigos de ausente foram declarados?', 'Mínimo e máximo respeitam a escala?', 'Alguma coluna tem mais de 5% de ausentes?']))
    for (const [i, s] of ['Um:', 'Dois:', 'Três:', 'Quatro:', 'Cinco:'].entries()) { await t.ate(s); await t.revela(i + 1) }
  },
] }
