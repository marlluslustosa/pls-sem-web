import { desenho as d, lista } from '../cartoes.mjs'
const marca = async (t, quais) => { const l = t.dialogo().locator('tbody tr'); for (let i = 0, n = await l.count(); i < n; i++) { const nome = await l.nth(i).locator('input').nth(1).inputValue(), c = l.nth(i).locator('[type=checkbox]'), quer = quais.includes(nome); if ((await c.isChecked()) !== quer) await t.clica(c) } }
export default {
  prepara: async (t) => { await t.exemplo('simple model'); await t.clica(t.botao('New model')) },
  cenas: [
    async (t) => {
      await t.cartao(lista('First the sentence, then the arrow', ['Competence increases satisfaction', 'Liking increases satisfaction', 'Competence and liking increase loyalty', 'Satisfaction increases loyalty']))
      await t.ate('Competence and liking'); await t.revela(1); await t.seg(0.7); await t.revela(2); await t.ate('Both also'); await t.revela(3); await t.ate('And satisfaction'); await t.revela(4)
    },
    async (t) => {
      await t.fecha(); await t.ate('I search'); await t.digita(t.p.getByPlaceholder('Find indicator'), 'comp'); const i = (n) => t.p.locator(`[data-item="comp_${n}"]`); await t.ate('click the first one'); await t.clica(i(1)); await t.ate('hold Shift'); await t.clica(i(3), { shift: true })
      await t.ate('I drag all three'); const [x, y] = await t.centro(i(1)); await t.arrasta([x, y], [600, 330]); await t.dialogo().waitFor(); await t.ate('The tool suggests'); await t.aponta(t.dialogo().getByLabel('Name')); await t.ate('and asks whether'); await t.aponta(t.dialogo().locator('fieldset')); await t.ate('Create'); await t.clica(t.botao('Create', { exact: true }))
    },
    async (t) => {
      await t.digita(t.p.getByPlaceholder('Find indicator'), ''); await t.ate('or ask the tool', 1, 1); await t.move(800, 600); await t.p.mouse.click(800, 600, { button: 'right' }); await t.seg(0.4); await t.clica(t.p.getByRole('menuitem', { name: /Build from/ })); await t.ate('I tick'); await marca(t, ['LIKE', 'CUSA', 'CUSL'])
      await t.ate('CUSA comes'); await t.dialogo().locator('tbody').first().evaluate((e) => e.querySelectorAll('tr')[2].scrollIntoView({ block: 'center', behavior: 'smooth' })); await t.seg(0.6); await t.aponta(t.dialogo().locator('tbody tr').nth(2))
      await t.ate('Use it when', 1, 3); await t.clica(t.botao('Create 3 constructs')); await t.ate('I click Arrange', 1, 1); await t.clica(t.botao('Arrange', { exact: true })); await t.seg(0.8); await t.clica(t.botao('Fit view'))
    },
    async (t) => { await t.aponta(...['COMP', 'LIKE', 'CUSA', 'CUSL'].map(t.elipse)); await t.ate('The panel on the right'); const a = t.p.locator('.panel.right').getByText(/not connected/).first(); await t.aponta(a); await t.ate('If you click the warning'); await t.clica(a) },
    async (t) => {
      await t.ate('I press the C'); await t.p.keyboard.press('c'); await t.aponta(t.botao('Connect', { exact: true })); await t.ate('drag from COMP'); await t.limpa(); const a = await t.centro(t.elipse('COMP')), b = await t.centro(t.elipse('CUSA')); await t.arrasta(a.slice(0, 2), b.slice(0, 2)); await t.p.keyboard.press('v')
      await t.ate('I can also type'); await t.clica(t.p.getByRole('tab', { name: /Hypotheses/ })); const h = t.p.getByLabel('Type a hypothesis'); await t.ate('I type LIKE'); await t.digita(h, 'LIKE -> CUSA', { enter: true }); await t.ate('I do the same')
      for (const s of ['COMP -> CUSL', 'LIKE -> CUSL', 'CUSA -> CUSL']) await t.digita(h, s, { enter: true })
      await t.num('R² 0.562').waitFor(); await t.clica(t.botao('Arrange', { exact: true })); await t.seg(0.7); await t.clica(t.botao('Fit view')); await t.ate('The R² of satisfaction'); await t.aponta(t.num('R² 0.295')); await t.ate('0.562'); await t.aponta(t.num('R² 0.562')); await t.ate('You have just'); await t.limpa()
    },
    async (t) => { await t.ate('I will try'); await t.digita(t.p.getByLabel('Type a hypothesis'), 'CUSL -> COMP', { enter: true }); await t.ate("It won't let me", 1, 0.1); await t.aponta(t.p.locator('.toast.error')); await t.ate('competence leads'); await t.aponta(...['COMP', 'CUSA', 'CUSL'].map(t.elipse)); await t.ate('If your theory'); await t.limpa(); await t.digita(t.p.getByLabel('Type a hypothesis'), '') },
    async (t) => {
      const lado = (n, itens, saem) => d.svg(560, 330, d.el(400, 165, 118, n) + itens.map((s, i) => d.caixa(10, 32 + i * 110, 205, s) + (saem ? d.seta(292, 140 + i * 25, 222, 55 + i * 110) : d.seta(218, 55 + i * 110, 288, 142 + i * 23))).join(''))
      await t.cartao(`<h1>Symptoms or ingredients?</h1><div class="v-duas"><div class="v-caixa" data-p="1"><h2>Reflective: symptoms</h2>${lado('Infection', ['Fever', 'Pain', 'Tiredness'], true)}<p>The idea causes the answers.</p></div><div class="v-caixa" data-p="2"><h2>Formative: ingredients</h2>${lado('Stress', ['Job loss', 'Moving', 'New child'], false)}<p>The answers form the idea.</p></div></div>`)
      await t.ate('In a reflective construct'); await t.revela(1); await t.ate('In a formative construct'); await t.revela(2)
    },
    async (t) => {
      await t.cartao(lista('Three questions to decide', ['Does the idea cause the answers, or do the answers build the idea?', 'Are the questions interchangeable?', 'If one goes up, should the others go up too?', '<strong>Theory</strong> decides, never the result']))
      for (const [i, s] of ['First:', 'Second:', 'Third:', 'What decides'].entries()) { await t.ate(s); await t.revela(i + 1) }
    },
    async (t) => {
      await t.fecha(); await t.clica(t.elipse('COMP'), { botao: 'right' }); await t.ate('Make formative', 1, 0.6); await t.clica(t.p.getByRole('menuitem', { name: /Make formative/ })); await t.num('R² 0.310').waitFor(); await t.ate('The arrows of the'); const c = [1, 2, 3].map((i) => t.num(`comp_${i}`)); await t.aponta(...c)
      await t.ate('Now we see weights'); await t.aponta(...['0.873', '0.202', '0.031'].map((x) => t.num(x))); await t.ate('The R² of satisfaction'); await t.aponta(t.num('R² 0.310')); await t.ate('and the path went'); await t.aponta(t.num('0.226')); await t.ate('It is tempting'); await t.limpa(); await t.ate('I undo it'); await t.p.keyboard.press('Control+z'); await t.num('R² 0.295').waitFor()
    },
    async (t) => { await t.clica(t.p.locator('.tree-item', { hasText: 'Extended' })); await t.pronto(); await t.seg(0.4); await t.clica(t.botao('Fit view')); await t.ate('QUAL is'); await t.aponta(t.elipse('QUAL')); await t.ate('made up of eight'); await t.aponta(...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => t.num(`qual_${i}`))) },
    async (t) => {
      await t.clica(t.p.locator('.tree-item').filter({ hasText: /^Model$/ })); await t.seg(0.5); await t.clica(t.botao('Fit view')); const s = (n) => t.p.locator('.label-options label').filter({ hasText: n }).locator('select')
      await t.ate('on the arrows'); await t.escolhe(s('Paths'), 'f2'); await t.ate('in the ellipses'); await t.escolhe(s('Constructs'), 'ave'); await t.ate('on the rectangles'); await t.aponta(s('Indicators')); await t.ate('If the model looks'); await t.clica(t.elipse('COMP'), { botao: 'right' }); await t.seg(0.3); await t.clica(t.p.getByRole('menuitem', { name: 'Hide indicators' }))
      await t.ate('This changes only'); await s('Paths').selectOption('coef'); await s('Constructs').selectOption('r2'); await t.clica(t.elipse('COMP'), { botao: 'right' }); await t.seg(0.3); await t.clica(t.p.getByRole('menuitem', { name: 'Show indicators' }))
    },
    async (t) => { const b = t.botao('Duplicate model'); await t.aponta(t.p.locator('.row-actions').first()); await t.ate('duplicate'); await t.clica(b.first()); await t.seg(0.3); await t.ate('And Control Z'); await t.aponta(t.botao('Undo')) },
    async (t) => { await t.ate('First the sentence'); await t.limpa(); await t.ate('I click Calculate'); await t.calcular() },
  ],
}
