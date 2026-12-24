import { lista } from '../cartoes.mjs'
const m2 = `m2 <- estimate_pls(
  data = mydata,
  measurement_model = constructs(
    composite("COMP", multi_items("comp_", 1:3)),
    composite("LIKE", multi_items("like_", 1:3)),
    composite("CUSL", multi_items("cusl_", 1:3))
  ),
  structural_model = relationships(
    paths(from = c("COMP", "LIKE"), to = "CUSL")
  )
)
summary(m2)$paths`
// Envolve linhas do código em um bloco para poder circular o trecho.
const trecho = async (t, de, ate) => { const h = await t.p.evaluateHandle(([de, ate]) => { const pre = document.querySelector('dialog pre.code, [role=dialog] pre.code'), tudo = pre.textContent.split('\n'), a = tudo.findIndex((l) => l.includes(de)), b = tudo.findIndex((l, i) => i >= a && l.includes(ate)); if (a < 0 || b < 0) throw new Error(`code without ${de}`); const s = document.createElement('span'); s.style.display = 'inline-block'; s.textContent = tudo.slice(a, b + 1).join('\n'); pre.replaceChildren(tudo.slice(0, a).join('\n') + '\n', s, '\n' + tudo.slice(b + 1).join('\n')); s.id = 'v-trecho'; return s }, [de, ate]); void h; await t.aponta(t.p.locator('#v-trecho')) }
const executa = async (t) => { await t.clica(t.botao('Run')); await t.p.locator('pre.output').waitFor({ timeout: 60000 }) }
const saida = async (t, texto) => { await t.p.evaluate((x) => { const p = document.querySelector('pre.output'), i = p.textContent.lastIndexOf(x), s = document.createElement('span'); if (i < 0) throw new Error('output without ' + x); s.id = 'v-saida'; s.textContent = x; const tx = p.textContent; p.replaceChildren(tx.slice(0, i), s, tx.slice(i + x.length)) }, texto); await t.aponta(t.p.locator('#v-saida')) }
export default {
  prepara: async (t) => { await t.exemplo('simple model'); await t.menu('R', /Check against/); await t.clica(t.botao('Check', { exact: true })); await t.p.getByText(/^All (the )?(numbers|values)/).waitFor({ timeout: 90000 }); await t.p.keyboard.press('Escape') },
  cenas: [
    async (t) => { await t.ate('So why', 1, 1); await t.menu('R'); await t.ate('It is good for'); const i = (n) => t.p.getByRole('menuitem', { name: n }); await t.ate('making your analysis'); await t.aponta(i(/View R code/)); await t.ate('checking the'); await t.aponta(i(/Check against/)); await t.ate('and going beyond'); await t.aponta(i(/console/)) },
    async (t) => { await t.clica(t.p.getByRole('menuitem', { name: /View R code/ })); await t.ate('First:'); await trecho(t, 'library(seminr)', 'read.csv'); await t.ate('Second,'); await trecho(t, 'measurement <-', 'CUSL'); await t.ate('Third,'); await trecho(t, 'structure <-', '"CUSA", to'); await t.ate('Finally'); await trecho(t, 'estimate_pls(', 'summary(') },
    async (t) => { await t.clica(t.dialogo().getByRole('button', { name: 'Copy' })); await t.ate('For that'); await t.aponta(t.botao('mydata.csv'), t.botao('model.R')); await t.ate('The code includes'); await trecho(t, 'nboot', 'nboot'); await t.ate('Only the p value'); await t.limpa() },
    async (t) => { await t.p.keyboard.press('Escape'); await t.menu('R', /Check against/); await t.ate('In Check against'); await t.aponta(t.dialogo().locator('.segmented')); await t.ate('the same model'); await t.clica(t.botao('Check', { exact: true })); await t.p.getByText(/^All (the )?(numbers|values)/).waitFor({ timeout: 60000 }); await t.ate('coefficients, loadings'); await t.aponta(t.dialogo().locator('table')); await t.ate('They all match'); await t.aponta(t.p.getByText(/^All (the )?(numbers|values)/)); await t.ate('The largest'); await t.aponta(t.dialogo().locator('thead th').last()); await t.ate('If a reviewer'); await t.aponta(t.dialogo().locator('table')) },
    async (t) => { await t.p.keyboard.press('Escape'); await t.menu('R', /console/); await t.seg(0.5); await t.aponta(t.dialogo().locator('.hint').last()); await t.ate('Two objects'); await t.aponta(t.dialogo().locator('p').first()); await t.ate('I run this line'); await t.aponta(t.p.getByLabel('R code')); await t.seg(1); await executa(t); await t.ate('0.162'); await t.aponta(t.p.locator('pre.output')) },
    async (t) => {
      const c = t.p.getByLabel('R code'); await t.clica(c); await t.p.keyboard.press('Control+a'); await t.p.keyboard.press('Delete'); await t.ate('This code'); for (const l of m2.split('\n')) { await t.p.keyboard.insertText(l + (l.startsWith('summary') ? '' : '\n')); await t.seg(0.25) }
      await t.ate('The result', 1, 2.5); await executa(t); await t.ate('0.092'); await saida(t, '0.092'); await t.ate('0.558'); await saida(t, '0.558'); await t.ate('R² of 0.386'); await saida(t, '0.386'); await t.ate('I click Bring'); await t.clica(t.botao('Bring to the canvas')); await t.num('R² 0.386').waitFor()
    },
    async (t) => { await t.menu('R', /console/); await t.p.getByLabel('R code').evaluate((e) => { e.focus(); e.scrollTop = 0; const i = e.value.indexOf('data = mydata'); e.setSelectionRange(i, i + 13) }); await t.ate('In it, missing'); await t.cartao(`<h1>The −99, now in R</h1><div class="v-duas"><div class="v-caixa" data-p="1" style="text-align:center"><h2><code>mydata</code></h2><p>R² of CUSL</p><p class="bom" style="font-size:60px">0.386</p></div><div class="v-caixa" data-p="1" style="text-align:center"><h2><code>corp_rep_data</code> without a warning</h2><p>R² of CUSL</p><p data-p="2" class="ruim" style="font-size:60px">0.017</p></div></div>`); await t.revela(1); await t.ate('0.017'); await t.revela(2); await t.ate('The "mydata" object'); await t.fecha() },
    async (t) => {
      await t.p.keyboard.press('Escape'); await t.menu('R'); await t.seg(0.4); await t.corta(async () => { await t.clica(t.p.getByRole('menuitemradio', { name: /Local R/ })); await t.p.getByRole('tab', { name: 'Windows' }).waitFor(); await t.dialogo().locator('pre.code').evaluate((e, u) => { e.textContent = e.textContent.replace(/"http[^"]*\//, `"${u}`) }, t.SITE) }); await t.ate('On Windows'); await t.clica(t.p.getByRole('tab', { name: 'Windows' })); await t.aponta(t.botao(/Download abrir/)); await t.ate('Windows may'); await t.aponta(t.dialogo().locator('ol.howto li').nth(1))
      await t.ate('On Mac', 1, 0.8); await t.corta(async () => { await t.clica(t.p.getByRole('tab', { name: /Mac/ })); await t.dialogo().locator('pre.code').evaluate((e, u) => { e.textContent = e.textContent.replace(/"http[^"]*\//, `"${u}`) }, t.SITE) }); await t.aponta(t.dialogo().locator('pre.code')); await t.ate('The first time'); await t.aponta(t.dialogo().locator('.hint').first()); await t.ate('And to take'); await t.aponta(t.dialogo().locator('.hint').last())
    },
    async (t) => { await t.limpa(); await t.p.keyboard.press('Escape'); await t.menu('R'); const m = (n) => t.p.getByRole('menuitemradio', { name: n }); await t.ate("The browser's fast core"); await t.aponta(m(/fast core/)); await t.ate('Use local R'); await t.aponta(m(/Local R/)); await t.ate('For that very reason'); await t.clica(m(/fast core/)) },
    async (t) => { await t.clica(t.p.locator('.tree-item', { hasText: 'Simple' })); await t.seg(0.4); await t.clica(t.botao('Fit view')); await t.aponta(...['COMP', 'LIKE', 'CUSA', 'CUSL'].map(t.elipse)); await t.ate('tested the ruler', 1, 0.2); await t.cartao(lista('What you can do now', ['Import, check and draw', 'Read the report and test significance', 'Predict, and deal with an “it depends”', 'Record the steps and check against R'])); await t.revela(2); await t.ate('whether the model predicts'); await t.revela(3); await t.ate('recorded every'); await t.revela(4); await t.ate('Now it is your'); await t.fecha(); await t.ate('press F1'); await t.p.keyboard.press('F1') },
  ],
}
