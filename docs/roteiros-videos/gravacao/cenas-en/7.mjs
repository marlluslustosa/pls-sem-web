import { desenho as d, duas, lista } from '../cartoes.mjs'
const ap = async (t, l, c, tab) => t.aponta(await t.cel(l, c, tab))
const E = 'Interaction effect', S = 'Simple slopes'
export default {
  prepara: (t) => t.exemplo('simple model'),
  cenas: [
    async (t) => { await t.cartao(`<h1 style="font-size:62px">Is a satisfied customer a loyal customer?</h1><p data-p="1" style="font-size:44px;font-weight:700" class="lar">It depends.</p><p data-p="2" style="font-size:32px">When the strength of a relationship depends on a third thing: <strong>moderation</strong></p>`); await t.ate('it depends.'); await t.revela(1); await t.ate('When the strength'); await t.revela(2) },
    async (t) => {
      const med = d.svg(560, 260, d.seta(150, 205, 215, 110) + d.seta(345, 110, 410, 205) + d.el(85, 215, 72, 'A') + d.el(280, 80, 72, 'M') + d.el(475, 215, 72, 'B')), mod = d.svg(560, 260, d.seta(160, 205, 398, 205) + d.seta(280, 125, 280, 196, '', '#7a4a9c', '10 7') + d.el(85, 205, 72, 'A') + d.el(280, 80, 72, 'M') + d.el(475, 205, 72, 'B'))
      await t.cartao(duas('Two similar names', `<h2>Mediation</h2>${med}<p>A bridge: the route the effect takes.</p>`, `<h2>Moderation</h2>${mod}<p>A volume knob: when it is stronger.</p>`)); await t.ate('The mediator is'); await t.revela(1); await t.ate('The moderator is'); await t.revela(2)
    },
    async (t) => { await t.fecha(); await t.aponta(t.num('0.504')); await t.ate('The data already', 1, 1); await t.digita(t.p.getByPlaceholder('Find indicator'), 'switch'); const i = (n) => t.p.locator(`[data-item="switch_${n}"]`); for (const [f, n] of [['whether switching takes', 1], ['whether it is expensive', 2], ['whether it takes effort', 3], ['and whether it would', 4]]) { await t.ate(f); await t.aponta(i(n)) } },
    async (t) => {
      const i = (n) => t.p.locator(`[data-item="switch_${n}"]`); await t.clica(i(1)); await t.clica(i(4), { shift: true }); const a = await t.centro(t.elipse('CUSA')), b = await t.centro(t.elipse('CUSL')), o = await t.centro(i(1)); await t.arrasta(o.slice(0, 2), [(a[0] + b[0]) / 2 + 20, a[1] + 175]); await t.dialogo().waitFor()
      const n = t.dialogo().getByLabel('Name'); await t.ate('The suggested name'); await t.aponta(n); await t.ate('and I change'); await t.digita(n, 'SC'); await t.ate('Reflective, because'); await t.aponta(t.dialogo().locator('fieldset')); await t.ate('The numbers vanished', 1, 1.2); await t.clica(t.botao('Create', { exact: true })); await t.ate('SC is still'); await t.aponta(t.elipse('SC'))
    },
    async (t) => {
      await t.limpa(); await t.p.keyboard.press('c'); await t.seg(0.5); const s = await t.centro(t.elipse('SC')), a = await t.centro(t.elipse('CUSA')), b = await t.centro(t.elipse('CUSL')); await t.arrasta(s.slice(0, 2), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 45); await t.p.keyboard.press('v'); await t.num('−0.071').waitFor()
      await t.ate('The dashed purple'); await t.aponta(t.num('−0.071')); await t.ate('And there is also'); await t.aponta(t.num('0.069')); await t.ate('If you prefer', 1, 0.8); await t.clica(t.p.getByRole('tab', { name: /Hypotheses/ })); await t.seg(0.3); await t.aponta(t.p.locator('.hypotheses li').filter({ hasText: '*' }).or(t.p.locator('.hypotheses li').last()).last())
    },
    async (t) => {
      const l = [['Ann', 1.2, 0.8], ['Ben', 0.9, -1.1], ['Carl', -1.0, -1.3]], f = (v) => v.toFixed(2).replace('-', '−')
      await t.cartao(`<h1>Two stages</h1><table><thead><tr><th>Person</th><th>CUSA score</th><th>SC score</th><th data-p="2">CUSA × SC</th></tr></thead><tbody>${l.map(([n, a, b]) => `<tr><th>${n}</th><td>${f(a)}</td><td>${f(b)}</td><td data-p="2" class="${a * b > 0 ? 'bom' : 'ruim'}">${f(a * b)}</td></tr>`).join('')}</tbody></table><p data-p="1"><strong>1.</strong> Each person’s score on each construct</p><p data-p="2"><strong>2.</strong> The product of the scores: the interaction term</p><p data-p="3">Scores on the same side: high product</p><p><small>Made-up scores, in standard deviations. Zero is the average.</small></p>`)
      await t.ate('In the first'); await t.revela(1); await t.ate('In the second'); await t.revela(2); await t.ate('Because the product'); await t.revela(3)
    },
    async (t) => { await t.fecha(); await t.clica(t.elipse('SC')); await t.clica(t.p.getByRole('tab', { name: 'Properties' })); await t.ate('Loadings above'); await t.aponta(t.p.locator('table.mini')); await t.ate('an AVE of'); await t.aponta(t.p.locator('.panel.right dl.facts')) },
    async (t) => {
      await t.bootstrap(); await t.clica(t.secao(/^Moderation/)); const l = t.tabela(E).locator('tbody tr').first(), c = async (h) => l.locator('th,td').nth(await t.col(h, E).evaluate((e) => e.cellIndex))
      await t.ate('The interaction term'); await t.aponta(await c(/^Coefficient$/)); await t.ate('with a p of'); await t.aponta(await c('p value')); await t.ate('The negative sign'); await t.aponta(await c(/^Coefficient$/)); await t.ate('The confidence interval', 1, 1.2); await t.clica(t.secao('Path significance')); const r = t.tabela().locator('tbody tr').filter({ hasText: '−0.136' }); await t.aponta(r.locator('td', { hasText: '−0.136' }), r.locator('td', { hasText: '−0.012' })); await t.ate('There is moderation'); await t.limpa()
    },
    async (t) => {
      await t.clica(t.secao(/^Moderation/)); const g = t.p.locator('.report-body svg[role=img], .report-body figure, .report-body .chart').first(); await t.seg(0.3); await t.aponta(g); await t.ate('For those who find it easy', 1, 1); const l = t.tabela(S).locator('tbody tr').first(), c = (x) => l.locator('td', { hasText: x }); await t.aponta(c('0.538')); await t.ate('For those at the'); await t.aponta(c('0.466')); await t.ate('For those who find it hard'); await t.aponta(c('0.395')); await t.ate('In every group'); await t.aponta(g)
    },
    async (t) => { const l = t.tabela(E).locator('tbody tr').first(); await t.aponta(l.locator('td', { hasText: '0.014' })); await t.ate('But interactions'); await t.aponta(t.p.locator('section.criteria').first()); await t.ate('So ours'); await t.aponta(l.locator('td', { hasText: '0.014' }), l.locator('td', { hasText: 'medium' })) },
    async (t) => { await t.clica(t.aba('Model')); await t.seg(0.3); await t.aponta(t.p.locator('.canvas').getByText(/^0.466/).first()); await t.ate('It is the effect for'); await t.aponta(t.elipse('SC')); await t.ate('So, to test'); await t.limpa() },
    async (t) => {
      await t.clica(t.aba('Report')); await t.clica(t.secao('HTMT interval')); const l = t.tabela().locator('tbody tr').filter({ hasText: 'SC' }).filter({ hasText: 'COMP' }); await t.ate('The HTMT between'); await t.aponta(l); await t.ate('the upper bound is 0.909'); await t.aponta(l.locator('td', { hasText: '0.909' }))
      await t.ate('And in the 90%'); await t.faixa('90% interval: upper bound 0.900'); await t.ate('In other words'); await t.faixa(''); await t.ate('In an article'); await t.limpa()
    },
    async (t) => {
      await t.corta(() => t.outroExemplo('influencers')); await t.ate('The hypothesis'); await t.aponta(t.elipse('PIC'), t.elipse('PQ'), t.elipse('PI')); await t.ate('The interaction is', 1, 1.6); await t.corta(async () => { await t.bootstrap(); await t.clica(t.secao(/^Moderation/)) }); const l = t.tabela(E).locator('tbody tr').first(); await t.ate('The interaction is'); await t.aponta(l.locator('td', { hasText: '0.047' }).first()); await t.ate('with a p of'); await t.aponta(l.locator('td').last()); await t.ate('The interval goes', 1, 1.2); await t.clica(t.secao('Path significance')); const r = t.tabela().locator('tbody tr').filter({ hasText: '−0.038' }).filter({ hasText: '0.134' }); await t.aponta(r.locator('td', { hasText: '−0.038' }), r.locator('td', { hasText: '0.134' })); await t.ate('And watch out', 1, 1.5); await t.clica(t.secao(/^Moderation/)); const s = t.tabela(S).locator('tbody tr').first(); await t.aponta(...['0.063', '0.109', '0.156'].map((x) => s.locator('td', { hasText: x }))); await t.ate('If I showed'); await t.aponta(t.p.locator('.report-body svg[role=img], .report-body figure, .report-body .chart').first()); await t.ate('First the test'); await t.aponta(l.locator('td').last())
    },
    async (t) => { await t.cartao(lista('To remember', ['Moderation means “it depends”', 'Drag from the moderator <strong>to the arrow</strong>', 'What decides: the interaction term, in bootstrapping', 'What explains: the chart with the three levels'])); for (const [i, s] of ['Moderation means', 'Drag from', 'What decides', 'And what explains'].entries()) { await t.ate(s); await t.revela(i + 1) } },
  ],
}
