import { desenho as d, lista } from '../cartoes.mjs'
const marca = async (t, quais) => { const l = t.dialogo().locator('tbody tr'); for (let i = 0, n = await l.count(); i < n; i++) { const nome = await l.nth(i).locator('input').nth(1).inputValue(), c = l.nth(i).locator('[type=checkbox]'), quer = quais.includes(nome); if ((await c.isChecked()) !== quer) await t.clica(c) } }
export default {
  prepara: async (t) => { await t.exemplo('modelo simples'); await t.clica(t.botao('Novo modelo')) },
  cenas: [
    async (t) => {
      await t.cartao(lista('Primeiro a frase, depois a seta', ['Competência aumenta satisfação', 'Simpatia aumenta satisfação', 'Competência e simpatia aumentam lealdade', 'Satisfação aumenta lealdade']))
      await t.ate('Competência e simpatia'); await t.revela(1); await t.seg(0.7); await t.revela(2); await t.ate('As duas também'); await t.revela(3); await t.ate('E a satisfação'); await t.revela(4)
    },
    async (t) => {
      await t.fecha(); await t.ate('Procuro'); await t.digita(t.p.getByPlaceholder('Buscar indicador'), 'comp'); const i = (n) => t.p.locator(`[data-item="comp_${n}"]`); await t.ate('clico na primeira'); await t.clica(i(1)); await t.ate('seguro Shift'); await t.clica(i(3), { shift: true })
      await t.ate('Arrasto as três'); const [x, y] = await t.centro(i(1)); await t.arrasta([x, y], [600, 330]); await t.dialogo().waitFor(); await t.ate('A ferramenta sugere'); await t.aponta(t.dialogo().getByLabel('Nome')); await t.ate('e pergunta se'); await t.aponta(t.dialogo().locator('fieldset')); await t.ate('Criar'); await t.clica(t.botao('Criar', { exact: true }))
    },
    async (t) => {
      await t.digita(t.p.getByPlaceholder('Buscar indicador'), ''); await t.ate('ou pedir para', 1, 1); await t.move(800, 600); await t.p.mouse.click(800, 600, { button: 'right' }); await t.seg(0.4); await t.clica(t.p.getByRole('menuitem', { name: /Montar a partir/ })); await t.ate('Eu marco'); await marca(t, ['LIKE', 'CUSA', 'CUSL'])
      await t.ate('CUSA vem'); await t.dialogo().locator('tbody').first().evaluate((e) => e.querySelectorAll('tr')[2].scrollIntoView({ block: 'center', behavior: 'smooth' })); await t.seg(0.6); await t.aponta(t.dialogo().locator('tbody tr').nth(2))
      await t.ate('Use quando houver', 1, 3); await t.clica(t.botao('Criar 3 constructos')); await t.ate('Clico em Organizar', 1, 1); await t.clica(t.botao('Organizar', { exact: true })); await t.seg(0.8); await t.clica(t.botao('Ajustar à tela'))
    },
    async (t) => { await t.aponta(...['COMP', 'LIKE', 'CUSA', 'CUSL'].map(t.elipse)); await t.ate('No painel'); const a = t.p.locator('.panel.right').getByText(/está solto/).first(); await t.aponta(a); await t.ate('Clicando no aviso'); await t.clica(a) },
    async (t) => {
      await t.ate('aperto a tecla'); await t.p.keyboard.press('c'); await t.aponta(t.botao('Conectar', { exact: true })); await t.ate('arrasto de COMP'); await t.limpa(); const a = await t.centro(t.elipse('COMP')), b = await t.centro(t.elipse('CUSA')); await t.arrasta(a.slice(0, 2), b.slice(0, 2)); await t.p.keyboard.press('v')
      await t.ate('Também posso'); await t.clica(t.p.getByRole('tab', { name: /Hipóteses/ })); const h = t.p.getByLabel('Escreva uma hipótese'); await t.ate('digito LIKE'); await t.digita(h, 'LIKE -> CUSA', { enter: true }); await t.ate('Faço o mesmo')
      for (const s of ['COMP -> CUSL', 'LIKE -> CUSL', 'CUSA -> CUSL']) await t.digita(h, s, { enter: true })
      await t.num('R² 0,562').waitFor(); await t.clica(t.botao('Organizar', { exact: true })); await t.seg(0.7); await t.clica(t.botao('Ajustar à tela')); await t.ate('O R² da satisfação'); await t.aponta(t.num('R² 0,295')); await t.ate('0,562'); await t.aponta(t.num('R² 0,562')); await t.ate('Você acabou'); await t.limpa()
    },
    async (t) => { await t.ate('Vou tentar'); await t.digita(t.p.getByLabel('Escreva uma hipótese'), 'CUSL -> COMP', { enter: true }); await t.ate('Não deixa', 1, 0.1); await t.aponta(t.p.locator('.toast.error')); await t.ate('competência leva'); await t.aponta(...['COMP', 'CUSA', 'CUSL'].map(t.elipse)); await t.ate('Se a sua teoria'); await t.limpa(); await t.digita(t.p.getByLabel('Escreva uma hipótese'), '') },
    async (t) => {
      const lado = (n, itens, saem) => d.svg(560, 330, d.el(400, 165, 118, n) + itens.map((s, i) => d.caixa(10, 32 + i * 110, 205, s) + (saem ? d.seta(292, 140 + i * 25, 222, 55 + i * 110) : d.seta(218, 55 + i * 110, 288, 142 + i * 23))).join(''))
      await t.cartao(`<h1>Sintomas ou ingredientes?</h1><div class="v-duas"><div class="v-caixa" data-p="1"><h2>Reflexivo: sintomas</h2>${lado('Infecção', ['Febre', 'Dor', 'Cansaço'], true)}<p>A ideia causa as respostas.</p></div><div class="v-caixa" data-p="2"><h2>Formativo: ingredientes</h2>${lado('Estresse', ['Demissão', 'Mudança', 'Filho'], false)}<p>As respostas formam a ideia.</p></div></div>`)
      await t.ate('No constructo reflexivo'); await t.revela(1); await t.ate('No constructo formativo'); await t.revela(2)
    },
    async (t) => {
      await t.cartao(lista('Três perguntas para decidir', ['A ideia causa as respostas ou as respostas constroem a ideia?', 'As perguntas são trocáveis entre si?', 'Se uma sobe, as outras deveriam subir junto?', 'Quem decide é a <strong>teoria</strong>, nunca o resultado']))
      for (const [i, s] of ['Primeira:', 'Segunda:', 'Terceira:', 'Quem decide'].entries()) { await t.ate(s); await t.revela(i + 1) }
    },
    async (t) => {
      await t.fecha(); await t.clica(t.elipse('COMP'), { botao: 'right' }); await t.ate('Tornar formativo', 1, 0.6); await t.clica(t.p.getByRole('menuitem', { name: /Tornar formativo/ })); await t.num('R² 0,310').waitFor(); await t.ate('As setas dos'); const c = [1, 2, 3].map((i) => t.num(`comp_${i}`)); await t.aponta(...c)
      await t.ate('Agora vemos pesos'); await t.aponta(...['0,873', '0,202', '0,031'].map((x) => t.num(x))); await t.ate('O R² da satisfação'); await t.aponta(t.num('R² 0,310')); await t.ate('e o caminho foi'); await t.aponta(t.num('0,226')); await t.ate('É tentador'); await t.limpa(); await t.ate('Desfaço'); await t.p.keyboard.press('Control+z'); await t.num('R² 0,295').waitFor()
    },
    async (t) => { await t.clica(t.p.locator('.tree-item', { hasText: 'Estendido' })); await t.pronto(); await t.seg(0.4); await t.clica(t.botao('Ajustar à tela')); await t.ate('QUAL é'); await t.aponta(t.elipse('QUAL')); await t.ate('formada por oito'); await t.aponta(...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => t.num(`qual_${i}`))) },
    async (t) => {
      await t.clica(t.p.locator('.tree-item').filter({ hasText: /^Modelo$/ })); await t.seg(0.5); await t.clica(t.botao('Ajustar à tela')); const s = (n) => t.p.locator('.label-options label').filter({ hasText: n }).locator('select')
      await t.ate('nas setas'); await t.escolhe(s('Setas'), 'f2'); await t.ate('nas elipses'); await t.escolhe(s('Constructos'), 'ave'); await t.ate('nos retângulos'); await t.aponta(s('Indicadores')); await t.ate('Se o modelo ficou'); await t.clica(t.elipse('COMP'), { botao: 'right' }); await t.seg(0.3); await t.clica(t.p.getByRole('menuitem', { name: 'Ocultar indicadores' }))
      await t.ate('Isso muda só'); await s('Setas').selectOption('coef'); await s('Constructos').selectOption('r2'); await t.clica(t.elipse('COMP'), { botao: 'right' }); await t.seg(0.3); await t.clica(t.p.getByRole('menuitem', { name: 'Mostrar indicadores' }))
    },
    async (t) => { const b = t.botao('Duplicar modelo'); await t.aponta(t.p.locator('.row-actions').first()); await t.ate('duplique'); await t.clica(b.first()); await t.seg(0.3); await t.ate('E Control Z'); await t.aponta(t.botao('Desfazer')) },
    async (t) => { await t.ate('Primeiro a frase'); await t.limpa(); await t.ate('clico em Calcular'); await t.calcular() },
  ],
}
