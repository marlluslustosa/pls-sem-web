import fs from 'node:fs'
import { lista } from '../cartoes.mjs'
const csv = new URL('../../en/material/corporate-reputation.csv', import.meta.url)
const linhas = fs.readFileSync(csv, 'utf8').trim().split(/\r?\n/).map((l) => l.split(';'))
const cols = [2, 3, 4, 5, 27, 28, 29, 30, 31, 32], est = (l, c) => ({ alvo: [l, c] })
void est
export default { cenas: [
  async (t) => { await t.move(700, 480); await t.ate('Today I will'); await t.aponta(t.botao('Use my data')); await t.ate('ruin the data'); await t.limpa() },
  async (t) => {
    const cel = (r, i) => `<td class="c${i}">${r[cols[i]]}</td>`
    await t.cartao(`<h1>One row per person, one column per question</h1><table class="v-plan"><thead><tr>${cols.map((c, i) => `<th class="c${i}">${linhas[0][c]}</th>`).join('')}</tr></thead><tbody>${linhas.slice(1, 9).map((r) => `<tr>${cols.map((_, i) => cel(r, i)).join('')}</tr>`).join('')}</tbody></table><p data-p="1">Accepts <strong>CSV, TXT, TSV and XLSX</strong></p>`)
    const c = t.p.locator('.v-plan')
    await t.ate('one row per person'); await t.aponta(c.locator('tbody tr').first()); await t.ate('one column per question'); await t.aponta(...[0, 4, 8].map((i) => c.locator(`tbody tr:nth-child(${i + 1 > 8 ? 8 : i + 1}) td`).first()).slice(0, 1))
    await t.ate('the name of the question'); await t.aponta(c.locator('thead tr')); await t.ate('comp_1'); await t.aponta(...[4, 5, 6].map((i) => c.locator(`thead th.c${i}`))); await t.ate('Keep one column'); await t.limpa(); await t.ate('You can use'); await t.revela(1)
  },
  async (t) => {
    await t.fecha(); await t.clica(t.botao('Use my data')); await t.seg(0.8); await t.aponta(t.p.locator('.dropzone')); await t.ate('Before importing', 1, 1.2)
    await t.p.getByTestId('data-file').setInputFiles(csv.pathname); await t.p.getByText(/Delimiter/).waitFor(); await t.aponta(t.p.getByText(/Delimiter/)); await t.ate('If a rating question'); await t.aponta(t.dialogo().locator('.table-scroll'))
  },
  async (t) => {
    const campo = t.p.getByLabel('Missing value codes'); await t.aponta(campo); await t.ate('Many people'); await t.limpa(); await t.ate('The tool recognized'); await t.aponta(campo)
    await t.ate('I confirm'); await t.clica(t.dialogo().getByRole('button', { name: 'Import', exact: true })); await t.p.locator('.page-head').waitFor(); await t.aponta(t.p.locator('.page-head p'))
    await t.ate('And what happens'); await t.limpa(); await t.ate('Above that'); await t.aponta(t.p.locator('thead th').filter({ hasText: 'Missing' }))
  },
  async (t) => {
    await t.inicio(); await t.exemplo('simple model'); await t.ate('the R² of satisfaction is'); await t.aponta(t.num('R² 0.295')); await t.ate('0.562'); await t.aponta(t.num('R² 0.562'))
    await t.ate('Now I will delete'); await t.clica(t.aba('Data')); await t.digita(t.p.getByLabel('Missing value codes'), '', { enter: true }); await t.ate('The tool now believes'); await t.aponta(t.p.locator('.page-head p'))
    await t.ate('Look at the model'); await t.clica(t.aba('Model')); await t.num('R² 0.015').waitFor(); await t.aponta(t.num('R² 0.015')); await t.ate('The path from LIKE'); await t.aponta(t.num('−0.047')); await t.ate('And the loading of cusl_1'); await t.aponta(t.num('−0.002'), t.num('cusl_1')); await t.ate('That is 11 cells'); await t.limpa()
  },
  async (t) => {
    await t.clica(t.aba('Data')); const l = t.p.locator('tbody tr').filter({ has: t.p.locator('th', { hasText: /^cusl_1$/ }) })
    await t.ate('Always start'); await t.aponta(...['Minimum', 'Maximum'].map((x) => t.p.locator('thead th').filter({ hasText: x }))); await t.ate('Here the minimum'); await t.aponta(l.locator('td').nth(5))
    await t.ate('The standard deviation is shouting'); await t.aponta(l.locator('td').nth(7)); await t.ate('I put the minus'); await t.digita(t.p.getByLabel('Missing value codes'), '-99', { enter: true }); await t.seg(0.3); await t.ate('a mean of 5.129'); await t.aponta(l.locator('td').nth(3)); await t.ate('a standard deviation of 1.515'); await t.aponta(l.locator('td').nth(7))
  },
  async (t) => {
    const h = (x) => t.p.locator('thead th').filter({ hasText: x })
    for (const [f, c] of [['Valid', 'Valid'], ['The mean you already', 'Mean'], ['The median', 'Median'], ['Skewness shows', 'Skewness'], ['Excess kurtosis', 'kurtosis']]) { await t.ate(f); await t.aponta(h(c)) }
    await t.ate('Values beyond'); await t.aponta(h('kurtosis'), h('Skewness')); await t.ate('PLS-SEM does not'); await t.limpa()
  },
  async (t) => {
    await t.clica(t.p.getByRole('tab', { name: 'Cases' })); const b = t.p.getByRole('button', { name: /^comp_1, case 1:/ }); await t.ate('I will do the opposite'); await b.evaluate((e) => e.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })); await t.seg(0.9); await t.aponta(b)
    await t.ate('and I will type'); await t.clica(b); await t.seg(0.3); await t.p.locator('td.cell input').fill(''); await t.p.keyboard.type('55', { delay: 250 }); await t.p.keyboard.press('Enter'); await t.seg(0.3); await t.p.keyboard.press('Escape')
    await t.ate('The little orange bar'); await t.aponta(b); await t.ate('If I hover'); const [x, y] = await t.centro(b); await t.move(x, y)
    await t.ate('In the model', 1, 1.2); await t.clica(t.aba('Model')); await t.num('0.511').waitFor(); await t.ate('made the loading'); await t.aponta(t.num('0.511'), t.num('comp_1')); await t.ate('and the effect'); await t.aponta(t.num('0.073'))
  },
  async (t) => {
    await t.limpa(); await t.seg(0.3); await t.p.keyboard.press('Control+z'); await t.num('R² 0.295').waitFor(); await t.aponta(t.num('R² 0.295'), t.num('0.162')); await t.ate('A word on method'); await t.clica(t.aba('Data')); await t.seg(0.3); await t.clica(t.p.getByRole('tab', { name: 'Cases' }))
    await t.ate('clear the cell'); await t.aponta(t.p.locator('p.hint').last())
  },
  async (t) => {
    await t.menu('Calculate', /Algorithm options/); await t.ate('The alternative'); const s = t.p.getByLabel(/Missing values/); await t.aponta(s); await t.ate('In Algorithm options'); await t.escolhe(s, 'casewise'); await t.seg(0.6); await t.clica(t.botao('Done')); await t.clica(t.aba('Model'))
    await t.num('R² 0.296').waitFor(); await t.ate('336 of the 344'); await t.aponta(t.p.locator('dl.facts')); await t.ate('and the R² of satisfaction'); await t.aponta(t.num('R² 0.296')); await t.ate('When the choice'); await t.limpa()
    await t.ate('I will leave it', 1, 4); await t.menu('Calculate', /Algorithm options/); await t.seg(0.3); await t.escolhe(s, 'mean'); await t.seg(0.3); await t.clica(t.botao('Done'))
  },
  async (t) => { await t.clica(t.aba('Data')); await t.ate('Use Replace'); await t.aponta(t.botao('Replace data')) },
  async (t) => {
    await t.cartao(lista('Before leaving this screen', ['Is the number of cases what you expected?', 'Are the columns numeric?', 'Were the missing value codes declared?', 'Do minimum and maximum respect the scale?', 'Does any column have more than 5% missing?']))
    for (const [i, s] of ['One:', 'Two:', 'Three:', 'Four:', 'Five:'].entries()) { await t.ate(s); await t.revela(i + 1) }
  },
] }
