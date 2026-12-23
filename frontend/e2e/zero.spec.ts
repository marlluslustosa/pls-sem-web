import { readFile } from 'node:fs/promises'
import { strFromU8, unzipSync } from 'fflate'
import { center as centerOf, drag as dragOn, dragItems, expect, test } from './helpers.ts'

type Match = Record<string, unknown>

/** Pesquisa inventada, no formato do Excel brasileiro, com um erro de digitação no caso 5. */
function survey(name: string, rows: number) {
  let seed = 7
  const random = () => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff
  const normal = () => Math.sqrt(-2 * Math.log(random() + 1e-9)) * Math.cos(2 * Math.PI * random())
  const items = (n: number, z: number, l = 0.85) => Array.from({ length: n }, () => Math.min(7, Math.max(1, Math.round(4 + 1.25 * (l * z + Math.sqrt(1 - l * l) * normal())))))
  const lines = Array.from({ length: rows }, () => {
    const [aut, sup, car] = [normal(), normal(), normal()]
    const eng = 0.45 * aut + 0.35 * sup + 0.75 * normal()
    const sat = 0.5 * eng + 0.3 * sup - 0.25 * car + 0.7 * normal()
    const fic = 0.6 * sat + 0.1 * aut + 0.7 * normal()
    return [...items(3, aut), ...items(3, sup), ...items(3, car, 0.6), ...items(3, eng), ...items(4, sat), ...items(2, fic), 20 + Math.floor(random() * 40), 'Ceará']
  })
  if (rows === 260) lines[4][0] = 77
  lines[9][5] = -99
  const head = [...[['aut', 3], ['sup', 3], ['car', 3], ['eng', 3], ['sat', 4], ['fic', 2]].flatMap(([p, n]) => Array.from({ length: Number(n) }, (_, i) => `${p}_${i + 1}`)), 'idade', 'região']
  return { name: `${name}.csv`, mimeType: 'text/csv', buffer: Buffer.from([head, ...lines].map((l) => l.join(';')).join('\r\n'), 'latin1') }
}

/**
 * Um projeto do zero, por todos os caminhos da tela. Cada gesto anota à parte o
 * que o registro deveria trazer; no fim, os dois são confrontados.
 */
