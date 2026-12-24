import { desenho as d, lista, tabela } from '../cartoes.mjs'
const ap = async (t, l, c, tab) => t.aponta(await t.cel(l, c, tab))
export default {
  prepara: async (t) => { await t.exemplo('modelo simples'); await t.calcular() },
  cenas: [
    async (t) => { await t.aponta(t.p.locator('nav.sections')); await t.ate('A régua é'); const g = (n) => t.p.locator('nav.sections > div').filter({ has: t.p.locator('h2', { hasText: n }) }); await t.aponta(g('Critérios de qualidade')); await t.ate('Só depois'); await t.aponta(g('Resultados finais')); await t.ate('Os livros'); await t.limpa() },
    async (t) => { await t.aponta(t.tabela('Verificação').locator('table')); await t.ate('São três sinais', 1, 1.6); await t.clica(t.secao('Confiabilidade')); await t.seg(0.3); await t.aponta(t.linha('COMP')); await t.ate('Embaixo de cada'); await t.aponta(t.p.locator('section.criteria').first()); await t.ate('Quando outros'); await t.aponta(t.p.locator('section.criteria.is-other')) },
    async (t) => { await t.clica(t.secao('Cargas externas')); await t.ate('Se cada pergunta'); await t.aponta(t.linha('like_1')); await t.ate('O limite é'); await t.aponta(t.p.locator('section.criteria').first()); await t.ate('A menor é'); await ap(t, 'comp_2', 'Carga'); await t.ate('Entre 0,40'); await t.aponta(t.p.locator('section.criteria').first()) },
    async (t) => {
      const b = (n, v, c) => `<div class="v-caixa" data-p="${n}" style="text-align:center"><h2>${n === 1 ? 'Confiável' : 'Não confiável'}</h2><p style="font:700 54px 'IBM Plex Mono'" class="${c}">${v}</p></div>`
      await t.cartao(`<h1>A mesma pessoa, três pesagens</h1><div class="v-duas">${b(1, '70 · 70 · 71', 'bom')}${b(2, '70 · 55 · 92', 'ruim')}</div>`); await t.ate('Se ela marca'); await t.revela(1); await t.ate('Se marca 70, 55'); await t.revela(2)
      await t.ate('Há três medidas', 1, 1.4); await t.fecha(); await t.clica(t.secao('Confiabilidade')); await t.ate('O alfa'); await t.aponta(t.col('Alfa')); await t.ate('A confiabilidade composta'); await t.aponta(t.col('ρC')); await t.ate('O rô A'); await t.aponta(t.col('ρA')); await t.ate('Para COMP'); await t.aponta(await t.cel('COMP', 'Alfa'), await t.cel('COMP', 'ρA'), await t.cel('COMP', 'ρC')); await t.ate('Por que existe'); await t.aponta(t.p.locator('section.criteria').first())
    },
    async (t) => { await t.aponta(t.col('AVE')); await t.ate('Para COMP'); await ap(t, 'COMP', 'AVE'); await t.ate('E por que CUSA'); await t.aponta(t.linha('CUSA')) },
    async (t) => { await t.clica(t.secao('Validade discriminante')); await t.ate('O HTMT compara'); await t.aponta(t.tabela('HTMT').locator('table')); await t.ate('O limite é'); await t.aponta(t.p.locator('section.criteria').first()); await t.ate('Aqui o maior'); await ap(t, 'LIKE', 'COMP', 'HTMT'); await t.ate('A tela traz'); await t.aponta(t.tabela('Fornell').locator('h3')); await t.ate('O recomendado'); await t.aponta(t.tabela('HTMT').locator('h3')) },
    async (t) => { await t.ate('Mas a sua'); await t.outroExemplo('ECSI'); await t.calcular(); await t.ate('e vários sinais'); await t.aponta(t.tabela('Verificação').locator('table')); await t.ate('Comece pelas'); await t.clica(t.secao('Cargas externas')); await t.ate('CUSL2, uma'); await ap(t, 'CUSL2', 'Carga'); await t.ate('As outras duas'); await t.aponta(t.linha('CUSL1'), t.linha('CUSL3')); await t.ate('Já CUSL2'); await t.aponta(t.linha('CUSL2')) },
    async (t) => {
      await t.clica(t.aba('Modelo')); await t.clica(t.elipse('Loyalty')); await t.ate('e retiro', 1, 0.6); await t.clica(t.botao('Retirar CUSL2')); await t.ate('Calculo de novo', 1, 0.2); await t.calcular(); await t.clica(t.secao('Confiabilidade')); await t.ate('O alfa da'); await ap(t, 'Loyalty', 'Alfa'); await t.ate('A AVE foi'); await ap(t, 'Loyalty', 'AVE')
      await t.ate('E o R² quase'); await t.cartao(tabela('Loyalty, antes e depois', ['', 'Com CUSL2', 'Sem CUSL2'], [['Alfa', '<span class="ruim">0,472</span>', '<span class="bom">0,703</span>'], ['ρC', '0,722', '0,867'], ['AVE', '0,517', '0,766'], ['HTMT com Satisfaction', '<span class="ruim">0,957</span>', '<span class="lar">0,855</span>'], ['R²', '0,457', '0,454']])); await t.revela(5)
    },
    async (t) => {
      await t.fecha(); await t.ate('A AVE de Image'); await ap(t, 'Image', 'AVE'); await t.ate('Mas o HTMT entre imagem'); await t.clica(t.secao('Validade discriminante')); await ap(t, 'Quality', 'Image', 'HTMT'); await t.ate('Expectation é pior'); await t.clica(t.secao('Confiabilidade')); await t.aponta(t.linha('Expectation'))
      await t.ate('E qualidade e satisfação', 1, 1); await t.clica(t.secao('Validade discriminante')); await ap(t, 'Satisfaction', 'Quality', 'HTMT'); await t.ate('Retire uma'); await t.limpa()
    },
    async (t) => {
      await t.outroExemplo('modelo estendido'); await t.aponta(t.elipse('QUAL')); await t.ate('Nos formativos'); await t.aponta(...['QUAL', 'PERF', 'CSOR', 'ATTR'].map(t.elipse)); await t.ate('Aqui são três', 1, 0.8)
      await t.cartao(lista('Três testes para formativos', ['A soma dos ingredientes representa o conceito inteiro?', 'Há ingrediente repetido?', 'Cada ingrediente contribui?'])); for (const [i, s] of ['Primeiro:', 'Segundo:', 'Terceiro:'].entries()) { await t.ate(s); await t.revela(i + 1) }
    },
    async (t) => {
      await t.fecha(); await t.clica(t.botao('Novo modelo')); await t.digita(t.p.getByPlaceholder('Buscar indicador'), 'qual'); await t.aponta(t.p.locator('[data-item="qual_global"]')); await t.ate('Crio um modelo'); const i = (n) => t.p.locator(`[data-item="qual_${n}"]`)
      await t.clica(i(1)); await t.clica(i(8), { shift: true }); let c = await t.centro(i(1)); await t.arrasta(c.slice(0, 2), [520, 400], 14); await t.dialogo().waitFor(); await t.clica(t.dialogo().getByLabel('Formativo')); await t.clica(t.botao('Criar', { exact: true }))
      await t.corta(async () => { c = await t.centro(i('global')); await t.arrasta(c.slice(0, 2), [860, 300], 14); await t.dialogo().waitFor(); await t.dialogo().getByLabel('Nome').fill('GLOBAL'); await t.clica(t.botao('Criar', { exact: true })); await t.clica(t.botao('Organizar', { exact: true })); await t.seg(0.6) })
      await t.p.keyboard.press('c'); const a = await t.centro(t.elipse('QUAL')), b = await t.centro(t.elipse('GLOBAL')); await t.arrasta(a.slice(0, 2), b.slice(0, 2), 14); await t.p.keyboard.press('v'); await t.num('0,805').waitFor(); await t.ate('O caminho deu'); await t.aponta(t.num('0,805')); await t.ate('Pense nisso'); await t.limpa()
    },
    async (t) => {
      await t.clica(t.p.locator('.tree-item', { hasText: 'Estendido' })); await t.seg(0.3); await t.calcular(); await t.clica(t.secao('Colinearidade')); await t.ate('Abaixo de 3'); await t.aponta(t.p.locator('section.criteria').first()); await t.ate('Nos ingredientes'); await ap(t, 'qual_3', 'VIF', 'Indicadores'); await t.ate('A tabela do modelo'); await ap(t, 'QUAL → COMP', 'VIF', 'Modelo interno')
      await t.ate('O terceiro teste', 1, 0.8); await t.clica(t.secao('Pesos externos')); await t.ate('O de qual_6'); await ap(t, 'qual_6', 'Peso'); await t.ate('O de qual_4'); await ap(t, 'qual_4', 'Peso'); await t.ate('Para saber se'); await t.limpa()
    },
    async (t) => {
      await t.clica(t.aba('Modelo')); await t.clica(t.p.locator('.tree-item', { hasText: 'Simples' })); await t.seg(0.3); await t.calcular(); await t.clica(t.secao('Coeficientes')); await t.ate('a linha é'); await t.aponta(t.tabela().locator('table')); await t.ate('A satisfação é quem'); await ap(t, 'CUSA', 'CUSL')
      await t.ate('No R², o livro', 1, 0.8); await t.clica(t.secao(/^R²$/)); await t.aponta(t.p.locator('section.criteria').first()); await t.ate('A lealdade, com'); await t.aponta(t.linha('CUSL')); await t.ate('A satisfação, com'); await t.aponta(t.linha('CUSA')); await t.ate('Compare com'); await t.limpa(); await t.ate('E prefira'); await t.aponta(t.col('ajustado'))
    },
    async (t) => {
      await t.clica(t.secao(/^f²$/)); await t.aponta(t.linha('CUSA → CUSL')); await t.ate('Com a satisfação'); await t.cartao(`<h1>Que falta a satisfação faria?</h1><p data-p="1" style="font-size:40px">Com CUSA: R² = <strong>0,562</strong></p><p data-p="2" style="font-size:40px">Sem CUSA: R² = <strong>0,386</strong></p><p data-p="3" style="font-size:44px"><code>(0,562 − 0,386) ÷ (1 − 0,562) ≈ 0,40</code></p>`); await t.revela(1); await t.ate('Sem ela'); await t.revela(2); await t.ate('A diferença'); await t.revela(3)
      await t.ate('Os cortes são'); await t.fecha(); await t.aponta(t.p.locator('section.criteria').first()); await t.ate('Já o de'); await t.aponta(t.linha('COMP → CUSL'))
    },
    async (t) => { await t.clica(t.secao('Coeficientes')); await t.ate('Competência quase'); await ap(t, 'COMP', 'CUSL'); await t.ate('Mas ela aumenta'); await t.clica(t.secao('Efeitos indiretos')); await t.aponta(t.p.locator('.report-table tbody tr').filter({ hasText: 'COMP → CUSA → CUSL' })); await t.ate('Direto mais'); await t.clica(t.secao('Efeitos totais')); await ap(t, 'COMP', 'CUSL'); await t.ate('Se isso é'); await t.limpa() },
    async (t) => { await t.clica(t.botao('Copiar tabela').first()); await t.ate('No fim da lista'); await t.aponta(t.p.locator('nav.sections .export')) },
    async (t) => { await t.cartao(lista('A ordem de leitura', ['<strong>Reflexivo:</strong> cargas, confiabilidade, AVE e HTMT', '<strong>Formativo:</strong> redundância, VIF e pesos', '<strong>Estrutural:</strong> VIF interno, caminhos, R² e f²', 'A seguir: o resultado é firme ou foi sorte?'])); for (const [i, s] of ['Reflexivo:', 'Formativo:', 'Estrutural:', 'Falta saber'].entries()) { await t.ate(s); await t.revela(i + 1) } },
  ],
}
void d
