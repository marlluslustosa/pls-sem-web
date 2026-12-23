import type { Lang } from '../i18n.ts'

/**
 * Fontes citadas na tela, nas exportações e no documento de passos. A referência
 * completa segue a NBR 6023; `**` marca o trecho em destaque.
 */
interface Reference {
  /** Sobrenomes, na ordem da obra. */
  names: string[]
  year: number
  full: string
  link?: string
}

const list = {
  hair2021: {
    names: ['Hair', 'Hult', 'Ringle', 'Sarstedt', 'Danks', 'Ray'], year: 2021,
    full: 'HAIR, Joseph F.; HULT, G. Tomas M.; RINGLE, Christian M.; SARSTEDT, Marko; DANKS, Nicholas P.; RAY, Soumya. **Partial least squares structural equation modeling (PLS-SEM) using R**: a workbook. Cham: Springer, 2021. DOI: 10.1007/978-3-030-80519-7.',
    link: 'https://doi.org/10.1007/978-3-030-80519-7',
  },
  hair2022: {
    names: ['Hair', 'Hult', 'Ringle', 'Sarstedt'], year: 2022,
    full: 'HAIR, Joseph F.; HULT, G. Tomas M.; RINGLE, Christian M.; SARSTEDT, Marko. **A primer on partial least squares structural equation modeling (PLS-SEM)**. 3. ed. Thousand Oaks: Sage, 2022.',
  },
  hair2019: {
    names: ['Hair', 'Risher', 'Sarstedt', 'Ringle'], year: 2019,
    full: 'HAIR, Joseph F.; RISHER, Jeffrey J.; SARSTEDT, Marko; RINGLE, Christian M. When to use and how to report the results of PLS-SEM. **European Business Review**, v. 31, n. 1, p. 2-24, 2019. DOI: 10.1108/EBR-11-2018-0203.',
    link: 'https://doi.org/10.1108/EBR-11-2018-0203',
  },
  hair2014: {
    names: ['Hair', 'Hult', 'Ringle', 'Sarstedt'], year: 2014,
    full: 'HAIR, Joseph F.; HULT, G. Tomas M.; RINGLE, Christian M.; SARSTEDT, Marko. **A primer on partial least squares structural equation modeling (PLS-SEM)**. Thousand Oaks: Sage, 2014.',
  },
  hair2011: {
    names: ['Hair', 'Ringle', 'Sarstedt'], year: 2011,
    full: 'HAIR, Joseph F.; RINGLE, Christian M.; SARSTEDT, Marko. PLS-SEM: indeed a silver bullet. **Journal of Marketing Theory and Practice**, v. 19, n. 2, p. 139-152, 2011. DOI: 10.2753/MTP1069-6679190202.',
    link: 'https://doi.org/10.2753/MTP1069-6679190202',
  },
  henseler2015: {
    names: ['Henseler', 'Ringle', 'Sarstedt'], year: 2015,
    full: 'HENSELER, Jörg; RINGLE, Christian M.; SARSTEDT, Marko. A new criterion for assessing discriminant validity in variance-based structural equation modeling. **Journal of the Academy of Marketing Science**, v. 43, n. 1, p. 115-135, 2015. DOI: 10.1007/s11747-014-0403-8.',
    link: 'https://doi.org/10.1007/s11747-014-0403-8',
  },
  fornell1981: {
    names: ['Fornell', 'Larcker'], year: 1981,
    full: 'FORNELL, Claes; LARCKER, David F. Evaluating structural equation models with unobservable variables and measurement error. **Journal of Marketing Research**, v. 18, n. 1, p. 39-50, 1981. DOI: 10.1177/002224378101800104.',
    link: 'https://doi.org/10.1177/002224378101800104',
  },
  shmueli2019: {
    names: ['Shmueli', 'Sarstedt', 'Hair', 'Cheah', 'Ting', 'Vaithilingam', 'Ringle'], year: 2019,
    full: 'SHMUELI, Galit; SARSTEDT, Marko; HAIR, Joseph F.; CHEAH, Jun-Hwa; TING, Hiram; VAITHILINGAM, Santha; RINGLE, Christian M. Predictive model assessment in PLS-SEM: guidelines for using PLSpredict. **European Journal of Marketing**, v. 53, n. 11, p. 2322-2347, 2019. DOI: 10.1108/EJM-02-2019-0189.',
    link: 'https://doi.org/10.1108/EJM-02-2019-0189',
  },
  zhao2010: {
    names: ['Zhao', 'Lynch', 'Chen'], year: 2010,
    full: 'ZHAO, Xinshu; LYNCH, John G.; CHEN, Qimei. Reconsidering Baron and Kenny: myths and truths about mediation analysis. **Journal of Consumer Research**, v. 37, n. 2, p. 197-206, 2010. DOI: 10.1086/651257.',
    link: 'https://doi.org/10.1086/651257',
  },
  bagozzi1988: {
    names: ['Bagozzi', 'Yi'], year: 1988,
    full: 'BAGOZZI, Richard P.; YI, Youjae. On the evaluation of structural equation models. **Journal of the Academy of Marketing Science**, v. 16, n. 1, p. 74-94, 1988. DOI: 10.1007/BF02723327.',
    link: 'https://doi.org/10.1007/BF02723327',
  },
  diamantopoulos2006: {
    names: ['Diamantopoulos', 'Siguaw'], year: 2006,
    full: 'DIAMANTOPOULOS, Adamantios; SIGUAW, Judy A. Formative versus reflective indicators in organizational measure development: a comparison and empirical illustration. **British Journal of Management**, v. 17, n. 4, p. 263-282, 2006. DOI: 10.1111/j.1467-8551.2006.00500.x.',
    link: 'https://doi.org/10.1111/j.1467-8551.2006.00500.x',
  },
  chin1998: {
    names: ['Chin'], year: 1998,
    full: 'CHIN, Wynne W. The partial least squares approach to structural equation modeling. In: MARCOULIDES, George A. (org.). **Modern methods for business research**. Mahwah: Lawrence Erlbaum, 1998. p. 295-358.',
  },
  falk1992: {
    names: ['Falk', 'Miller'], year: 1992,
    full: 'FALK, R. Frank; MILLER, Nancy B. **A primer for soft modeling**. Akron: University of Akron Press, 1992.',
  },
  cohen1988: {
    names: ['Cohen'], year: 1988,
    full: 'COHEN, Jacob. **Statistical power analysis for the behavioral sciences**. 2. ed. Hillsdale: Lawrence Erlbaum, 1988.',
  },
  becker2018: {
    names: ['Becker', 'Ringle', 'Sarstedt'], year: 2018,
    full: 'BECKER, Jan-Michael; RINGLE, Christian M.; SARSTEDT, Marko. Estimating moderating effects in PLS-SEM and PLSc-SEM: interaction term generation*data treatment. **Journal of Applied Structural Equation Modeling**, v. 2, n. 2, p. 1-21, 2018. DOI: 10.47263/JASEM.2(2)01.',
    link: 'https://doi.org/10.47263/JASEM.2(2)01',
  },
  jarvis2003: {
    names: ['Jarvis', 'MacKenzie', 'Podsakoff'], year: 2003,
    full: 'JARVIS, Cheryl Burke; MACKENZIE, Scott B.; PODSAKOFF, Philip M. A critical review of construct indicators and measurement model misspecification in marketing and consumer research. **Journal of Consumer Research**, v. 30, n. 2, p. 199-218, 2003. DOI: 10.1086/376806.',
    link: 'https://doi.org/10.1086/376806',
  },
  tenenhaus2005: {
    names: ['Tenenhaus', 'Esposito Vinzi', 'Chatelin', 'Lauro'], year: 2005,
    full: 'TENENHAUS, Michel; ESPOSITO VINZI, Vincenzo; CHATELIN, Yves-Marie; LAURO, Carlo. PLS path modeling. **Computational Statistics & Data Analysis**, v. 48, n. 1, p. 159-205, 2005. DOI: 10.1016/j.csda.2004.03.005.',
    link: 'https://doi.org/10.1016/j.csda.2004.03.005',
  },
  peng2011: {
    names: ['Peng'], year: 2011,
    full: 'PENG, Roger D. Reproducible research in computational science. **Science**, v. 334, n. 6060, p. 1226-1227, 2011. DOI: 10.1126/science.1213847.',
    link: 'https://doi.org/10.1126/science.1213847',
  },
  streukens2016: {
    names: ['Streukens', 'Leroi-Werelds'], year: 2016,
    full: 'STREUKENS, Sandra; LEROI-WERELDS, Sara. Bootstrapping and PLS-SEM: a step-by-step guide to get more out of your bootstrap results. **European Management Journal**, v. 34, n. 6, p. 618-632, 2016. DOI: 10.1016/j.emj.2016.06.003.',
    link: 'https://doi.org/10.1016/j.emj.2016.06.003',
  },
  ray2026: {
    names: ['Ray', 'Danks', 'Calero Valdez'], year: 2026,
    full: 'RAY, Soumya; DANKS, Nicholas P.; CALERO VALDEZ, André. **seminr**: building and estimating structural equation models. Version 2.5.0. [S. l.]: CRAN, 2026. R package.',
    link: 'https://cran.r-project.org/package=seminr',
  },
} satisfies Record<string, Reference>

