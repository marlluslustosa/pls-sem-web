import type { T } from '../i18n.ts'
import { screenCite } from '../report/references.ts'
import type { Section } from '../report/types.ts'
import { INNER, type Simulation } from './simulation.ts'

export function simulationSection(r: Simulation, t: T, L: (id: string) => string): Section {
  const name = (p: { from: string; to: string }) => `${L(p.from)} → ${L(p.to)}`
  const whole = (v: number) => `${Math.round(100 * v)}%`.replace('-', '−')
  const own = Math.max(0, r.sizes.indexOf(r.n))
  /** Primeiro tamanho com poder de 80% dali em diante. */
  const enough = (p: Simulation['paths'][number]) => { const k = p.at.findLastIndex((a) => !(a.power >= 0.8)); return k + 1 < r.sizes.length ? r.sizes[k + 1] : null }
  const tiny = r.paths.filter((p) => Math.abs(p.value) < 0.1)
  const real = r.paths.filter((p) => Math.abs(p.value) >= 0.1)
  const needs = real.map((p) => ({ p, n: enough(p) }))
  const beyond = needs.filter((v) => v.n === null)
  const most = Math.max(...needs.map((v) => v.n ?? 0))
  // Desvio pequeno em caminho pequeno não é problema: a razão só se lê a partir de 0,10.
  const off = real.filter((p) => Math.abs(p.at[own].mean / p.value - 1) > 0.1)
  const poor = r.paths.filter((p) => p.at[own].coverage < 0.91)
  const list = (v: { from: string; to: string }[]) => v.map(name).join('; ')
  const faint = [...real].sort((a, b) => Math.abs(a.value) - Math.abs(b.value)).slice(0, 5)
  return {
    id: 'simulation', group: 'more', title: t('Simulação de poder', 'Power simulation'),
    lead: t(`E se a sua pesquisa fosse repetida muitas vezes? Foram sorteadas ${r.samples} pesquisas em cada tamanho, com pessoas como as suas, e cada uma foi testada com bootstrapping.`, `What if your study were repeated many times? ${r.samples} studies were drawn at each size, with people like yours, and each one was tested with bootstrapping.`),
    criteria: [
      { source: screenCite('muthen2002'), ref: 'muthen2002', text: t('Poder: parte das pesquisas em que o caminho sai significativo. O usual é pedir 80%.', 'Power: share of the studies in which the path comes out significant. 80% is the usual target.') },
      { source: screenCite('muthen2002'), ref: 'muthen2002', text: t('Desvio da média de até 10% e cobertura do intervalo entre 91% e 98%: o método acerta com esse número de pessoas.', 'Deviation of the mean up to 10% and interval coverage between 91% and 98%: the method gets it right with that number of people.') },
      { source: screenCite('hoenig2001'), ref: 'hoenig2001', text: t('Serve para planejar a próxima coleta. O poder calculado com o efeito que se acabou de achar não explica por que um caminho não deu significativo.', 'It serves to plan the next data collection. Power computed from the effect just found does not explain why a path was not significant.') },
    ],
    tables: [
      {
        title: t('Chance de cada caminho sair significativo', 'Chance of each path being significant'), corner: t('Caminho', 'Path'),
        columns: [t('Valor suposto', 'Assumed value'), ...r.sizes.map((n) => (n === r.n ? t(`${n} (seus dados)`, `${n} (your data)`) : t(`${n} pessoas`, `${n} people`)))],
        rows: r.paths.map((p) => ({ head: name(p), cells: [{ v: p.value }, ...p.at.map((a) => (Number.isFinite(a.power) ? { v: whole(a.power), strong: a.power >= 0.8 } : { v: null }))] })),
        note: t(`Em negrito, 80% ou mais. Teste bilateral a 5%, com ${INNER} subamostras em cada pesquisa. Com ${r.samples} pesquisas, cada chance pode variar cerca de ${Math.round(196 * Math.sqrt(0.16 / r.samples))} pontos.${r.strength < 100 ? ` Os caminhos foram supostos com ${r.strength}% do valor encontrado.` : ''} Semente ${r.seed}.`, `In bold, 80% or more. Two-tailed test at 5%, with ${INNER} subsamples in each study. With ${r.samples} studies, each chance may vary by about ${Math.round(196 * Math.sqrt(0.16 / r.samples))} points.${r.strength < 100 ? ` The paths were assumed at ${r.strength}% of the value found.` : ''} Seed ${r.seed}.`),
      },
      {
        title: t(`O PLS-SEM acerta com ${r.sizes[own]} pessoas?`, `Does PLS-SEM get it right with ${r.sizes[own]} people?`), corner: t('Caminho', 'Path'),
        columns: [t('Valor suposto', 'Assumed value'), t('Média das pesquisas', 'Mean of the studies'), t('Desvio', 'Deviation'), t('Cobertura do intervalo de 95%', 'Coverage of the 95% interval')],
        rows: r.paths.map((p) => { const a = p.at[own]; const d = a.mean / p.value - 1; return { head: name(p), cells: [{ v: p.value }, { v: a.mean }, Math.abs(p.value) < 0.1 ? { v: null } : { v: whole(d), status: Math.abs(d) <= 0.1 ? 'ok' as const : 'warn' as const }, { v: whole(a.coverage), status: a.coverage >= 0.91 ? 'ok' as const : 'warn' as const }] } }),
        note: t('O desvio não é mostrado para caminhos menores que 0,10: ali, qualquer diferença mínima vira uma porcentagem enorme.', 'The deviation is not shown for paths below 0.10: there, any tiny difference becomes a huge percentage.'),
      },
    ],
    ...(faint.length ? {
      scatters: [{
        title: t('Quanto mais gente, maior a chance de perceber', 'The more people, the greater the chance of detecting'), x: t('Pessoas na pesquisa', 'People in the study'), y: t('Chance de sair significativo (%)', 'Chance of being significant (%)'), points: [], distinct: true, whole: true,
        lines: faint.map((p) => ({ name: name(p), points: r.sizes.flatMap((n, k): [number, number][] => (Number.isFinite(p.at[k].power) ? [[n, 100 * p.at[k].power]] : [])) })),
        xRange: [0, r.sizes.at(-1)!] as [number, number], yRange: [0, 100] as [number, number],
      }],
    } : {}),
    advice: [
      ...(!real.length ? [t('Todos os caminhos são menores que 0,10. Nenhuma amostra comum os perceberia bem.', 'All paths are below 0.10. No ordinary sample would detect them well.')]
        : beyond.length ? [t(`Nem com ${r.sizes.at(-1)} pessoas a chance chega a 80% em: ${list(beyond.map((v) => v.p))}. Para testar um tamanho maior, refaça e preencha “Incluir este tamanho”.`, `Not even with ${r.sizes.at(-1)} people does the chance reach 80% for: ${list(beyond.map((v) => v.p))}. To test a larger size, run it again and fill in “Include this size”.`)]
        : [t(`Para perceber todos os caminhos de 0,10 ou mais, planeje cerca de ${most} pessoas. O mais difícil é ${name(needs.find((v) => v.n === most)!.p)}.`, `To detect all paths of 0.10 or more, plan for about ${most} people. The hardest is ${name(needs.find((v) => v.n === most)!.p)}.`)]),
      ...(tiny.length && real.length ? [t(`${list(tiny)}: ${tiny.length === 1 ? 'caminho menor' : 'caminhos menores'} que 0,10, sem peso prático. Não planeje a amostra por ${tiny.length === 1 ? 'ele' : 'eles'}.`, `${list(tiny)}: ${tiny.length === 1 ? 'path' : 'paths'} below 0.10, with no practical weight. Do not plan the sample around ${tiny.length === 1 ? 'it' : 'them'}.`)] : []),
      ...(off.length ? [t(`Com ${r.sizes[own]} pessoas, a média se afasta mais de 10% do valor suposto em: ${list(off)}.`, `With ${r.sizes[own]} people, the mean is more than 10% away from the assumed value for: ${list(off)}.`)] : []),
      ...(poor.length ? [t(`Com ${r.sizes[own]} pessoas, o intervalo erra mais do que deveria em: ${list(poor)}.`, `With ${r.sizes[own]} people, the interval misses more often than it should for: ${list(poor)}.`)] : []),
      ...(r.strength === 100 ? [t('Pesquisas pequenas costumam exagerar os efeitos. Para uma conta mais segura, refaça com “Força dos caminhos” em 75%.', 'Small studies tend to exaggerate effects. For a safer calculation, run it again with “Strength of the paths” at 75%.')] : []),
      ...(r.failed.some((f) => f > r.samples / 20) ? [t('Nos tamanhos menores, várias pesquisas simuladas não tiveram solução e ficaram de fora.', 'At the smaller sizes, several simulated studies had no solution and were left out.')] : []),
    ],
  }
}
