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
  henseler2014: {
    names: ['Henseler', 'Dijkstra', 'Sarstedt', 'Ringle', 'Diamantopoulos', 'Straub', 'Ketchen', 'Hair', 'Hult', 'Calantone'], year: 2014,
    full: 'HENSELER, Jörg; DIJKSTRA, Theo K.; SARSTEDT, Marko; RINGLE, Christian M.; DIAMANTOPOULOS, Adamantios; STRAUB, Detmar W.; KETCHEN, David J.; HAIR, Joseph F.; HULT, G. Tomas M.; CALANTONE, Roger J. Common beliefs and reality about PLS: comments on Rönkkö and Evermann (2013). **Organizational Research Methods**, v. 17, n. 2, p. 182-209, 2014. DOI: 10.1177/1094428114526928.',
    link: 'https://doi.org/10.1177/1094428114526928',
  },
  hu1999: {
    names: ['Hu', 'Bentler'], year: 1999,
    full: 'HU, Li-tze; BENTLER, Peter M. Cutoff criteria for fit indexes in covariance structure analysis: conventional criteria versus new alternatives. **Structural Equation Modeling**, v. 6, n. 1, p. 1-55, 1999. DOI: 10.1080/10705519909540118.',
    link: 'https://doi.org/10.1080/10705519909540118',
  },
  dijkstra2015: {
    names: ['Dijkstra', 'Henseler'], year: 2015,
    full: 'DIJKSTRA, Theo K.; HENSELER, Jörg. Consistent partial least squares path modeling. **MIS Quarterly**, v. 39, n. 2, p. 297-316, 2015. DOI: 10.25300/MISQ/2015/39.2.02.',
    link: 'https://doi.org/10.25300/MISQ/2015/39.2.02',
  },
  henseler2013: {
    names: ['Henseler', 'Sarstedt'], year: 2013,
    full: 'HENSELER, Jörg; SARSTEDT, Marko. Goodness-of-fit indices for partial least squares path modeling. **Computational Statistics**, v. 28, n. 2, p. 565-580, 2013. DOI: 10.1007/s00180-012-0317-1.',
    link: 'https://doi.org/10.1007/s00180-012-0317-1',
  },
  roemer2021: {
    names: ['Roemer', 'Schuberth', 'Henseler'], year: 2021,
    full: 'ROEMER, Ellen; SCHUBERTH, Florian; HENSELER, Jörg. HTMT2: an improved criterion for assessing discriminant validity in structural equation modeling. **Industrial Management & Data Systems**, v. 121, n. 12, p. 2637-2650, 2021. DOI: 10.1108/IMDS-02-2021-0082.',
    link: 'https://doi.org/10.1108/IMDS-02-2021-0082',
  },
  ringle2016: {
    names: ['Ringle', 'Sarstedt'], year: 2016,
    full: 'RINGLE, Christian M.; SARSTEDT, Marko. Gain more insight from your PLS-SEM results: the importance-performance map analysis. **Industrial Management & Data Systems**, v. 116, n. 9, p. 1865-1886, 2016. DOI: 10.1108/IMDS-10-2015-0449.',
    link: 'https://doi.org/10.1108/IMDS-10-2015-0449',
  },
  dul2016: {
    names: ['Dul'], year: 2016,
    full: 'DUL, Jan. Necessary condition analysis (NCA): logic and methodology of “necessary but not sufficient” causality. **Organizational Research Methods**, v. 19, n. 1, p. 10-52, 2016. DOI: 10.1177/1094428115584005.',
    link: 'https://doi.org/10.1177/1094428115584005',
  },
  dul2020: {
    names: ['Dul', 'van der Laan', 'Kuik'], year: 2020,
    full: 'DUL, Jan; VAN DER LAAN, Erwin; KUIK, Roelof. A statistical significance test for necessary condition analysis. **Organizational Research Methods**, v. 23, n. 2, p. 385-395, 2020. DOI: 10.1177/1094428118795272.',
    link: 'https://doi.org/10.1177/1094428118795272',
  },
  richter2020: {
    names: ['Richter', 'Schubring', 'Hauff', 'Ringle', 'Sarstedt'], year: 2020,
    full: 'RICHTER, Nicole Franziska; SCHUBRING, Sandra; HAUFF, Sven; RINGLE, Christian M.; SARSTEDT, Marko. When predictors of outcomes are necessary: guidelines for the combined use of PLS-SEM and NCA. **Industrial Management & Data Systems**, v. 120, n. 12, p. 2243-2267, 2020. DOI: 10.1108/IMDS-11-2019-0638.',
    link: 'https://doi.org/10.1108/IMDS-11-2019-0638',
  },
  hauff2024: {
    names: ['Hauff', 'Richter', 'Sarstedt', 'Ringle'], year: 2024,
    full: 'HAUFF, Sven; RICHTER, Nicole Franziska; SARSTEDT, Marko; RINGLE, Christian M. Importance and performance in PLS-SEM and NCA: introducing the combined importance-performance map analysis (cIPMA). **Journal of Retailing and Consumer Services**, v. 78, 103723, 2024. DOI: 10.1016/j.jretconser.2024.103723.',
    link: 'https://doi.org/10.1016/j.jretconser.2024.103723',
  },
  sarstedt2020: {
    names: ['Sarstedt', 'Ringle', 'Cheah', 'Ting', 'Moisescu', 'Radomir'], year: 2020,
    full: 'SARSTEDT, Marko; RINGLE, Christian M.; CHEAH, Jun-Hwa; TING, Hiram; MOISESCU, Ovidiu I.; RADOMIR, Lacramioara. Structural model robustness checks in PLS-SEM. **Tourism Economics**, v. 26, n. 4, p. 531-554, 2020. DOI: 10.1177/1354816618823921.',
    link: 'https://doi.org/10.1177/1354816618823921',
  },
  hayes2015: {
    names: ['Hayes'], year: 2015,
    full: 'HAYES, Andrew F. An index and test of linear moderated mediation. **Multivariate Behavioral Research**, v. 50, n. 1, p. 1-22, 2015. DOI: 10.1080/00273171.2014.962683.',
    link: 'https://doi.org/10.1080/00273171.2014.962683',
  },
  spiller2013: {
    names: ['Spiller', 'Fitzsimons', 'Lynch', 'McClelland'], year: 2013,
    full: 'SPILLER, Stephen A.; FITZSIMONS, Gavan J.; LYNCH, John G.; MCCLELLAND, Gary H. Spotlights, floodlights, and the magic number zero: simple effects tests in moderated regression. **Journal of Marketing Research**, v. 50, n. 2, p. 277-288, 2013. DOI: 10.1509/jmr.12.0420.',
    link: 'https://doi.org/10.1509/jmr.12.0420',
  },
  kock2018: {
    names: ['Kock', 'Hadaya'], year: 2018,
    full: 'KOCK, Ned; HADAYA, Pierre. Minimum sample size estimation in PLS-SEM: the inverse square root and gamma-exponential methods. **Information Systems Journal**, v. 28, n. 1, p. 227-261, 2018. DOI: 10.1111/isj.12131.',
    link: 'https://doi.org/10.1111/isj.12131',
  },
  sharma2019: {
    names: ['Sharma', 'Sarstedt', 'Shmueli', 'Kim', 'Thiele'], year: 2019,
    full: 'SHARMA, Pratyush Nidhi; SARSTEDT, Marko; SHMUELI, Galit; KIM, Kevin H.; THIELE, Kai Oliver. PLS-based model selection: the role of alternative explanations in information systems research. **Journal of the Association for Information Systems**, v. 20, n. 4, p. 346-397, 2019. DOI: 10.17705/1jais.00538.',
    link: 'https://doi.org/10.17705/1jais.00538',
  },
  danks2020: {
    names: ['Danks', 'Sharma', 'Sarstedt'], year: 2020,
    full: 'DANKS, Nicholas P.; SHARMA, Pratyush N.; SARSTEDT, Marko. Model selection uncertainty and multimodel inference in partial least squares structural equation modeling (PLS-SEM). **Journal of Business Research**, v. 113, p. 13-24, 2020. DOI: 10.1016/j.jbusres.2020.03.019.',
    link: 'https://doi.org/10.1016/j.jbusres.2020.03.019',
  },
  liengaard2021: {
    names: ['Liengaard', 'Sharma', 'Hult', 'Jensen', 'Sarstedt', 'Hair', 'Ringle'], year: 2021,
    full: 'LIENGAARD, Benjamin Dybro; SHARMA, Pratyush Nidhi; HULT, G. Tomas M.; JENSEN, Morten Berg; SARSTEDT, Marko; HAIR, Joseph F.; RINGLE, Christian M. Prediction: coveted, yet forsaken? Introducing a cross-validated predictive ability test in partial least squares path modeling. **Decision Sciences**, v. 52, n. 2, p. 362-392, 2021. DOI: 10.1111/deci.12445.',
    link: 'https://doi.org/10.1111/deci.12445',
  },
  sharma2023: {
    names: ['Sharma', 'Liengaard', 'Hair', 'Sarstedt', 'Ringle'], year: 2023,
    full: 'SHARMA, Pratyush N.; LIENGAARD, Benjamin D.; HAIR, Joseph F.; SARSTEDT, Marko; RINGLE, Christian M. Predictive model assessment and selection in composite-based modeling using PLS-SEM: extensions and guidelines for using CVPAT. **European Journal of Marketing**, v. 57, n. 6, p. 1662-1677, 2023. DOI: 10.1108/EJM-08-2020-0636.',
    link: 'https://doi.org/10.1108/EJM-08-2020-0636',
  },
  henseler2016: {
    names: ['Henseler', 'Ringle', 'Sarstedt'], year: 2016,
    full: 'HENSELER, Jörg; RINGLE, Christian M.; SARSTEDT, Marko. Testing measurement invariance of composites using partial least squares. **International Marketing Review**, v. 33, n. 3, p. 405-431, 2016. DOI: 10.1108/IMR-09-2014-0304.',
    link: 'https://doi.org/10.1108/IMR-09-2014-0304',
  },
  chin2010: {
    names: ['Chin', 'Dibbern'], year: 2010,
    full: 'CHIN, Wynne W.; DIBBERN, Jens. An introduction to a permutation based procedure for multi-group PLS analysis: results of tests of differences on simulated data and a cross cultural analysis of the sourcing of information system services between Germany and the USA. In: ESPOSITO VINZI, Vincenzo et al. (ed.). **Handbook of partial least squares**. Berlin: Springer, 2010. p. 171-193. DOI: 10.1007/978-3-540-32827-8_8.',
    link: 'https://doi.org/10.1007/978-3-540-32827-8_8',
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
  sarstedt2019: {
    names: ['Sarstedt', 'Hair', 'Cheah', 'Becker', 'Ringle'], year: 2019,
    full: 'SARSTEDT, Marko; HAIR, Joseph F.; CHEAH, Jun-Hwa; BECKER, Jan-Michael; RINGLE, Christian M. How to specify, estimate, and validate higher-order constructs in PLS-SEM. **Australasian Marketing Journal**, v. 27, n. 3, p. 197-211, 2019. DOI: 10.1016/j.ausmj.2019.05.003.',
    link: 'https://doi.org/10.1016/j.ausmj.2019.05.003',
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
