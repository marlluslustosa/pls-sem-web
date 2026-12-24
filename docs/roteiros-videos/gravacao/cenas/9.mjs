import { lista } from '../cartoes.mjs'
const m2 = `m2 <- estimate_pls(
  data = dados,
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
const trecho = async (t, de, ate) => { const h = await t.p.evaluateHandle(([de, ate]) => { const pre = document.querySelector('dialog pre.code, [role=dialog] pre.code'), tudo = pre.textContent.split('\n'), a = tudo.findIndex((l) => l.includes(de)), b = tudo.findIndex((l, i) => i >= a && l.includes(ate)); if (a < 0 || b < 0) throw new Error(`código sem ${de}`); const s = document.createElement('span'); s.style.display = 'inline-block'; s.textContent = tudo.slice(a, b + 1).join('\n'); pre.replaceChildren(tudo.slice(0, a).join('\n') + '\n', s, '\n' + tudo.slice(b + 1).join('\n')); s.id = 'v-trecho'; return s }, [de, ate]); void h; await t.aponta(t.p.locator('#v-trecho')) }
const executa = async (t) => { await t.clica(t.botao('Executar')); await t.p.locator('pre.output').waitFor({ timeout: 60000 }) }
const saida = async (t, texto) => { await t.p.evaluate((x) => { const p = document.querySelector('pre.output'), i = p.textContent.lastIndexOf(x), s = document.createElement('span'); if (i < 0) throw new Error('saída sem ' + x); s.id = 'v-saida'; s.textContent = x; const tx = p.textContent; p.replaceChildren(tx.slice(0, i), s, tx.slice(i + x.length)) }, texto); await t.aponta(t.p.locator('#v-saida')) }
export default {
  prepara: async (t) => { await t.exemplo('modelo simples'); await t.menu('R', /Conferir/); await t.clica(t.botao('Conferir', { exact: true })); await t.p.getByText(/Todos os números/).waitFor({ timeout: 90000 }); await t.p.keyboard.press('Escape') },
  cenas: [
    async (t) => { await t.ate('Então por que', 1, 1); await t.menu('R'); await t.ate('Ele serve'); const i = (n) => t.p.getByRole('menuitem', { name: n }); await t.ate('deixar a sua'); await t.aponta(i(/Ver código/)); await t.ate('conferir os'); await t.aponta(i(/Conferir/)); await t.ate('e ir além'); await t.aponta(i(/Console/)) },
    async (t) => { await t.clica(t.p.getByRole('menuitem', { name: /Ver código/ })); await t.ate('Primeiro:'); await trecho(t, 'library(seminr)', 'read.csv'); await t.ate('Segundo,'); await trecho(t, 'mensuracao <-', 'CUSL'); await t.ate('Terceiro,'); await trecho(t, 'estrutura <-', '"CUSA", to'); await t.ate('Por fim'); await trecho(t, 'estimate_pls(', 'summary(') },
    async (t) => { await t.clica(t.dialogo().getByRole('button', { name: 'Copiar' })); await t.ate('Para isso'); await t.aponta(t.botao('dados.csv'), t.botao('modelo.R')); await t.ate('O código inclui'); await trecho(t, 'nboot', 'nboot'); await t.ate('Só o valor-p'); await t.limpa() },
    async (t) => { await t.p.keyboard.press('Escape'); await t.menu('R', /Conferir/); await t.ate('Em Conferir'); await t.aponta(t.dialogo().locator('.segmented')); await t.ate('o mesmo modelo'); await t.clica(t.botao('Conferir', { exact: true })); await t.p.getByText(/Todos os números/).waitFor({ timeout: 60000 }); await t.ate('coeficientes, cargas'); await t.aponta(t.dialogo().locator('table')); await t.ate('Todos coincidem'); await t.aponta(t.p.getByText(/Todos os números/)); await t.ate('As maiores'); await t.aponta(t.dialogo().locator('thead th').last()); await t.ate('Se um revisor'); await t.aponta(t.dialogo().locator('table')) },
    async (t) => { await t.p.keyboard.press('Escape'); await t.menu('R', /Console/); await t.seg(0.5); await t.aponta(t.dialogo().locator('.hint').last()); await t.ate('Dois objetos'); await t.aponta(t.dialogo().locator('p').first()); await t.ate('Executo'); await t.aponta(t.p.getByLabel('Código R')); await t.seg(1); await executa(t); await t.ate('0,162'); await t.aponta(t.p.locator('pre.output')) },
    async (t) => {
      const c = t.p.getByLabel('Código R'); await t.clica(c); await t.p.keyboard.press('Control+a'); await t.p.keyboard.press('Delete'); await t.ate('Este código'); for (const l of m2.split('\n')) { await t.p.keyboard.insertText(l + (l.startsWith('summary') ? '' : '\n')); await t.seg(0.25) }
      await t.ate('O resultado', 1, 2.5); await executa(t); await t.ate('0,092'); await saida(t, '0.092'); await t.ate('0,558'); await saida(t, '0.558'); await t.ate('R² de 0,386'); await saida(t, '0.386'); await t.ate('Clico em Trazer'); await t.clica(t.botao('Trazer para a tela')); await t.num('R² 0,386').waitFor()
    },
    async (t) => { await t.menu('R', /Console/); await t.p.getByLabel('Código R').evaluate((e) => { e.focus(); e.scrollTop = 0; const i = e.value.indexOf('data = dados'); e.setSelectionRange(i, i + 12) }); await t.ate('Nela, os'); await t.cartao(`<h1>O −99, agora no R</h1><div class="v-duas"><div class="v-caixa" data-p="1" style="text-align:center"><h2><code>dados</code></h2><p>R² de CUSL</p><p class="bom" style="font-size:60px">0,386</p></div><div class="v-caixa" data-p="1" style="text-align:center"><h2><code>corp_rep_data</code> sem avisar</h2><p>R² de CUSL</p><p data-p="2" class="ruim" style="font-size:60px">0,017</p></div></div>`); await t.revela(1); await t.ate('0,017'); await t.revela(2); await t.ate('O objeto'); await t.fecha() },
    async (t) => {
      await t.p.keyboard.press('Escape'); await t.menu('R'); await t.seg(0.4); await t.corta(async () => { await t.clica(t.p.getByRole('menuitemradio', { name: /R local/ })); await t.p.getByRole('tab', { name: 'Windows' }).waitFor(); await t.dialogo().locator('pre.code').evaluate((e, u) => { e.textContent = e.textContent.replace(/"http[^"]*\//, `"${u}`) }, t.SITE) }); await t.ate('No Windows'); await t.clica(t.p.getByRole('tab', { name: 'Windows' })); await t.aponta(t.botao(/Baixar abrir/)); await t.ate('O Windows pode'); await t.aponta(t.dialogo().locator('ol.howto li').nth(1))
      await t.ate('No Mac', 1, 0.8); await t.corta(async () => { await t.clica(t.p.getByRole('tab', { name: /Mac/ })); await t.dialogo().locator('pre.code').evaluate((e, u) => { e.textContent = e.textContent.replace(/"http[^"]*\//, `"${u}`) }, t.SITE) }); await t.aponta(t.dialogo().locator('pre.code')); await t.ate('Na primeira vez'); await t.aponta(t.dialogo().locator('.hint').first()); await t.ate('E para levar'); await t.aponta(t.dialogo().locator('.hint').last())
    },
    async (t) => { await t.limpa(); await t.p.keyboard.press('Escape'); await t.menu('R'); const m = (n) => t.p.getByRole('menuitemradio', { name: n }); await t.ate('O núcleo rápido'); await t.aponta(m(/núcleo rápido/)); await t.ate('Use o R local'); await t.aponta(m(/R local/)); await t.ate('Justamente'); await t.clica(m(/núcleo rápido/)) },
    async (t) => { await t.clica(t.p.locator('.tree-item', { hasText: 'Simples' })); await t.seg(0.4); await t.clica(t.botao('Ajustar à tela')); await t.aponta(...['COMP', 'LIKE', 'CUSA', 'CUSL'].map(t.elipse)); await t.ate('testou a régua', 1, 0.2); await t.cartao(lista('O que você já sabe fazer', ['Importar, conferir e desenhar', 'Ler o relatório e testar a significância', 'Prever e lidar com um “depende”', 'Registrar os passos e conferir com o R'])); await t.revela(2); await t.ate('se o modelo prevê'); await t.revela(3); await t.ate('registrou cada'); await t.revela(4); await t.ate('Agora é com'); await t.fecha(); await t.ate('aperte F1'); await t.p.keyboard.press('F1') },
  ],
}
