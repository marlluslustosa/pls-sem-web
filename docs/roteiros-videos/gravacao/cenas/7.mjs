import { desenho as d, duas, lista } from '../cartoes.mjs'
const ap = async (t, l, c, tab) => t.aponta(await t.cel(l, c, tab))
const E = 'Efeito de interação', S = 'Inclinações simples'
export default {
  prepara: (t) => t.exemplo('modelo simples'),
  cenas: [
    async (t) => { await t.cartao(`<h1 style="font-size:62px">Cliente satisfeito é cliente fiel?</h1><p data-p="1" style="font-size:44px;font-weight:700" class="lar">Depende.</p><p data-p="2" style="font-size:32px">Quando a força de uma relação depende de uma terceira coisa: <strong>moderação</strong></p>`); await t.ate('depende.'); await t.revela(1); await t.ate('Quando a força'); await t.revela(2) },
    async (t) => {
      const med = d.svg(560, 260, d.seta(150, 205, 215, 110) + d.seta(345, 110, 410, 205) + d.el(85, 215, 72, 'A') + d.el(280, 80, 72, 'M') + d.el(475, 215, 72, 'B')), mod = d.svg(560, 260, d.seta(160, 205, 398, 205) + d.seta(280, 125, 280, 196, '', '#7a4a9c', '10 7') + d.el(85, 205, 72, 'A') + d.el(280, 80, 72, 'M') + d.el(475, 205, 72, 'B'))
      await t.cartao(duas('Dois nomes parecidos', `<h2>Mediação</h2>${med}<p>Uma ponte: por onde o efeito passa.</p>`, `<h2>Moderação</h2>${mod}<p>Um botão de volume: quando é mais forte.</p>`)); await t.ate('O mediador'); await t.revela(1); await t.ate('O moderador é'); await t.revela(2)
    },
    async (t) => { await t.fecha(); await t.aponta(t.num('0,504')); await t.ate('Os dados já', 1, 1); await t.digita(t.p.getByPlaceholder('Buscar indicador'), 'switch'); const i = (n) => t.p.locator(`[data-item="switch_${n}"]`); for (const [f, n] of [['se trocar leva', 1], ['se custa', 2], ['se dá trabalho', 3], ['e se seria', 4]]) { await t.ate(f); await t.aponta(i(n)) } },
    async (t) => {
      const i = (n) => t.p.locator(`[data-item="switch_${n}"]`); await t.clica(i(1)); await t.clica(i(4), { shift: true }); const a = await t.centro(t.elipse('CUSA')), b = await t.centro(t.elipse('CUSL')), o = await t.centro(i(1)); await t.arrasta(o.slice(0, 2), [(a[0] + b[0]) / 2 + 20, a[1] + 175]); await t.dialogo().waitFor()
      const n = t.dialogo().getByLabel('Nome'); await t.ate('O nome sugerido'); await t.aponta(n); await t.ate('e eu troco'); await t.digita(n, 'SC'); await t.ate('Reflexivo, porque'); await t.aponta(t.dialogo().locator('fieldset')); await t.ate('Os números sumiram', 1, 1.2); await t.clica(t.botao('Criar', { exact: true })); await t.ate('SC ainda'); await t.aponta(t.elipse('SC'))
    },
    async (t) => {
      await t.limpa(); await t.p.keyboard.press('c'); await t.seg(0.5); const s = await t.centro(t.elipse('SC')), a = await t.centro(t.elipse('CUSA')), b = await t.centro(t.elipse('CUSL')); await t.arrasta(s.slice(0, 2), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 45); await t.p.keyboard.press('v'); await t.num('−0,071').waitFor()
      await t.ate('A linha roxa'); await t.aponta(t.num('−0,071')); await t.ate('E surgiu'); await t.aponta(t.num('0,069')); await t.ate('Se preferir', 1, 0.8); await t.clica(t.p.getByRole('tab', { name: /Hipóteses/ })); await t.seg(0.3); await t.aponta(t.p.locator('.hypotheses li').filter({ hasText: '*' }).or(t.p.locator('.hypotheses li').last()).last())
    },
    async (t) => {
      const l = [['Ana', 1.2, 0.8], ['Beto', 0.9, -1.1], ['Caio', -1.0, -1.3]], f = (v) => v.toFixed(2).replace('.', ',').replace('-', '−')
      await t.cartao(`<h1>Dois estágios</h1><table><thead><tr><th>Pessoa</th><th>Nota de CUSA</th><th>Nota de SC</th><th data-p="2">CUSA × SC</th></tr></thead><tbody>${l.map(([n, a, b]) => `<tr><th>${n}</th><td>${f(a)}</td><td>${f(b)}</td><td data-p="2" class="${a * b > 0 ? 'bom' : 'ruim'}">${f(a * b)}</td></tr>`).join('')}</tbody></table><p data-p="1"><strong>1.</strong> A nota de cada pessoa em cada constructo</p><p data-p="2"><strong>2.</strong> O produto das notas: o termo de interação</p><p data-p="3">Notas para o mesmo lado: produto alto</p><p><small>Notas inventadas, em desvios-padrão. Zero é a média.</small></p>`)
      await t.ate('No primeiro'); await t.revela(1); await t.ate('No segundo'); await t.revela(2); await t.ate('Porque o produto'); await t.revela(3)
    },
    async (t) => { await t.fecha(); await t.clica(t.elipse('SC')); await t.clica(t.p.getByRole('tab', { name: 'Propriedades' })); await t.ate('Cargas acima'); await t.aponta(t.p.locator('table.mini')); await t.ate('AVE de'); await t.aponta(t.p.locator('.panel.right dl.facts')) },
    async (t) => {
      await t.bootstrap(); await t.clica(t.secao(/^Moderação/)); const l = t.tabela(E).locator('tbody tr').first(), c = async (h) => l.locator('th,td').nth(await t.col(h, E).evaluate((e) => e.cellIndex))
      await t.ate('O termo de interação'); await t.aponta(await c(/^Coeficiente$/)); await t.ate('com p de'); await t.aponta(await c('Valor-p')); await t.ate('O sinal negativo'); await t.aponta(await c(/^Coeficiente$/)); await t.ate('O intervalo de', 1, 1.2); await t.clica(t.secao('Significância dos caminhos')); const r = t.tabela().locator('tbody tr').filter({ hasText: '−0,136' }); await t.aponta(r.locator('td', { hasText: '−0,136' }), r.locator('td', { hasText: '−0,012' })); await t.ate('Existe moderação'); await t.limpa()
    },
    async (t) => {
      await t.clica(t.secao(/^Moderação/)); const g = t.p.locator('.report-body svg[role=img], .report-body figure, .report-body .chart').first(); await t.seg(0.3); await t.aponta(g); await t.ate('Para quem acha fácil', 1, 1); const l = t.tabela(S).locator('tbody tr').first(), c = (x) => l.locator('td', { hasText: x }); await t.aponta(c('0,538')); await t.ate('Para quem está na'); await t.aponta(c('0,466')); await t.ate('Para quem acha difícil'); await t.aponta(c('0,395')); await t.ate('Em todos'); await t.aponta(g)
    },
    async (t) => { const l = t.tabela(E).locator('tbody tr').first(); await t.aponta(l.locator('td', { hasText: '0,014' })); await t.ate('Mas interações'); await t.aponta(t.p.locator('section.criteria').first()); await t.ate('Então o nosso'); await t.aponta(l.locator('td', { hasText: '0,014' }), l.locator('td', { hasText: 'médio' })) },
    async (t) => { await t.clica(t.aba('Modelo')); await t.seg(0.3); await t.aponta(t.p.locator('.canvas').getByText(/^0,466/).first()); await t.ate('É o efeito para'); await t.aponta(t.elipse('SC')); await t.ate('Por isso'); await t.limpa() },
    async (t) => {
      await t.clica(t.aba('Relatório')); await t.clica(t.secao('Intervalo do HTMT')); const l = t.tabela().locator('tbody tr').filter({ hasText: 'SC' }).filter({ hasText: 'COMP' }); await t.ate('O HTMT entre'); await t.aponta(l); await t.ate('o teto é 0,909'); await t.aponta(l.locator('td', { hasText: '0,909' }))
      await t.ate('E no de 90%'); await t.faixa('Intervalo de 90%: limite superior 0,900'); await t.ate('Ou seja'); await t.faixa(''); await t.ate('Em um artigo'); await t.limpa()
    },
    async (t) => {
      await t.corta(() => t.outroExemplo('Influenciadores')); await t.ate('A hipótese'); await t.aponta(t.elipse('PIC'), t.elipse('PQ'), t.elipse('PI')); await t.ate('A interação é', 1, 1.6); await t.corta(async () => { await t.bootstrap(); await t.clica(t.secao(/^Moderação/)) }); const l = t.tabela(E).locator('tbody tr').first(); await t.ate('A interação é'); await t.aponta(l.locator('td', { hasText: '0,047' }).first()); await t.ate('com p de'); await t.aponta(l.locator('td').last()); await t.ate('O intervalo vai', 1, 1.2); await t.clica(t.secao('Significância dos caminhos')); const r = t.tabela().locator('tbody tr').filter({ hasText: '−0,038' }).filter({ hasText: '0,134' }); await t.aponta(r.locator('td', { hasText: '−0,038' }), r.locator('td', { hasText: '0,134' })); await t.ate('E olhe', 1, 1.5); await t.clica(t.secao(/^Moderação/)); const s = t.tabela(S).locator('tbody tr').first(); await t.aponta(...['0,063', '0,109', '0,156'].map((x) => s.locator('td', { hasText: x }))); await t.ate('Se eu mostrasse'); await t.aponta(t.p.locator('.report-body svg[role=img], .report-body figure, .report-body .chart').first()); await t.ate('Primeiro o teste'); await t.aponta(l.locator('td').last())
    },
    async (t) => { await t.cartao(lista('Para guardar', ['Moderação é “depende”', 'Arraste do moderador <strong>até a seta</strong>', 'Quem decide: o termo de interação, no bootstrapping', 'Quem explica: o gráfico com os três níveis'])); for (const [i, s] of ['Moderação é', 'Arraste do', 'Quem decide', 'E quem explica'].entries()) { await t.ate(s); await t.revela(i + 1) } },
  ],
}
