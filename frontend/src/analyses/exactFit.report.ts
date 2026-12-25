import type { T } from '../i18n.ts'
import { screenCite } from '../report/references.ts'
import type { Cell, Section, Table } from '../report/types.ts'
import type { ExactFit } from './exactFit.ts'

export function exactFitSection(r: ExactFit, t: T): Section {
  const names = { srmr: 'SRMR', dUls: 'd_ULS', dG: 'd_G' } as const
  const keys = ['srmr', 'dUls', 'dG'] as const
  const reading = (v: number | null, hi95: number, hi99: number): Cell =>
    v === null ? { v: null }
      : v <= hi95 ? { v: t('compatível com o acaso', 'compatible with chance'), status: 'ok', tag: ' ' }
      : v <= hi99 ? { v: t('desajuste a 5%, mas não a 1%', 'misfit at 5%, but not at 1%'), status: 'warn', tag: ' ' }
      : { v: t('desajuste maior que o do acaso', 'misfit larger than chance'), status: 'warn', tag: ' ' }
  const table = (k: 'saturated' | 'estimated', title: string, note: string): Table => ({
    title, corner: t('Medida', 'Measure'), columns: [t('Seu modelo', 'Your model'), t('Limite 95%', '95% bound'), t('Limite 99%', '99% bound'), t('Leitura', 'Reading')],
    rows: keys.map((m) => ({ head: names[m], cells: [{ v: r[k][m].value }, { v: r[k][m].hi95 }, { v: r[k][m].hi99 }, reading(r[k][m].value, r[k][m].hi95, r[k][m].hi99)] })),
    note,
  })
  const bad = (k: 'saturated' | 'estimated') => keys.some((m) => (r[k][m].value ?? 0) > r[k][m].hi95)
  return {
    id: 'exact-fit', group: 'quality', title: t('Teste de ajuste exato', 'Exact fit test'),
    lead: t('Compara o desajuste do seu modelo com o que apareceria por acaso se o modelo estivesse certo.', 'Compares the misfit of your model with what chance alone would produce if the model were right.'),
    criteria: [
      { text: t('O modelo passa no teste quando a medida fica abaixo do limite de 95%.', 'The model passes the test when the measure stays below the 95% bound.'), source: screenCite('dijkstra2015'), ref: 'dijkstra2015' },
      { text: t('No modelo saturado, este é o teste da análise confirmatória de compósitos (CCA): diz se a mensuração, sozinha, combina com os dados.', 'In the saturated model, this is the test of confirmatory composite analysis (CCA): it tells whether the measurement alone matches the data.'), source: screenCite('schuberth2018'), ref: 'schuberth2018' },
      { text: t('Com amostras grandes, até desajustes pequenos são detectados. Leia junto com o valor do SRMR.', 'With large samples, even small misfits are detected. Read it together with the SRMR value.'), source: t('Observação', 'Remark') },
    ],
    tables: [
      table('saturated', t('Mensuração (modelo saturado)', 'Measurement (saturated model)'), t('Aqui só os indicadores e seus constructos estão em teste.', 'Only the indicators and their constructs are tested here.')),
      table('estimated', t('Modelo completo (estimado)', 'Full model (estimated)'), t(`Aqui os caminhos que você desenhou também estão em teste. Limites obtidos com ${r.samples} subamostras e semente ${r.seed}.`, `The paths you drew are also tested here. Bounds obtained with ${r.samples} subsamples and seed ${r.seed}.`)),
    ],
    advice: [
      ...(r.failed ? [t(`${r.failed} subamostras não tiveram solução e ficaram de fora.`, `${r.failed} subsamples had no solution and were left out.`)] : []),
      ...(bad('saturated') && (r.saturated.srmr.value ?? 1) <= 0.08
        ? [t('Este teste é exigente, e o SRMR está dentro do limite de 0,08. Não é motivo para descartar o modelo: relate os dois resultados e reveja cargas baixas e cargas cruzadas.', 'This test is strict, and the SRMR is within the 0.08 cutoff. It is no reason to discard the model: report both results and review low loadings and cross-loadings.')]
        : bad('saturated')
        ? [t('A mensuração não passou. Reveja cargas baixas e cargas cruzadas antes de olhar os caminhos.', 'The measurement did not pass. Review low loadings and cross-loadings before looking at the paths.')]
        : bad('estimated') ? [t('A mensuração passou, mas o modelo completo não. Pode faltar um caminho entre constructos; acrescente só o que a teoria apoiar.', 'The measurement passed, but the full model did not. Some path between constructs may be missing; add only what theory supports.')] : []),
    ],
  }
}
