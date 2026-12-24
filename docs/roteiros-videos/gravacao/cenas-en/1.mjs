import { lista } from '../cartoes.mjs'
export default { cenas: [
  async (t) => { await t.move(560, 520); await t.ate('Notice that'); await t.move(1010, 300); await t.ate('In this video'); await t.aponta(t.p.locator('.hero-copy h1')); await t.ate("You don't need"); await t.limpa() },
  async (t) => {
    await t.clica(t.botao('Open the example from the book')); await t.pronto()
    await t.ate('Each ellipse'); await t.aponta(...['COMP', 'LIKE', 'CUSA', 'CUSL'].map(t.elipse))
    for (const c of ['LIKE', 'COMP', 'CUSA', 'CUSL']) { await t.ate(`${c} is`); await t.aponta(t.elipse(c)) }
    await t.ate('Each rectangle'); await t.aponta(...[1, 2, 3].map((i) => t.num(`like_${i}`)))
    await t.ate('whether they identify'); await t.aponta(t.num('like_1')); await t.ate('whether they would regret'); await t.aponta(t.num('like_2')); await t.ate('whether they see it'); await t.aponta(t.num('like_3'))
    await t.ate('Think of a fever'); await t.limpa(); await t.ate('The infection is the construct'); await t.aponta(t.elipse('LIKE')); await t.ate('The symptoms are'); await t.aponta(...[1, 2, 3].map((i) => t.num(`like_${i}`)))
  },
  async (t) => {
    await t.aponta(t.num('0.424')); await t.ate('the more customers like'); await t.aponta(t.elipse('LIKE'), t.elipse('CUSA')); await t.ate('The number on the arrow'); await t.aponta(t.num('0.424'))
    await t.ate('From LIKE to CUSA'); await t.aponta(t.num('0.424')); await t.ate('From COMP to CUSA'); await t.aponta(t.num('0.162')); await t.ate('So, for satisfaction'); await t.aponta(t.num('0.424'), t.num('0.162'))
    await t.ate('when LIKE goes up'); await t.aponta(t.num('0.424')); await t.ate('A standard deviation is'); await t.limpa()
  },
  async (t) => {
    await t.aponta(t.num('R² 0.295'), t.num('R² 0.562')); await t.ate('Some customers'); await t.aponta(t.elipse('CUSL')); await t.ate('0.562'); await t.aponta(t.num('R² 0.562'))
    await t.ate('competence, liking'); await t.aponta(...['COMP', 'LIKE', 'CUSA'].map(t.elipse)); await t.ate('For satisfaction, the'); await t.aponta(t.num('R² 0.295'))
  },
  async (t) => {
    await t.aponta(t.p.locator('ol.steps')); await t.ate('which one you are in'); await t.aponta(t.p.locator('footer.guide')); await t.ate('Step 1'); await t.clica(t.passo('Data')); await t.ate('Each row'); await t.aponta(t.p.locator('tbody tr').first())
    await t.ate('344 rows'); await t.aponta(t.p.locator('.page-head p')); await t.ate('This is the screen'); await t.aponta(t.p.locator('thead tr').first())
  },
  async (t) => {
    await t.clica(t.passo('Model')); await t.ate('This is where you draw'); await t.aponta(t.botao('Construct', { exact: true }), t.botao('Connect', { exact: true })); await t.ate('The numbers on the drawing'); await t.aponta(t.num('0.504'), t.num('0.342'))
    await t.ate('Step 3'); await t.aponta(t.p.locator('.calculate')); await t.ate('It combines'); await t.aponta(...[1, 2, 3].map((i) => t.num(`comp_${i}`))); await t.ate('Then it adjusts'); await t.limpa()
    await t.ate('In this example'); await t.aponta(t.p.locator('dl.facts')); await t.ate('With the scores'); await t.calcular()
  },
  async (t) => {
    await t.aponta(t.tabela('Explained variance').locator('table')); await t.ate('a list of checks'); await t.aponta(t.tabela('Criteria check').locator('table'))
    await t.ate('Each table'); await t.clica(t.secao('Reliability')); await t.seg(0.5); await t.aponta(t.linha('COMP')); await t.ate('And below it'); await t.aponta(t.p.locator('section.criteria').first()); await t.ate('When there is something'); await t.limpa()
  },
  async (t) => {
    const b = t.p.locator('nav.sections > div').filter({ has: t.p.locator('h2', { hasText: 'Bootstrapping' }) }), q = t.p.locator('nav.sections > div').filter({ has: t.p.locator('h2', { hasText: 'Prediction' }) })
    await t.ate('The answer comes'); await t.aponta(b); await t.ate('And there is also'); await t.aponta(q); await t.ate('Both are in'); await t.aponta(t.p.getByRole('menuitem', { name: 'Calculate', exact: true }))
  },
  async (t) => {
    await t.inicio(); await t.ate('the data stay'); await t.aponta(t.p.locator('.hero-copy p')); await t.ate('For that same reason'); await t.aponta(t.p.locator('.start-columns section').first())
    await t.ate('So, where'); await t.p.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' })); await t.p.locator('main.start').evaluate((e) => e.scrollTo({ top: 0, behavior: 'smooth' })); await t.ate('click Tutorial'); await t.aponta(t.botao('Tutorial', { exact: true })); await t.ate('click Use my'); await t.aponta(t.botao('Use my data'))
    await t.ate('And if you are coming'); await t.clica(t.p.getByRole('menuitem', { name: 'Help' })); await t.seg(0.4); await t.aponta(t.p.getByRole('menuitem', { name: /SmartPLS/ })); await t.seg(2.5); await t.limpa(); await t.p.keyboard.press('Escape')
  },
  async (t) => {
    await t.cartao(lista('To remember', ['An <strong>ellipse</strong> is a construct: an idea', 'A <strong>rectangle</strong> is an indicator: a question', 'An <strong>arrow</strong> is a hypothesis', '<strong>R²</strong> tells how much the model explains', 'Data, Model, Calculate, Interpret']))
    for (const [i, s] of ['ellipse is', 'rectangle is', 'arrow is', 'the R²', 'Data, model'].entries()) { await t.ate(s); await t.revela(i + 1) }
  },
] }
