import { lista } from '../cartoes.mjs'
export default { cenas: [
  async (t) => { await t.move(560, 520); await t.ate('Repare que'); await t.move(1010, 300); await t.ate('Neste vídeo'); await t.aponta(t.p.locator('.hero-copy h1')); await t.ate('Você não precisa'); await t.limpa() },
  async (t) => {
    await t.clica(t.botao('Abrir o exemplo do livro')); await t.pronto()
    await t.ate('Cada elipse'); await t.aponta(...['COMP', 'LIKE', 'CUSA', 'CUSL'].map(t.elipse))
    for (const c of ['LIKE', 'COMP', 'CUSA', 'CUSL']) { await t.ate(`${c} é`); await t.aponta(t.elipse(c)) }
    await t.ate('Cada retângulo'); await t.aponta(...[1, 2, 3].map((i) => t.num(`like_${i}`)))
    await t.ate('se ela se identifica'); await t.aponta(t.num('like_1')); await t.ate('se lamentaria'); await t.aponta(t.num('like_2')); await t.ate('se a considera'); await t.aponta(t.num('like_3'))
    await t.ate('Pense em febre'); await t.limpa(); await t.ate('A infecção é o constructo'); await t.aponta(t.elipse('LIKE')); await t.ate('Os sintomas são'); await t.aponta(...[1, 2, 3].map((i) => t.num(`like_${i}`)))
  },
  async (t) => {
    await t.aponta(t.num('0,424')); await t.ate('quanto mais o cliente gosta'); await t.aponta(t.elipse('LIKE'), t.elipse('CUSA')); await t.ate('O número em cima'); await t.aponta(t.num('0,424'))
    await t.ate('De LIKE para CUSA'); await t.aponta(t.num('0,424')); await t.ate('De COMP para CUSA'); await t.aponta(t.num('0,162')); await t.ate('Então, para'); await t.aponta(t.num('0,424'), t.num('0,162'))
    await t.ate('quando LIKE sobe'); await t.aponta(t.num('0,424')); await t.ate('Desvio-padrão é'); await t.limpa()
  },
  async (t) => {
    await t.aponta(t.num('R² 0,295'), t.num('R² 0,562')); await t.ate('Alguns clientes'); await t.aponta(t.elipse('CUSL')); await t.ate('0,562'); await t.aponta(t.num('R² 0,562'))
    await t.ate('competência, simpatia'); await t.aponta(...['COMP', 'LIKE', 'CUSA'].map(t.elipse)); await t.ate('Na satisfação'); await t.aponta(t.num('R² 0,295'))
  },
  async (t) => {
    await t.aponta(t.p.locator('ol.steps')); await t.ate('em qual deles'); await t.aponta(t.p.locator('footer.guide')); await t.ate('Passo 1'); await t.clica(t.passo('Dados')); await t.ate('Cada linha'); await t.aponta(t.p.locator('tbody tr').first())
    await t.ate('344 linhas'); await t.aponta(t.p.locator('.page-head p')); await t.ate('É nesta tela'); await t.aponta(t.p.locator('thead tr').first())
  },
  async (t) => {
    await t.clica(t.passo('Modelo')); await t.ate('É onde você'); await t.aponta(t.botao('Constructo', { exact: true }), t.botao('Conectar', { exact: true })); await t.ate('Os números do desenho'); await t.aponta(t.num('0,504'), t.num('0,342'))
    await t.ate('Passo 3'); await t.aponta(t.p.locator('.calculate')); await t.ate('Ele junta'); await t.aponta(...[1, 2, 3].map((i) => t.num(`comp_${i}`))); await t.ate('Depois ele ajusta'); await t.limpa()
    await t.ate('Neste exemplo'); await t.aponta(t.p.locator('dl.facts')); await t.ate('Com as notas'); await t.calcular()
  },
  async (t) => {
    await t.aponta(t.tabela('Variância explicada').locator('table')); await t.ate('uma lista de verificações'); await t.aponta(t.tabela('Verificação').locator('table'))
    await t.ate('Cada tabela'); await t.clica(t.secao('Confiabilidade')); await t.seg(0.5); await t.aponta(t.linha('COMP')); await t.ate('E embaixo'); await t.aponta(t.p.locator('section.criteria').first()); await t.ate('Quando há algo'); await t.limpa()
  },
  async (t) => {
    const b = t.p.locator('nav.sections > div').filter({ has: t.p.locator('h2', { hasText: 'Bootstrapping' }) }), q = t.p.locator('nav.sections > div').filter({ has: t.p.locator('h2', { hasText: 'Predição' }) })
    await t.ate('Quem responde'); await t.aponta(b); await t.ate('E há também'); await t.aponta(q); await t.ate('Os dois ficam'); await t.aponta(t.p.getByRole('menuitem', { name: 'Calcular', exact: true }))
  },
  async (t) => {
    await t.inicio(); await t.ate('os dados ficam'); await t.aponta(t.p.locator('.hero-copy p')); await t.ate('Por isso mesmo'); await t.aponta(t.p.locator('.start-columns section').first())
    await t.ate('E agora'); await t.p.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' })); await t.p.locator('main.start').evaluate((e) => e.scrollTo({ top: 0, behavior: 'smooth' })); await t.ate('clique em Tutorial'); await t.aponta(t.botao('Tutorial', { exact: true })); await t.ate('clique em Usar'); await t.aponta(t.botao('Usar meus dados'))
    await t.ate('E se você vem'); await t.clica(t.p.getByRole('menuitem', { name: 'Ajuda' })); await t.seg(0.4); await t.aponta(t.p.getByRole('menuitem', { name: /SmartPLS/ })); await t.seg(2.5); await t.limpa(); await t.p.keyboard.press('Escape')
  },
  async (t) => {
    await t.cartao(lista('Para guardar', ['<strong>Elipse</strong> é um constructo: uma ideia', '<strong>Retângulo</strong> é um indicador: uma pergunta', '<strong>Seta</strong> é uma hipótese', '<strong>R²</strong> diz quanto o modelo explica', 'Dados, Modelo, Calcular, Interpretar']))
    for (const [i, s] of ['elipse é', 'retângulo é', 'seta é', 'o R²', 'Dados, modelo'].entries()) { await t.ate(s); await t.revela(i + 1) }
  },
] }