export type RefKey = keyof typeof list
export const references: Record<RefKey, Reference> = list
/** Os limites que decidem os sinais da tela vêm deste livro. */
export const MAIN: RefKey = 'hair2021'

/** Obra lida por meio de outra, para a citação de citação (apud). */
export interface Via {
  names: string[]
  year: number
}
/** Obra, página e, se for o caso, o autor original. */
export type Call = [ref: RefKey, page?: string, via?: Via]

const many = (r: { names: string[] }) => r.names.length > 3
const at = (r: Reference, page?: string) => (page ? `${r.year}, p.\u00a0${page}` : String(r.year))

/** Como a fonte aparece na tela, igual nos dois idiomas. */
export function screenCite(...[ref, page, via]: Call): string {
  const r = references[ref]
  const who = ({ names }: { names: string[] }) => (names.length > 3 ? `${names[0]} et al.` : names.length > 1 ? `${names.slice(0, -1).join(', ')} & ${names.at(-1)}` : names[0])
  return via ? `${who(via)} (${via.year} apud ${who(r)}, ${at(r, page)})` : `${who(r)} (${at(r, page)})`
}

/** Chamada entre parênteses da NBR 10520:2023; `_` marca o itálico. */
export function parenthesis(refs: Call[]): string {
  const who = (r: { names: string[] }) => (many(r) ? `${r.names[0]} _et al._` : r.names.join('; '))
  const one = ([ref, page, via]: Call) => {
    const r = references[ref]
    return `${via ? `${who(via)}, ${via.year} _apud_ ` : ''}${who(r)}, ${at(r, page)}`
  }
  return `(${refs.map(one).join('; ')})`
}
/** Chamada dentro da frase: "Fornell e Larcker (1981)". */
export function inSentence(ref: RefKey, lang: Lang, page?: string): string {
  const r = references[ref]
  const and = lang === 'pt' ? ' e ' : ' and '
  const who = many(r) ? `${r.names[0]} _et al._` : r.names.length > 1 ? `${r.names.slice(0, -1).join(', ')}${and}${r.names.at(-1)}` : r.names[0]
  return `${who} (${at(r, page)})`
}

/** Ordem alfabética pela entrada, como pede a NBR 6023. */
export const sortRefs = (keys: Iterable<RefKey>): RefKey[] =>
  [...new Set(keys)].sort((a, b) => references[a].full.localeCompare(references[b].full, 'pt') || references[a].year - references[b].year)

/** Trechos da referência completa, com o destaque separado. */
export const refParts = (full: string): { text: string; strong: boolean }[] =>
  full.split('**').map((text, i) => ({ text, strong: i % 2 === 1 })).filter((p) => p.text)
