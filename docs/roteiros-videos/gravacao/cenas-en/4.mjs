import { desenho as d, lista, tabela } from '../cartoes.mjs'
const ap = async (t, l, c, tab) => t.aponta(await t.cel(l, c, tab))
export default {
  prepara: async (t) => { await t.exemplo('simple model'); await t.calcular() },
  cenas: [
    async (t) => { await t.aponta(t.p.locator('nav.sections')); await t.ate('The ruler is'); const g = (n) => t.p.locator('nav.sections > div').filter({ has: t.p.locator('h2', { hasText: n }) }); await t.aponta(g('Quality criteria')); await t.ate('Only after'); await t.aponta(g('Final results')); await t.ate('Books call'); await t.limpa() },
    async (t) => { await t.aponta(t.tabela('Criteria check').locator('table')); await t.ate('There are three signs', 1, 1.6); await t.clica(t.secao('Reliability')); await t.seg(0.3); await t.aponta(t.linha('COMP')); await t.ate('Below each'); await t.aponta(t.p.locator('section.criteria').first()); await t.ate('When other authors'); await t.aponta(t.p.locator('section.criteria.is-other')) },
    async (t) => { await t.clica(t.secao('Outer loadings')); await t.ate('Whether each question'); await t.aponta(t.linha('like_1')); await t.ate('The limit is'); await t.aponta(t.p.locator('section.criteria').first()); await t.ate('The lowest is'); await ap(t, 'comp_2', 'Loading'); await t.ate('Between 0.40'); await t.aponta(t.p.locator('section.criteria').first()) },
    async (t) => {
      const b = (n, v, c) => `<div class="v-caixa" data-p="${n}" style="text-align:center"><h2>${n === 1 ? 'Reliable' : 'Not reliable'}</h2><p style="font:700 54px 'IBM Plex Mono'" class="${c}">${v}</p></div>`
      await t.cartao(`<h1>The same person, three weigh-ins</h1><div class="v-duas">${b(1, '70 · 70 · 71', 'bom')}${b(2, '70 · 55 · 92', 'ruim')}</div>`); await t.ate('If it reads 70, 70'); await t.revela(1); await t.ate('If it reads 70, 55'); await t.revela(2)
      await t.ate('There are three measures', 1, 1.4); await t.fecha(); await t.clica(t.secao('Reliability')); await t.ate("Cronbach's alpha"); await t.aponta(t.col('alpha')); await t.ate('Composite reliability'); await t.aponta(t.col('ρC')); await t.ate('Rho A'); await t.aponta(t.col('ρA')); await t.ate('For COMP'); await t.aponta(await t.cel('COMP', 'alpha'), await t.cel('COMP', 'ρA'), await t.cel('COMP', 'ρC')); await t.ate('Why is there'); await t.aponta(t.p.locator('section.criteria').first())
    },
    async (t) => { await t.aponta(t.col('AVE')); await t.ate('For COMP'); await ap(t, 'COMP', 'AVE'); await t.ate('And why does CUSA'); await t.aponta(t.linha('CUSA')) },
    async (t) => { await t.clica(t.secao('Discriminant validity')); await t.ate('The HTMT compares'); await t.aponta(t.tabela('HTMT').locator('table')); await t.ate('The limit is'); await t.aponta(t.p.locator('section.criteria').first()); await t.ate('Here the highest'); await ap(t, 'LIKE', 'COMP', 'HTMT'); await t.ate('The screen also'); await t.aponta(t.tabela('Fornell').locator('h3')); await t.ate('What is recommended'); await t.aponta(t.tabela('HTMT').locator('h3')) },
    async (t) => { await t.ate('But your study'); await t.outroExemplo('ECSI'); await t.calcular(); await t.ate('and several red'); await t.aponta(t.tabela('Criteria check').locator('table')); await t.ate('Start with the'); await t.clica(t.secao('Outer loadings')); await t.ate('CUSL2, one'); await ap(t, 'CUSL2', 'Loading'); await t.ate('The other two'); await t.aponta(t.linha('CUSL1'), t.linha('CUSL3')); await t.ate('But CUSL2'); await t.aponta(t.linha('CUSL2')) },
    async (t) => {
      await t.clica(t.aba('Model')); await t.clica(t.elipse('Loyalty')); await t.ate('and remove', 1, 0.6); await t.clica(t.botao('Remove CUSL2')); await t.ate('I calculate again', 1, 0.2); await t.calcular(); await t.clica(t.secao('Reliability')); await t.ate('The alpha of'); await ap(t, 'Loyalty', 'alpha'); await t.ate('The AVE went'); await ap(t, 'Loyalty', 'AVE')
      await t.ate('And the R² hardly'); await t.cartao(tabela('Loyalty, before and after', ['', 'With CUSL2', 'Without CUSL2'], [['Cronbach’s alpha', '<span class="ruim">0.472</span>', '<span class="bom">0.703</span>'], ['ρC', '0.722', '0.867'], ['AVE', '0.517', '0.766'], ['HTMT with Satisfaction', '<span class="ruim">0.957</span>', '<span class="lar">0.855</span>'], ['R²', '0.457', '0.454']])); await t.revela(5)
    },
    async (t) => {
      await t.fecha(); await t.ate('The AVE of Image'); await ap(t, 'Image', 'AVE'); await t.ate('But the HTMT between image'); await t.clica(t.secao('Discriminant validity')); await ap(t, 'Quality', 'Image', 'HTMT'); await t.ate('Expectation is worse'); await t.clica(t.secao('Reliability')); await t.aponta(t.linha('Expectation'))
      await t.ate('And quality and satisfaction', 1, 1); await t.clica(t.secao('Discriminant validity')); await ap(t, 'Satisfaction', 'Quality', 'HTMT'); await t.ate('Remove one question'); await t.limpa()
    },
    async (t) => {
      await t.outroExemplo('extended model'); await t.aponta(t.elipse('QUAL')); await t.ate('In formative ones'); await t.aponta(...['QUAL', 'PERF', 'CSOR', 'ATTR'].map(t.elipse)); await t.ate('Here there are three', 1, 0.8)
      await t.cartao(lista('Three tests for formative constructs', ['Does the sum of the ingredients represent the whole concept?', 'Is any ingredient repeated?', 'Does each ingredient contribute?'])); for (const [i, s] of ['First:', 'Second:', 'Third:'].entries()) { await t.ate(s); await t.revela(i + 1) }
    },
    async (t) => {
      await t.fecha(); await t.clica(t.botao('New model')); await t.digita(t.p.getByPlaceholder('Find indicator'), 'qual'); await t.aponta(t.p.locator('[data-item="qual_global"]')); await t.ate('I create a model'); const i = (n) => t.p.locator(`[data-item="qual_${n}"]`)
      await t.clica(i(1)); await t.clica(i(8), { shift: true }); let c = await t.centro(i(1)); await t.arrasta(c.slice(0, 2), [520, 400], 14); await t.dialogo().waitFor(); await t.clica(t.dialogo().getByLabel('Formative')); await t.clica(t.botao('Create', { exact: true }))
      await t.corta(async () => { c = await t.centro(i('global')); await t.arrasta(c.slice(0, 2), [860, 300], 14); await t.dialogo().waitFor(); await t.dialogo().getByLabel('Name').fill('GLOBAL'); await t.clica(t.botao('Create', { exact: true })); await t.clica(t.botao('Arrange', { exact: true })); await t.seg(0.6) })
      await t.p.keyboard.press('c'); const a = await t.centro(t.elipse('QUAL')), b = await t.centro(t.elipse('GLOBAL')); await t.arrasta(a.slice(0, 2), b.slice(0, 2), 14); await t.p.keyboard.press('v'); await t.num('0.805').waitFor(); await t.ate('The path came out'); await t.aponta(t.num('0.805')); await t.ate('Think about this'); await t.limpa()
    },
    async (t) => {
      await t.clica(t.p.locator('.tree-item', { hasText: 'Extended' })); await t.seg(0.3); await t.calcular(); await t.clica(t.secao('Collinearity')); await t.ate('Below 3'); await t.aponta(t.p.locator('section.criteria').first()); await t.ate('Among the ingredients'); await ap(t, 'qual_3', 'VIF', 'Indicators'); await t.ate('The inner model table'); await ap(t, 'QUAL → COMP', 'VIF', 'Inner model')
      await t.ate('The third test', 1, 0.8); await t.clica(t.secao('Outer weights')); await t.ate('The weight of qual_6'); await ap(t, 'qual_6', 'Weight'); await t.ate('That of qual_4'); await ap(t, 'qual_4', 'Weight'); await t.ate('To know whether'); await t.limpa()
    },
    async (t) => {
      await t.clica(t.aba('Model')); await t.clica(t.p.locator('.tree-item', { hasText: 'Simple' })); await t.seg(0.3); await t.calcular(); await t.clica(t.secao('Path coefficients')); await t.ate('the row is'); await t.aponta(t.tabela().locator('table')); await t.ate('Satisfaction is what'); await ap(t, 'CUSA', 'CUSL')
      await t.ate('For the R², the book', 1, 0.8); await t.clica(t.secao(/^R²$/)); await t.aponta(t.p.locator('section.criteria').first()); await t.ate('Loyalty, with'); await t.aponta(t.linha('CUSL')); await t.ate('Satisfaction, with'); await t.aponta(t.linha('CUSA')); await t.ate('Compare it with'); await t.limpa(); await t.ate('And prefer'); await t.aponta(t.col('Adjusted'))
    },
    async (t) => {
      await t.clica(t.secao(/^f²$/)); await t.aponta(t.linha('CUSA → CUSL')); await t.ate('With satisfaction in'); await t.cartao(`<h1>How much would satisfaction be missed?</h1><p data-p="1" style="font-size:40px">With CUSA: R² = <strong>0.562</strong></p><p data-p="2" style="font-size:40px">Without CUSA: R² = <strong>0.386</strong></p><p data-p="3" style="font-size:44px"><code>(0.562 − 0.386) ÷ (1 − 0.562) ≈ 0.40</code></p>`); await t.revela(1); await t.ate('Without it'); await t.revela(2); await t.ate('The difference'); await t.revela(3)
      await t.ate('The cutoffs are'); await t.fecha(); await t.aponta(t.p.locator('section.criteria').first()); await t.ate('As for competence'); await t.aponta(t.linha('COMP → CUSL'))
    },
    async (t) => { await t.clica(t.secao('Path coefficients')); await t.ate('Competence hardly'); await ap(t, 'COMP', 'CUSL'); await t.ate('But it increases'); await t.clica(t.secao('Indirect effects')); await t.aponta(t.p.locator('.report-table tbody tr').filter({ hasText: 'COMP → CUSA → CUSL' })); await t.ate('Direct plus'); await t.clica(t.secao('Total effects')); await ap(t, 'COMP', 'CUSL'); await t.ate('Whether this is'); await t.limpa() },
    async (t) => { await t.clica(t.botao('Copy table').first()); await t.ate('At the end of the list'); await t.aponta(t.p.locator('nav.sections .export')) },
    async (t) => { await t.cartao(lista('The reading order', ['<strong>Reflective:</strong> loadings, reliability, AVE and HTMT', '<strong>Formative:</strong> redundancy, VIF and weights', '<strong>Structural:</strong> inner VIF, paths, R² and f²', 'Up next: is the result solid, or was it luck?'])); for (const [i, s] of ['Reflective:', 'Formative:', 'Structural:', 'We still need'].entries()) { await t.ate(s); await t.revela(i + 1) } },
  ],
}
void d
