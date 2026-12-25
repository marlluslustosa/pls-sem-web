import { emptyAudit } from '../audit/log.ts'
import type { Text } from '../i18n.ts'
import { defaultSettings, uid, type Column, type Construct, type Model, type Side } from '../model/types.ts'
import type { Project } from '../state/project.ts'

const seq = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`)

type Spec = [name: string, mode: 'A' | 'B', items: string[], x: number, y: number, side: Side]
interface ModelSpec {
  name: Text
  /** Constructos de ordem superior e os que os medem. */
  dimensions?: Record<string, string[]>
  constructs: Spec[]
  paths: [string, string][]
  moderations?: [moderator: string, iv: string, target: string][]
}
export interface Example {
  id: string
  title: Text
  about: Text
  source: Text
  file: string
  dataName: string
  missingCodes: number[]
  models: ModelSpec[]
  /** Modelo que abre ativo, quando o projeto traz mais de um. */
  active?: number
  /** Abre nos dados: o exemplo é para as análises sem modelo. */
  onData?: boolean
}

const simple: ModelSpec = {
  name: { pt: 'Simples', en: 'Simple' },
  constructs: [
    ['COMP', 'A', seq('comp_', 3), 0, 0, 'left'],
    ['LIKE', 'A', seq('like_', 3), 0, 250, 'left'],
    ['CUSA', 'A', ['cusa'], 280, 125, 'top'],
    ['CUSL', 'A', seq('cusl_', 3), 540, 125, 'right'],
  ],
  paths: [['COMP', 'CUSA'], ['COMP', 'CUSL'], ['LIKE', 'CUSA'], ['LIKE', 'CUSL'], ['CUSA', 'CUSL']],
}
const extended: ModelSpec = {
  name: { pt: 'Estendido', en: 'Extended' },
  constructs: [
    ['QUAL', 'B', seq('qual_', 8), 0, 0, 'left'],
    ['PERF', 'B', seq('perf_', 5), 0, 220, 'left'],
    ['CSOR', 'B', seq('csor_', 5), 0, 390, 'left'],
    ['ATTR', 'B', seq('attr_', 3), 0, 540, 'left'],
    ['COMP', 'A', seq('comp_', 3), 340, 110, 'top'],
    ['LIKE', 'A', seq('like_', 3), 340, 430, 'bottom'],
    ['CUSA', 'A', ['cusa'], 600, 270, 'top'],
    ['CUSL', 'A', seq('cusl_', 3), 850, 270, 'right'],
  ],
  paths: [
    ...['QUAL', 'PERF', 'CSOR', 'ATTR'].flatMap((a): [string, string][] => [[a, 'COMP'], [a, 'LIKE']]),
    ...simple.paths,
  ],
}

/** A reputação como um conceito só, visto por competência e simpatia. */
const higher: ModelSpec = {
  name: { pt: 'Ordem superior', en: 'Higher-order' },
  constructs: [
    ['COMP', 'A', seq('comp_', 3), 0, 0, 'left'],
    ['LIKE', 'A', seq('like_', 3), 0, 250, 'left'],
    ['REPU', 'A', [], 260, 125, 'left'],
    ['CUSA', 'A', ['cusa'], 520, 20, 'top'],
    ['CUSL', 'A', seq('cusl_', 3), 780, 125, 'right'],
  ],
  dimensions: { REPU: ['COMP', 'LIKE'] },
  paths: [['REPU', 'CUSA'], ['REPU', 'CUSL'], ['CUSA', 'CUSL']],
}

const corporate = {
  source: { pt: 'Hair et al., A Primer on PLS-SEM. n = 344, 41 colunas.', en: 'Hair et al., A Primer on PLS-SEM. n = 344, 41 columns.' },
  file: 'corp_rep_data.json', dataName: 'Corporate reputation', missingCodes: [-99], models: [simple, extended, higher],
}

export const examples: Example[] = [
  {
    ...corporate, id: 'corp', active: 0,
    title: { pt: 'Reputação corporativa: modelo simples', en: 'Corporate reputation: simple model' },
    about: {
      pt: 'O exemplo principal do livro, capítulos 2 a 4. Competência (COMP) e simpatia (LIKE) explicam satisfação (CUSA) e lealdade (CUSL).',
      en: 'The main example in the book, chapters 2 to 4. Competence (COMP) and likeability (LIKE) explain satisfaction (CUSA) and loyalty (CUSL).',
    },
  },
  {
    ...corporate, id: 'corp-extended', active: 1,
    title: { pt: 'Reputação corporativa: modelo estendido', en: 'Corporate reputation: extended model' },
    about: {
      pt: 'Do capítulo 5 em diante. Acrescenta quatro constructos formativos que explicam a reputação: QUAL, PERF, CSOR e ATTR.',
      en: 'From chapter 5 on. Adds four formative constructs that explain reputation: QUAL, PERF, CSOR and ATTR.',
    },
  },
  {
    id: 'influencer',
    title: { pt: 'Influenciadores digitais', en: 'Social media influencers' },
    about: {
      pt: 'Autoconexão com o influenciador (SIC) até a disposição a pagar (WTP). Mostra constructo formativo, item único e moderação.',
      en: 'From self-influencer connection (SIC) to willingness to pay (WTP). Shows a formative construct, a single item and moderation.',
    },
    source: { pt: 'Exemplo do pacote seminr. n = 222, 28 colunas.', en: 'Example from the seminr package. n = 222, 28 columns.' },
    file: 'influencer_data.json', dataName: 'Influencer', missingCodes: [],
    models: [
      {
        name: { pt: 'Influenciadores', en: 'Influencers' },
        constructs: [
          ['SIC', 'B', seq('sic_', 7), 0, 160, 'left'],
          ['PL', 'A', seq('pl_', 4), 280, 0, 'top'],
          ['PQ', 'A', seq('pq_', 4), 280, 320, 'bottom'],
          ['PIC', 'A', seq('pic_', 5), 620, 340, 'bottom'],
          ['PI', 'A', seq('pi_', 5), 580, 60, 'top'],
          ['WTP', 'A', ['wtp'], 820, 60, 'right'],
        ],
        paths: [['SIC', 'PL'], ['SIC', 'PQ'], ['SIC', 'PI'], ['PL', 'PI'], ['PQ', 'PI'], ['PIC', 'PI'], ['PI', 'WTP']],
        moderations: [['PIC', 'PQ', 'PI']],
      },
    ],
  },
  {
    id: 'ecsi',
    title: { pt: 'Satisfação em telefonia móvel (ECSI)', en: 'Mobile phone satisfaction (ECSI)' },
    about: {
      pt: 'Índice europeu de satisfação do consumidor: da imagem da operadora até a lealdade do cliente. É o exemplo da versão anterior desta ferramenta, agora completo.',
      en: 'European customer satisfaction index: from the operator’s image to customer loyalty. It was the example in the previous version of this tool, now complete.',
    },
    source: { pt: 'Tenenhaus et al. (2005). n = 250, 24 colunas.', en: 'Tenenhaus et al. (2005). n = 250, 24 columns.' },
    file: 'mobi.json', dataName: 'Mobi', missingCodes: [],
    models: [
      {
        name: { pt: 'ECSI', en: 'ECSI' },
        constructs: [
          ['Image', 'A', seq('IMAG', 5), 0, 0, 'left'],
          ['Expectation', 'A', seq('CUEX', 3), 0, 380, 'left'],
          ['Quality', 'A', seq('PERQ', 7), 280, 520, 'bottom'],
          ['Value', 'A', seq('PERV', 2), 480, 400, 'right'],
          ['Satisfaction', 'A', seq('CUSA', 3), 430, 190, 'top'],
          ['Complaints', 'A', ['CUSCO'], 770, 250, 'right'],
          ['Loyalty', 'A', seq('CUSL', 3), 770, 0, 'right'],
        ],
        paths: [
          ['Image', 'Expectation'], ['Image', 'Satisfaction'], ['Image', 'Loyalty'], ['Expectation', 'Quality'],
          ['Expectation', 'Value'], ['Expectation', 'Satisfaction'], ['Quality', 'Value'], ['Quality', 'Satisfaction'],
          ['Value', 'Satisfaction'], ['Satisfaction', 'Complaints'], ['Satisfaction', 'Loyalty'], ['Complaints', 'Loyalty'],
        ],
      },
    ],
  },
  {
    id: 'bfi', onData: true,
    title: { pt: 'Personalidade em 25 perguntas (rede)', en: 'Personality in 25 questions (network)' },
    about: {
      pt: 'Cinco traços de personalidade, com cinco perguntas cada. Feito para a rede psicológica: em Dados, clique em Outras análises.',
      en: 'Five personality traits, with five questions each. Made for the psychological network: in Data, click Other analyses.',
    },
    source: { pt: 'Exemplo bfi do pacote psych, do projeto SAPA. n = 2.800, 28 colunas.', en: 'The bfi example from the psych package, from the SAPA project. n = 2,800, 28 columns.' },
    file: 'bfi.json', dataName: 'bfi', missingCodes: [],
    models: [
      {
        name: { pt: 'Cinco traços', en: 'Five traits' },
        constructs: [
          ['Agreeableness', 'A', seq('A', 5), 0, 0, 'left'],
          ['Conscientiousness', 'A', seq('C', 5), 0, 300, 'left'],
          ['Extraversion', 'A', seq('E', 5), 380, 0, 'right'],
          ['Neuroticism', 'A', seq('N', 5), 380, 300, 'right'],
          ['Openness', 'A', seq('O', 5), 190, 560, 'bottom'],
        ],
        paths: [],
      },
    ],
  },
]

function build(s: ModelSpec, lang: 'pt' | 'en'): Model {
  const constructs: Construct[] = s.constructs.map(([name, mode, items, x, y, side]) => ({ id: uid('c'), name, mode, items, x, y, side }))
  const id = new Map(constructs.map((c) => [c.name, c.id]))
  for (const c of constructs) if (s.dimensions?.[c.name]) c.dimensions = s.dimensions[c.name].map((d) => id.get(d)!)
  const paths = s.paths.map(([a, b]) => ({ id: uid('r'), source: id.get(a)!, target: id.get(b)! }))
  const moderations = (s.moderations ?? []).map(([m, iv, to]) => ({
    id: uid('w'),
    moderator: id.get(m)!,
    path: paths.find((p) => p.source === id.get(iv) && p.target === id.get(to))!.id,
  }))
  return { id: uid('m'), name: s.name[lang], constructs, paths, moderations, notes: [] }
}

/** `models` vazio abre só os dados, para o tutorial. */
export async function openExample(e: Example, lang: 'pt' | 'en', withModels = true): Promise<Project> {
  const res = await fetch(new URL(`examples/${e.file}`, document.baseURI))
  if (!res.ok) throw new Error(`${e.file}: ${res.status}`)
  const { columns } = (await res.json()) as { columns: { name: string; values: (number | null)[] }[] }
  const models = withModels
    ? e.models.map((m) => build(m, lang))
    : [{ id: uid('m'), name: lang === 'pt' ? 'Meu primeiro modelo' : 'My first model', constructs: [], paths: [], moderations: [], notes: [] }]
  return {
    format: 'plsweb', version: 1, id: uid('p'), name: withModels ? e.title[lang].split(':')[0] : 'Tutorial', updatedAt: Date.now(),
    dataset: {
      revision: uid('d'), name: e.dataName, rows: columns[0].values.length, missingCodes: e.missingCodes,
      columns: columns.map((c): Column => ({ name: c.name, kind: 'number', values: c.values })),
    },
    models, activeModel: models[withModels ? (e.active ?? 0) : 0].id, settings: defaultSettings, results: {}, audit: emptyAudit(),
  }
}