test('modelo feito do zero: o registro guarda cada ação, na ordem', async ({ app: p }) => {
  test.setTimeout(240_000)
  const book: { what: string; expect: Match[] }[] = []
  const seen: string[] = []
  const S = async (what: string, act: () => Promise<unknown>, ...expected: Match[]) => {
    await test.step(what, act)
    await p.waitForTimeout(130)
    book.push({ what, expect: expected })
  }
  const btn = (name: string) => p.getByRole('button', { name, exact: true })
  const dlg = () => p.getByRole('dialog')
  const menu = async (top: string, item: string) => {
    await p.getByRole('menubar').getByRole('menuitem', { name: top, exact: true }).click()
    await p.getByRole('menuitem', { name: item }).click()
  }
  const step = (name: string) => p.getByRole('list', { name: 'Passos' }).getByRole('button', { name }).click()
  const node = (name: string) => p.locator('.react-flow__node').filter({ has: p.locator('ellipse') }).filter({ hasText: name }).first()
  const center = (name: string) => centerOf(p, name)
  const drag = (a: { x: number; y: number }, b: { x: number; y: number }) => dragOn(p, a, b)
  const pick = async (items: string[]) => {
    await p.locator(`[data-item="${items[0]}"]`).click()
    await p.locator(`[data-item="${items.at(-1)}"]`).click({ modifiers: ['Shift'] })
  }
  const drop = (items: string[], x: number, y: number) => dragItems(p, items, x, y)
  const hyp = async (text: string) => {
    await p.getByLabel('Escreva uma hipótese').fill(text)
    await p.keyboard.press('Enter')
  }
  const cell = async (c: string, r: number, v: string) => {
    await p.getByRole('button', { name: new RegExp(`^${c}, caso ${r}:`) }).click()
    const input = p.locator('td.cell input')
    await input.fill(v)
    await input.press('Enter')
    await input.press('Escape')
  }
  const section = async (name: string | RegExp) => {
    await p.locator('nav.sections').getByRole('button', { name }).first().click()
    await p.waitForTimeout(150)
    seen.push(...(await p.locator('.report-table').allInnerTexts()))
  }
  const down = async (act: () => Promise<unknown>) => {
    const [d] = await Promise.all([p.waitForEvent('download'), act()])
    return readFile(await d.path())
  }
  const ctx = async (name: string, item: RegExp) => {
    const c = await center(name)
    await p.mouse.click(c.x, c.y, { button: 'right' })
    await p.getByRole('menuitem', { name: item }).click()
  }
  const C = (what: string, name: string, x: Match = {}): Match => ({ kind: 'construct', what, name, ...x })
  const P = (what: string, from: string, to: string, x: Match = {}): Match => ({ kind: 'path', what, from, to, ...x })
  const click = (label: string, x: Match = {}): Match => ({ kind: 'click', label, ...x })

  // ------------------------------------------------------------ dados
  await S('Tela inicial: Importar meus dados', () => p.getByRole('button', { name: /Importar meus dados/ }).click(), click('Importar meus dados'))
  await S('Escolhe teletrabalho.csv', () => p.getByTestId('data-file').setInputFiles(survey('teletrabalho', 260)), { kind: 'field', value: 'teletrabalho.csv' })
  await S('Importa', async () => { await dlg().getByRole('button', { name: 'Importar', exact: true }).click(); await p.getByRole('heading', { name: 'teletrabalho' }).waitFor() }, { kind: 'open', how: 'new' }, { kind: 'data', name: 'teletrabalho', rows: 260 }, { kind: 'explore' })
  await S('Acrescenta código de ausente 99', async () => { await p.getByLabel('Códigos de ausente').fill('-99 99'); await p.keyboard.press('Enter') }, { kind: 'codes', after: [-99, 99] })
  await S('Abre a aba Casos', () => p.getByRole('tab', { name: 'Casos' }).click(), click('Casos'))
  await S('Corrige aut_1 caso 5: 77 para 7', () => cell('aut_1', 5, '7'), { kind: 'cell', column: 'aut_1', row: 5, before: 77, after: 7 })
  await S('Digita texto inválido em aut_2 caso 1', async () => { await p.getByRole('button', { name: /^aut_2, caso 1:/ }).click(); await p.locator('td.cell input').fill('abc'); await p.locator('td.cell input').press('Enter'); await p.locator('td.cell input').press('Escape') }, { kind: 'rejected', value: 'abc', reason: 'number' })
  await S('Esvazia sup_1 caso 2 e desfaz', async () => { await cell('sup_1', 2, ''); await p.keyboard.press('Control+z') }, { kind: 'cell', column: 'sup_1', row: 2, after: null }, { kind: 'cell', column: 'sup_1', row: 2, via: 'undo' })
  await S('Refaz', () => p.keyboard.press('Control+y'), { kind: 'cell', column: 'sup_1', via: 'redo' })
  await S('Vai para o modelo', () => btn('Ir para o modelo').click(), click('Ir para o modelo'))
  // ------------------------------------------------------------ desenho
  await S('Renomeia o projeto (duplo clique)', async () => { await p.locator('.tree h2').dblclick(); await p.locator('.tree input').fill('Permanência no teletrabalho'); await p.keyboard.press('Enter') }, { kind: 'project-name', after: 'Permanência no teletrabalho' })
  await S('Renomeia o modelo', async () => { await btn('Renomear modelo').click(); await p.locator('.tree input').fill('Modelo teórico'); await p.keyboard.press('Enter') }, { kind: 'model-name', after: 'Modelo teórico' })
  await S('Arrasta aut_1 a aut_3 e cria AUTONOMIA', async () => { await drop(['aut_1', 'aut_2', 'aut_3'], 160, 160); await dlg().getByLabel('Nome').fill('AUTONOMIA'); await btn('Criar').click() }, C('add', 'AUTONOMIA', { mode: 'A', items: ['aut_1', 'aut_2', 'aut_3'] }))
  await S('Ferramenta Constructo: cria SUPORTE vazio', async () => { await btn('Constructo').click(); await p.locator('.canvas').click({ position: { x: 160, y: 480 } }); await dlg().getByLabel('Nome').fill('SUPORTE'); await btn('Criar').click() }, click('Constructo'), C('add', 'SUPORTE', { items: [] }))
  await S('Arrasta sup_1 a sup_3 para SUPORTE', async () => { const c = await center('SUPORTE'); const k = (await p.locator('.canvas').boundingBox())!; await drop(['sup_1', 'sup_2', 'sup_3'], c.x - k.x, c.y - k.y) }, { kind: 'items', name: 'SUPORTE', added: ['sup_1', 'sup_2', 'sup_3'] })
  await S('Botão "Criar constructo com 4": SAT', async () => { await pick(['sat_1', 'sat_4']); await btn('Criar constructo com 4').click(); await btn('Criar').click() }, C('add', 'SAT', { items: ['sat_1', 'sat_2', 'sat_3', 'sat_4'] }))
  await S('Montar a partir dos dados: CAR formativo, ENG e FIC', async () => {
    await menu('Editar', 'Montar a partir dos dados…'); await dlg().locator('tbody tr').first().waitFor()
    for (const r of await dlg().locator('tbody tr').all()) { const name = await r.getByRole('textbox').inputValue(); await r.getByRole('checkbox').setChecked(['CAR', 'ENG', 'FIC'].includes(name)); if (name === 'CAR') await r.getByRole('combobox').selectOption('B') }
    await btn('Criar 3 constructos').click()
  }, C('add', 'CAR', { mode: 'B' }), C('add', 'ENG'), C('add', 'FIC'))
  await S('Organiza', async () => { await btn('Organizar').click(); await p.waitForTimeout(900) }, click('Organizar'), { kind: 'layout' })
  await S('Ajusta à tela', async () => { await btn('Ajustar à tela').click(); await p.waitForTimeout(400) }, click('Ajustar à tela'))
  await S('Tecla C e arrasta AUTONOMIA → ENG', async () => { await p.keyboard.press('Escape'); await p.keyboard.press('c'); await drag(await center('AUTONOMIA'), await center('ENG')) }, P('add', 'AUTONOMIA', 'ENG'))
  await S('Clique-clique SUPORTE → ENG', async () => { await node('SUPORTE').locator('ellipse').last().click({ force: true }); await node('ENG').locator('ellipse').last().click({ force: true }) }, P('add', 'SUPORTE', 'ENG'))
  await S('Volta a Selecionar (V)', () => p.keyboard.press('v'), { kind: 'key', label: 'V' })
  await S('Aba Hipóteses', () => p.getByRole('tab', { name: /Hipóteses/ }).click(), click('Hipóteses'))
  for (const [a, c] of [['ENG', 'SAT'], ['SUPORTE', 'SAT'], ['CAR', 'SAT'], ['SAT', 'FIC'], ['AUTONOMIA', 'FIC']]) await S(`Escreve ${a} -> ${c}`, () => hyp(`${a} -> ${c}`), P('add', a, c))
  await S('Tenta ciclo FIC -> AUTONOMIA', () => hyp('FIC -> AUTONOMIA'), { kind: 'refused', reason: 'cycle', from: 'FIC', to: 'AUTONOMIA' })
  await S('Tenta repetir ENG -> SAT', () => hyp('ENG -> SAT'), { kind: 'refused', reason: 'duplicate', from: 'ENG', to: 'SAT' })
  await S('Escreve nome que não existe: XYZ -> SAT', () => hyp('XYZ -> SAT'), { kind: 'rejected', value: 'XYZ -> SAT', reason: 'name' })
  await S('Moderação SUPORTE * AUTONOMIA -> ENG', () => hyp('SUPORTE * AUTONOMIA -> ENG'), { kind: 'moderation', what: 'add', moderator: 'SUPORTE', from: 'AUTONOMIA', to: 'ENG' })
  await S('Repete a mesma moderação', () => hyp('SUPORTE * AUTONOMIA -> ENG'), { kind: 'refused', reason: 'duplicate' })
  await S('F2: renomeia SAT para SATISFAÇÃO', async () => { await node('SAT').locator('ellipse').last().click({ force: true }); await p.keyboard.press('F2'); await p.keyboard.type('SATISFAÇÃO'); await p.keyboard.press('Enter') }, { kind: 'construct-name', before: 'SAT', after: 'SATISFAÇÃO' })
  await S('Retira sat_4', () => btn('Retirar sat_4').click(), { kind: 'items', name: 'SATISFAÇÃO', removed: ['sat_4'] })
  await S('Posição dos indicadores em cima (painel)', () => p.getByLabel('Posição dos indicadores').selectOption('top'), { kind: 'look', what: 'top', name: 'SATISFAÇÃO' })
  await S('Botão direito: ENG formativo', () => ctx('ENG', /Tornar formativo/), { kind: 'mode', name: 'ENG', mode: 'B' })
  await S('Painel: ENG de volta a reflexivo', async () => { await node('ENG').locator('ellipse').last().click({ force: true }); await p.getByLabel('Reflexivo').click() }, { kind: 'mode', name: 'ENG', mode: 'A' })
  await S('Botão direito: ocultar indicadores de FIC', () => ctx('FIC', /Ocultar indicadores/), click('Ocultar indicadores', { place: 'Menu do desenho' }), { kind: 'look', what: 'hide', name: 'FIC' })
  await S('Nota: escreve', async () => { await btn('Nota').click(); await p.locator('.canvas').click({ position: { x: 420, y: 60 } }); await p.locator('textarea.note').click(); await p.locator('textarea.note').fill('Hipóteses do cap. 2'); await p.locator('.canvas').click({ position: { x: 640, y: 30 } }) }, { kind: 'note', what: 'add' }, { kind: 'note', what: 'edit', text: 'Hipóteses do cap. 2' })
  await S('Move AUTONOMIA com o mouse', async () => { const c = await center('AUTONOMIA'); await drag({ x: c.x, y: c.y - 14 }, { x: c.x + 30, y: c.y - 60 }) }, { kind: 'layout' })
  await S('Exclui CAR (Del) e desfaz', async () => { await node('CAR').locator('ellipse').last().click({ force: true }); await p.keyboard.press('Delete'); await p.waitForTimeout(150); await p.keyboard.press('Control+z') }, { kind: 'key', label: 'Delete' }, P('remove', 'CAR', 'SATISFAÇÃO'), C('remove', 'CAR'), { kind: 'key', label: 'Ctrl+Z' }, C('add', 'CAR', { via: 'undo', mode: 'B' }), P('add', 'CAR', 'SATISFAÇÃO', { via: 'undo' }))
  await S('Ctrl+C e Ctrl+V de FIC, e exclui a cópia', async () => { await node('FIC').locator('ellipse').last().click({ force: true }); await p.keyboard.press('Control+c'); await p.waitForTimeout(150); await p.keyboard.press('Control+v'); await p.waitForTimeout(200); await p.keyboard.press('Delete') }, { kind: 'key', label: 'Ctrl+C' }, { kind: 'key', label: 'Ctrl+V' }, { kind: 'construct', what: 'add' }, { kind: 'construct', what: 'remove' })
  // ------------------------------------------------------------ opções e cálculo
  await S('Opções: fatorial, critério 10⁻⁸ e 500 iterações', async () => { await menu('Calcular', 'Opções do algoritmo…'); await dlg().getByLabel('Esquema de ponderação').selectOption('factorial'); await dlg().getByLabel('Critério de parada').selectOption('8'); await dlg().getByLabel('Máximo de iterações').fill('500'); await btn('Concluir').click() }, { kind: 'setting', key: 'scheme', after: 'factorial' }, { kind: 'setting', key: 'stopCriterion', after: 8 }, { kind: 'setting', key: 'maxIterations', after: 500 })
  await S('Volta para caminhos', async () => { await menu('Calcular', 'Opções do algoritmo…'); await dlg().getByLabel('Esquema de ponderação').selectOption('path'); await btn('Concluir').click() }, { kind: 'setting', key: 'scheme', after: 'path' })
  await S('Calcular', async () => { await p.locator('.calculate').getByRole('button', { name: 'Calcular', exact: true }).click(); await p.getByRole('heading', { name: 'Resumo' }).waitFor() }, click('Calcular'), { kind: 'estimate' }, { kind: 'section', id: 'summary' })
  for (const [nm, id] of [['Cargas externas', 'loadings'], [/Confiabilidade/, 'reliability'], [/Validade discriminante/, 'discriminant'], [/Colinearidade/, 'vif'], ['Coeficientes de caminho', 'paths'], [/^R²/, 'r2'], [/^f²/, 'f2'], ['Moderação', 'moderation']] as const) await S(`Consulta ${id}`, () => section(nm), { kind: 'section', id })
  await S('Copia a primeira tabela', () => btn('Copiar tabela').first().click(), { kind: 'copy', what: 'table' })
  await S('Bootstrapping: 400 subamostras, semente 2026', async () => { await menu('Calcular', 'Bootstrapping…'); await dlg().getByLabel(/Subamostras/).fill('400'); await dlg().getByLabel(/Semente/).fill('2026'); await btn('Iniciar').click(); await p.getByRole('heading', { name: 'Significância dos caminhos' }).waitFor({ timeout: 40000 }); await p.waitForTimeout(200); seen.push(...(await p.locator('.report-table').allInnerTexts())) }, { kind: 'bootstrap' }, { kind: 'section', id: 'boot-paths' })
  await S('Consulta mediação', () => section('Mediação'), { kind: 'section', id: 'mediation' })
  await S('PLSpredict: 5 grupos, 2 repetições', async () => { await menu('Calcular', 'PLSpredict…'); await dlg().getByLabel(/Grupos/).fill('5'); await dlg().getByLabel(/Repetições/).fill('2'); await btn('Iniciar').click(); await p.getByRole('heading', { name: 'PLSpredict' }).waitFor({ timeout: 40000 }); await p.waitForTimeout(200); seen.push(...(await p.locator('.report-table').allInnerTexts())) }, { kind: 'predict' }, { kind: 'section', id: 'predict-items' })
  await S('Bootstrapping de 50.000 cancelado', async () => { await menu('Calcular', 'Bootstrapping…'); await dlg().getByLabel(/Subamostras/).fill('50000'); await btn('Iniciar').click(); await p.locator('.job').getByRole('button', { name: 'Cancelar' }).click() }, { kind: 'stopped', reason: 'cancel' })
  await S('Recarrega a página', async () => { await p.reload(); await p.locator('nav.sections').waitFor() }, { kind: 'resume' })
  // ------------------------------------------------------------ vários modelos
  await S('Volta ao Modelo', () => step('Modelo'), click('Modelo'))
  await S('Duplica o modelo', () => btn('Duplicar modelo').click(), { kind: 'model', what: 'copy', from: 'Modelo teórico' })
  await S('Renomeia a cópia para Rival', async () => { await btn('Renomear modelo').click(); await p.locator('.tree input').fill('Rival'); await p.keyboard.press('Enter') }, { kind: 'model-name', after: 'Rival' })
  await S('No Rival, exclui a hipótese AUTONOMIA → FIC', async () => { await p.getByRole('tab', { name: /Hipóteses/ }).click(); await p.locator('.hypotheses li', { hasText: 'AUTONOMIA → FIC' }).getByRole('button', { name: /^Excluir/ }).click() }, P('remove', 'AUTONOMIA', 'FIC', { model: 'Rival' }))
  await S('Calcula o Rival (Ctrl+Enter) e vê os coeficientes', async () => { await p.locator('.canvas').click({ position: { x: 640, y: 20 } }); await p.keyboard.press('Control+Enter'); await p.getByRole('heading', { name: 'Resumo' }).waitFor(); await section('Coeficientes de caminho') }, { kind: 'estimate' }, { kind: 'section', id: 'paths' })
  await S('Cria outro modelo e o exclui', async () => { await step('Modelo'); await btn('Novo modelo').click(); await btn('Excluir modelo').click() }, { kind: 'model', what: 'add' }, { kind: 'model', what: 'remove' })
  await S('Abre o Rival', () => p.locator('.tree-item', { hasText: 'Rival' }).click(), { kind: 'model', what: 'select', name: 'Rival' })
  await S('Volta ao Modelo teórico', async () => { await p.locator('.tree-item', { hasText: 'Modelo teórico' }).click() }, { kind: 'model', what: 'select', name: 'Modelo teórico' })
  await S('Setas passam a mostrar f²', () => p.getByLabel('Setas').selectOption('f2'), { kind: 'field', value: 'f²' })
  // ------------------------------------------------------------ R
  await S('Troca para R no navegador e volta', async () => { await p.getByRole('menuitem', { name: 'R', exact: true }).click(); await p.getByRole('menuitemradio', { name: /R com seminr/ }).click(); await p.locator('.engine').click() }, { kind: 'engine', engine: 'webr' }, { kind: 'engine', engine: 'core' })
  // ------------------------------------------------------------ exportações
  const exp = (item: RegExp) => async () => { await btn('Exportar').click(); await p.getByRole('menuitem', { name: item }).click() }
  for (const [item, what] of [[/Excel/, 'xlsx'], [/HTML/, 'html'], [/SVG/, 'svg'], [/PNG/, 'png'], [/Escores/, 'scores']] as const) await S(`Exporta ${what}`, () => down(exp(item)), { kind: 'file', what })
  await S('Código R: copia, baixa script e dados', async () => { await menu('R', 'Ver código R'); await dlg().getByRole('button', { name: 'Copiar' }).click(); await down(() => btn('modelo.R').click()); await down(() => btn('dados.csv').click()); await p.keyboard.press('Escape') }, { kind: 'copy', what: 'code' }, { kind: 'file', what: 'rscript' }, { kind: 'file', what: 'rdata' })
  // ------------------------------------------------------------ troca da base
  await S('Substitui pela versão 2 dos dados', async () => { await menu('Arquivo', 'Substituir dados…'); await p.getByTestId('data-file').setInputFiles(survey('teletrabalho_v2', 240)); await dlg().getByRole('button', { name: 'Importar', exact: true }).click(); await p.getByRole('heading', { name: 'teletrabalho_v2' }).waitFor() }, { kind: 'data', name: 'teletrabalho_v2', replaced: 'teletrabalho', rows: 240 })
  await S('Recalcula e vê os coeficientes', async () => { await step('Modelo'); await p.locator('.calculate').getByRole('button', { name: 'Calcular', exact: true }).click(); await p.getByRole('heading', { name: 'Resumo' }).waitFor(); await section('Coeficientes de caminho') }, { kind: 'estimate' }, { kind: 'section', id: 'paths' })

  const project = JSON.parse((await down(exp(/Projeto completo/))).toString()) as { audit: { entries: Match[] }; models: { constructs: { name: string; mode: string }[] }[] }
  expect(project.models[0].constructs.find((c) => c.name === 'ENG')?.mode).toBe('A')
  const { entries } = project.audit
  const used = new Set<number>()
  const missing: string[] = []
  let at = 0
  const fits = (e: Match, x: Match) => Object.entries(x).every(([k, v]) => JSON.stringify(e[k]) === JSON.stringify(v))
  for (const { what, expect: list } of book)
    for (const x of list) {
      const i = entries.findIndex((e, k) => k >= at && !used.has(k) && fits(e, x))
      if (i < 0) missing.push(`${what}: ${JSON.stringify(x)}`)
      else {
        used.add(i)
        // O clique e o efeito dele podem trocar de lugar, nada além disso.
        at = Math.max(0, i - 6)
      }
    }
  expect(missing).toEqual([])
  // Nada inventado, fora a exportação que acaba de ser feita: o que sobra é clique, campo, tecla ou parte do relatório reaberta.
  const extra = entries.slice(0, -1).filter((e, i) => !used.has(i) && !['click', 'field', 'key', 'section', 'explore', 'look'].includes(String(e.kind)))
  expect(extra).toEqual([])

  await exp(/Passos da execução/)()
  const text = strFromU8(unzipSync(await down(() => btn('Baixar ODT').click()))['content.xml']).replace(/<[^>]+>/g, ' ')
  const numbers = seen.flatMap((s) => s.match(/−?\d+,\d{2,3}/g) ?? [])
  expect(numbers.length).toBeGreaterThan(300)
  expect(numbers.filter((v) => !text.includes(v))).toEqual([])
})
