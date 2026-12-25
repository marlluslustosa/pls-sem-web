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
  gudergan2008: {
    names: ['Gudergan', 'Ringle', 'Wende', 'Will'], year: 2008,
    full: 'GUDERGAN, Siegfried P.; RINGLE, Christian M.; WENDE, Sven; WILL, Alexander. Confirmatory tetrad analysis in PLS path modeling. **Journal of Business Research**, v. 61, n. 12, p. 1238-1249, 2008. DOI: 10.1016/j.jbusres.2008.01.012.',
    link: 'https://doi.org/10.1016/j.jbusres.2008.01.012',
  },
  bollen2000: {
    names: ['Bollen', 'Ting'], year: 2000,
    full: 'BOLLEN, Kenneth A.; TING, Kwok-fai. A tetrad test for causal indicators. **Psychological Methods**, v. 5, n. 1, p. 3-22, 2000. DOI: 10.1037/1082-989X.5.1.3.',
    link: 'https://doi.org/10.1037/1082-989X.5.1.3',
  },
  schuberth2018: {
    names: ['Schuberth', 'Henseler', 'Dijkstra'], year: 2018,
    full: 'SCHUBERTH, Florian; HENSELER, Jörg; DIJKSTRA, Theo K. Confirmatory composite analysis. **Frontiers in Psychology**, v. 9, 2541, 2018. DOI: 10.3389/fpsyg.2018.02541.',
    link: 'https://doi.org/10.3389/fpsyg.2018.02541',
  },
  kock2015: {
    names: ['Kock'], year: 2015,
    full: 'KOCK, Ned. Common method bias in PLS-SEM: a full collinearity assessment approach. **International Journal of e-Collaboration**, v. 11, n. 4, p. 1-10, 2015. DOI: 10.4018/ijec.2015100101.',
    link: 'https://doi.org/10.4018/ijec.2015100101',
  },
  podsakoff2003: {
    names: ['Podsakoff', 'MacKenzie', 'Lee', 'Podsakoff'], year: 2003,
    full: 'PODSAKOFF, Philip M.; MACKENZIE, Scott B.; LEE, Jeong-Yeon; PODSAKOFF, Nathan P. Common method biases in behavioral research: a critical review of the literature and recommended remedies. **Journal of Applied Psychology**, v. 88, n. 5, p. 879-903, 2003. DOI: 10.1037/0021-9010.88.5.879.',
    link: 'https://doi.org/10.1037/0021-9010.88.5.879',
  },
  kock2016: {
    names: ['Kock', 'Gaskins'], year: 2016,
    full: 'KOCK, Ned; GASKINS, Leebrian. Simpson’s paradox, moderation and the emergence of quadratic relationships in path models: an information systems illustration. **International Journal of Applied Nonlinear Science**, v. 2, n. 3, p. 200, 2016. DOI: 10.1504/IJANS.2016.077025.',
    link: 'https://doi.org/10.1504/IJANS.2016.077025',
  },
  hult2018: {
    names: ['Hult', 'Hair', 'Proksch', 'Sarstedt', 'Pinkwart', 'Ringle'], year: 2018,
    full: 'HULT, G. Tomas M.; HAIR, Joseph F.; PROKSCH, Dorian; SARSTEDT, Marko; PINKWART, Andreas; RINGLE, Christian M. Addressing endogeneity in international marketing applications of partial least squares structural equation modeling. **Journal of International Marketing**, v. 26, n. 3, p. 1-21, 2018. DOI: 10.1509/jim.17.0151.',
    link: 'https://doi.org/10.1509/jim.17.0151',
  },
  becker2022: {
    names: ['Becker', 'Proksch', 'Ringle'], year: 2022,
    full: 'BECKER, Jan-Michael; PROKSCH, Dorian; RINGLE, Christian M. Revisiting Gaussian copulas to handle endogenous regressors. **Journal of the Academy of Marketing Science**, v. 50, n. 1, p. 46-66, 2022. DOI: 10.1007/s11747-021-00805-y.',
    link: 'https://doi.org/10.1007/s11747-021-00805-y',
  },
  liengaard2025: {
    names: ['Liengaard', 'Becker', 'Bennedsen', 'Heiler', 'Taylor', 'Ringle'], year: 2025,
    full: 'LIENGAARD, Benjamin D.; BECKER, Jan-Michael; BENNEDSEN, Mikkel; HEILER, Phillip; TAYLOR, Luke N.; RINGLE, Christian M. Dealing with regression models’ endogeneity by means of an adjusted estimator for the Gaussian copula approach. **Journal of the Academy of Marketing Science**, v. 53, n. 1, p. 279-299, 2025. DOI: 10.1007/s11747-024-01055-4.',
    link: 'https://doi.org/10.1007/s11747-024-01055-4',
  },
  sarstedt2011: {
    names: ['Sarstedt', 'Becker', 'Ringle', 'Schwaiger'], year: 2011,
    full: 'SARSTEDT, Marko; BECKER, Jan-Michael; RINGLE, Christian M.; SCHWAIGER, Manfred. Uncovering and treating unobserved heterogeneity with FIMIX-PLS: which model selection criterion provides an appropriate number of segments? **Schmalenbach Business Review**, v. 63, n. 1, p. 34-62, 2011. DOI: 10.1007/BF03396886.',
    link: 'https://doi.org/10.1007/BF03396886',
  },
  hair2016fimix: {
    names: ['Hair', 'Sarstedt', 'Matthews', 'Ringle'], year: 2016,
    full: 'HAIR, Joseph F.; SARSTEDT, Marko; MATTHEWS, Lucy M.; RINGLE, Christian M. Identifying and treating unobserved heterogeneity with FIMIX-PLS: part I: method. **European Business Review**, v. 28, n. 1, p. 63-76, 2016. DOI: 10.1108/EBR-09-2015-0094.',
    link: 'https://doi.org/10.1108/EBR-09-2015-0094',
  },
  becker2013: {
    names: ['Becker', 'Rai', 'Ringle', 'Völckner'], year: 2013,
    full: 'BECKER, Jan-Michael; RAI, Arun; RINGLE, Christian M.; VÖLCKNER, Franziska. Discovering unobserved heterogeneity in structural equation models to avert validity threats. **MIS Quarterly**, v. 37, n. 3, p. 665-694, 2013. DOI: 10.25300/MISQ/2013/37.3.01.',
    link: 'https://doi.org/10.25300/MISQ/2013/37.3.01',
  },
  cheah2018: {
    names: ['Cheah', 'Sarstedt', 'Ringle', 'Ramayah', 'Ting'], year: 2018,
    full: 'CHEAH, Jun-Hwa; SARSTEDT, Marko; RINGLE, Christian M.; RAMAYAH, T.; TING, Hiram. Convergent validity assessment of formatively measured constructs in PLS-SEM: on using single-item versus multi-item measures in redundancy analyses. **International Journal of Contemporary Hospitality Management**, v. 30, n. 11, p. 3192-3210, 2018. DOI: 10.1108/IJCHM-10-2017-0649.',
    link: 'https://doi.org/10.1108/IJCHM-10-2017-0649',
  },
  becker2016: {
    names: ['Becker', 'Ismail'], year: 2016,
    full: 'BECKER, Jan-Michael; ISMAIL, Ida Rosnita. Accounting for sampling weights in PLS path modeling: simulations and empirical examples. **European Management Journal**, v. 34, n. 6, p. 606-617, 2016. DOI: 10.1016/j.emj.2016.06.009.',
    link: 'https://doi.org/10.1016/j.emj.2016.06.009',
  },
  danks2021: {
    names: ['Danks'], year: 2021,
    full: 'DANKS, Nicholas P. The piggy in the middle: the role of mediators in PLS-SEM-based prediction. **ACM SIGMIS Database**, v. 52, n. SI, p. 24-42, 2021. DOI: 10.1145/3505639.3505644.',
    link: 'https://doi.org/10.1145/3505639.3505644',
  },
  franke2021: {
    names: ['Franke', 'Sarstedt', 'Danks'], year: 2021,
    full: 'FRANKE, George R.; SARSTEDT, Marko; DANKS, Nicholas P. Assessing measure congruence in nomological networks. **Journal of Business Research**, v. 130, p. 318-334, 2021. DOI: 10.1016/j.jbusres.2021.03.003.',
    link: 'https://doi.org/10.1016/j.jbusres.2021.03.003',
  },
  hausman1978: {
    names: ['Hausman'], year: 1978,
    full: 'HAUSMAN, Jerry A. Specification tests in econometrics. **Econometrica**, v. 46, n. 6, p. 1251-1271, 1978. DOI: 10.2307/1913827.',
    link: 'https://doi.org/10.2307/1913827',
  },
  staiger1997: {
    names: ['Staiger', 'Stock'], year: 1997,
    full: 'STAIGER, Douglas; STOCK, James H. Instrumental variables regression with weak instruments. **Econometrica**, v. 65, n. 3, p. 557-586, 1997. DOI: 10.2307/2171753.',
    link: 'https://doi.org/10.2307/2171753',
  },
  cangialosi2023: {
    names: ['Cangialosi'], year: 2023,
    full: 'CANGIALOSI, Nicola. Fuzzy-set qualitative comparative analysis (fsQCA) in organizational psychology: theoretical overview, research guidelines, and a step-by-step tutorial using R software. **The Spanish Journal of Psychology**, v. 26, e21, 2023. DOI: 10.1017/SJP.2023.21.',
    link: 'https://doi.org/10.1017/SJP.2023.21',
  },
  rasoolimanesh2021: {
    names: ['Rasoolimanesh', 'Ringle', 'Sarstedt', 'Olya'], year: 2021,
    full: 'RASOOLIMANESH, S. Mostafa; RINGLE, Christian M.; SARSTEDT, Marko; OLYA, Hossein. The combined use of symmetric and asymmetric approaches: partial least squares-structural equation modeling and fuzzy-set qualitative comparative analysis. **International Journal of Contemporary Hospitality Management**, v. 33, n. 5, p. 1571-1592, 2021. DOI: 10.1108/IJCHM-10-2020-1164.',
    link: 'https://doi.org/10.1108/IJCHM-10-2020-1164',
  },
  yuan2000: {
    names: ['Yuan', 'Bentler'], year: 2000,
    full: 'YUAN, Ke-Hai; BENTLER, Peter M. Three likelihood-based methods for mean and covariance structure analysis with nonnormal missing data. **Sociological Methodology**, v. 30, n. 1, p. 165-200, 2000. DOI: 10.1111/0081-1750.00078.',
    link: 'https://doi.org/10.1111/0081-1750.00078',
  },
  rosseel2012: {
    names: ['Rosseel'], year: 2012,
    full: 'ROSSEEL, Yves. lavaan: an R package for structural equation modeling. **Journal of Statistical Software**, v. 48, n. 2, p. 1-36, 2012. DOI: 10.18637/jss.v048.i02.',
    link: 'https://doi.org/10.18637/jss.v048.i02',
  },
  cheung2002: {
    names: ['Cheung', 'Rensvold'], year: 2002,
    full: 'CHEUNG, Gordon W.; RENSVOLD, Roger B. Evaluating goodness-of-fit indexes for testing measurement invariance. **Structural Equation Modeling**, v. 9, n. 2, p. 233-255, 2002. DOI: 10.1207/S15328007SEM0902_5.',
    link: 'https://doi.org/10.1207/S15328007SEM0902_5',
  },
  chen2007: {
    names: ['Chen'], year: 2007,
    full: 'CHEN, Fang Fang. Sensitivity of goodness of fit indexes to lack of measurement invariance. **Structural Equation Modeling**, v. 14, n. 3, p. 464-504, 2007. DOI: 10.1080/10705510701301834.',
    link: 'https://doi.org/10.1080/10705510701301834',
  },
  satorra2001: {
    names: ['Satorra', 'Bentler'], year: 2001,
    full: 'SATORRA, Albert; BENTLER, Peter M. A scaled difference chi-square test statistic for moment structure analysis. **Psychometrika**, v. 66, n. 4, p. 507-514, 2001. DOI: 10.1007/BF02296192.',
    link: 'https://doi.org/10.1007/BF02296192',
  },
  marsh2004: {
    names: ['Marsh', 'Wen', 'Hau'], year: 2004,
    full: 'MARSH, Herbert W.; WEN, Zhonglin; HAU, Kit-Tai. Structural equation models of latent interactions: evaluation of alternative estimation strategies and indicator construction. **Psychological Methods**, v. 9, n. 3, p. 275-300, 2004. DOI: 10.1037/1082-989X.9.3.275.',
    link: 'https://doi.org/10.1037/1082-989X.9.3.275',
  },
  rosseel2024: {
    names: ['Rosseel', 'Loh'], year: 2024,
    full: 'ROSSEEL, Yves; LOH, Wen Wei. A structural after measurement approach to structural equation modeling. **Psychological Methods**, v. 29, n. 3, p. 561-588, 2024. DOI: 10.1037/met0000503.',
    link: 'https://doi.org/10.1037/met0000503',
  },
  bollen1996: {
    names: ['Bollen'], year: 1996,
    full: 'BOLLEN, Kenneth A. An alternative two stage least squares (2SLS) estimator for latent variable equations. **Psychometrika**, v. 61, n. 1, p. 109-121, 1996. DOI: 10.1007/BF02296961.',
    link: 'https://doi.org/10.1007/BF02296961',
  },
  bollen1992: {
    names: ['Bollen', 'Stine'], year: 1992,
    full: 'BOLLEN, Kenneth A.; STINE, Robert A. Bootstrapping goodness-of-fit measures in structural equation models. **Sociological Methods & Research**, v. 21, n. 2, p. 205-229, 1992. DOI: 10.1177/0049124192021002004.',
    link: 'https://doi.org/10.1177/0049124192021002004',
  },
  little1988: {
    names: ['Little'], year: 1988,
    full: 'LITTLE, Roderick J. A. A test of missing completely at random for multivariate data with missing values. **Journal of the American Statistical Association**, v. 83, n. 404, p. 1198-1202, 1988. DOI: 10.1080/01621459.1988.10478722.',
    link: 'https://doi.org/10.1080/01621459.1988.10478722',
  },
  leys2018: {
    names: ['Leys', 'Klein', 'Dominicy', 'Ley'], year: 2018,
    full: 'LEYS, Christophe; KLEIN, Olivier; DOMINICY, Yves; LEY, Christophe. Detecting multivariate outliers: use a robust variant of the Mahalanobis distance. **Journal of Experimental Social Psychology**, v. 74, p. 150-156, 2018. DOI: 10.1016/j.jesp.2017.09.011.',
    link: 'https://doi.org/10.1016/j.jesp.2017.09.011',
  },
  mardia1970: {
    names: ['Mardia'], year: 1970,
    full: 'MARDIA, K. V. Measures of multivariate skewness and kurtosis with applications. **Biometrika**, v. 57, n. 3, p. 519-530, 1970. DOI: 10.1093/biomet/57.3.519.',
    link: 'https://doi.org/10.1093/biomet/57.3.519',
  },
  dempster1977: {
    names: ['Dempster', 'Laird', 'Rubin'], year: 1977,
    full: 'DEMPSTER, A. P.; LAIRD, N. M.; RUBIN, D. B. Maximum likelihood from incomplete data via the EM algorithm. **Journal of the Royal Statistical Society: Series B**, v. 39, n. 1, p. 1-22, 1977. DOI: 10.1111/j.2517-6161.1977.tb01600.x.',
    link: 'https://doi.org/10.1111/j.2517-6161.1977.tb01600.x',
  },
  schafer2002: {
    names: ['Schafer', 'Graham'], year: 2002,
    full: 'SCHAFER, Joseph L.; GRAHAM, John W. Missing data: our view of the state of the art. **Psychological Methods**, v. 7, n. 2, p. 147-177, 2002. DOI: 10.1037/1082-989X.7.2.147.',
    link: 'https://doi.org/10.1037/1082-989X.7.2.147',
  },
  preacher2008: {
    names: ['Preacher', 'Hayes'], year: 2008,
    full: 'PREACHER, Kristopher J.; HAYES, Andrew F. Asymptotic and resampling strategies for assessing and comparing indirect effects in multiple mediator models. **Behavior Research Methods**, v. 40, n. 3, p. 879-891, 2008. DOI: 10.3758/BRM.40.3.879.',
    link: 'https://doi.org/10.3758/BRM.40.3.879',
  },
  hayes2007: {
    names: ['Hayes', 'Cai'], year: 2007,
    full: 'HAYES, Andrew F.; CAI, Li. Using heteroskedasticity-consistent standard error estimators in OLS regression: an introduction and software implementation. **Behavior Research Methods**, v. 39, n. 4, p. 709-722, 2007. DOI: 10.3758/BF03192961.',
    link: 'https://doi.org/10.3758/BF03192961',
  },
  breusch1979: {
    names: ['Breusch', 'Pagan'], year: 1979,
    full: 'BREUSCH, T. S.; PAGAN, A. R. A simple test for heteroscedasticity and random coefficient variation. **Econometrica**, v. 47, n. 5, p. 1287-1294, 1979. DOI: 10.2307/1911963.',
    link: 'https://doi.org/10.2307/1911963',
  },
  koenker1981: {
    names: ['Koenker'], year: 1981,
    full: 'KOENKER, Roger. A note on studentizing a test for heteroscedasticity. **Journal of Econometrics**, v. 17, n. 1, p. 107-112, 1981. DOI: 10.1016/0304-4076(81)90062-2.',
    link: 'https://doi.org/10.1016/0304-4076(81)90062-2',
  },
  shapiro1965: {
    names: ['Shapiro', 'Wilk'], year: 1965,
    full: 'SHAPIRO, S. S.; WILK, M. B. An analysis of variance test for normality (complete samples). **Biometrika**, v. 52, n. 3-4, p. 591-611, 1965. DOI: 10.1093/biomet/52.3-4.591.',
    link: 'https://doi.org/10.1093/biomet/52.3-4.591',
  },
  delacre2017: {
    names: ['Delacre', 'Lakens', 'Leys'], year: 2017,
    full: 'DELACRE, Marie; LAKENS, Daniël; LEYS, Christophe. Why psychologists should by default use Welch’s t-test instead of Student’s t-test. **International Review of Social Psychology**, v. 30, n. 1, p. 92-101, 2017. DOI: 10.5334/irsp.82.',
    link: 'https://doi.org/10.5334/irsp.82',
  },
  welch1951: {
    names: ['Welch'], year: 1951,
    full: 'WELCH, B. L.. On the comparison of several mean values: an alternative approach. **Biometrika**, v. 38, n. 3-4, p. 330-336, 1951. DOI: 10.1093/biomet/38.3-4.330.',
    link: 'https://doi.org/10.1093/biomet/38.3-4.330',
  },
  kruskal1952: {
    names: ['Kruskal', 'Wallis'], year: 1952,
    full: 'KRUSKAL, William H.; WALLIS, W. Allen. Use of ranks in one-criterion variance analysis. **Journal of the American Statistical Association**, v. 47, n. 260, p. 583-621, 1952. DOI: 10.1080/01621459.1952.10483441.',
    link: 'https://doi.org/10.1080/01621459.1952.10483441',
  },
  rouder2009: {
    names: ['Rouder', 'Speckman', 'Sun', 'Morey', 'Iverson'], year: 2009,
    full: 'ROUDER, Jeffrey N.; SPECKMAN, Paul L.; SUN, Dongchu; MOREY, Richard D.; IVERSON, Geoffrey. Bayesian t tests for accepting and rejecting the null hypothesis. **Psychonomic Bulletin & Review**, v. 16, n. 2, p. 225-237, 2009. DOI: 10.3758/PBR.16.2.225.',
    link: 'https://doi.org/10.3758/PBR.16.2.225',
  },
  rouder2012: {
    names: ['Rouder', 'Morey', 'Speckman', 'Province'], year: 2012,
    full: 'ROUDER, Jeffrey N.; MOREY, Richard D.; SPECKMAN, Paul L.; PROVINCE, Jordan M.. Default Bayes factors for ANOVA designs. **Journal of Mathematical Psychology**, v. 56, n. 5, p. 356-374, 2012. DOI: 10.1016/j.jmp.2012.08.001.',
    link: 'https://doi.org/10.1016/j.jmp.2012.08.001',
  },
  ly2016: {
    names: ['Ly', 'Verhagen', 'Wagenmakers'], year: 2016,
    full: 'LY, Alexander; VERHAGEN, Josine; WAGENMAKERS, Eric-Jan. Harold Jeffreys’s default Bayes factor hypothesis tests: explanation, extension, and application in psychology. **Journal of Mathematical Psychology**, v. 72, p. 19-32, 2016. DOI: 10.1016/j.jmp.2015.06.004.',
    link: 'https://doi.org/10.1016/j.jmp.2015.06.004',
  },
  kass1995: {
    names: ['Kass', 'Raftery'], year: 1995,
    full: 'KASS, Robert E.; RAFTERY, Adrian E.. Bayes factors. **Journal of the American Statistical Association**, v. 90, n. 430, p. 773-795, 1995. DOI: 10.1080/01621459.1995.10476572.',
    link: 'https://doi.org/10.1080/01621459.1995.10476572',
  },
  greenhouse1959: {
    names: ['Greenhouse', 'Geisser'], year: 1959,
    full: 'GREENHOUSE, Samuel W.; GEISSER, Seymour. On methods in the analysis of profile data. **Psychometrika**, v. 24, n. 2, p. 95-112, 1959. DOI: 10.1007/BF02289823.',
    link: 'https://doi.org/10.1007/BF02289823',
  },
  horn1965: {
    names: ['Horn'], year: 1965,
    full: 'HORN, John L.. A rationale and test for the number of factors in factor analysis. **Psychometrika**, v. 30, n. 2, p. 179-185, 1965. DOI: 10.1007/BF02289447.',
    link: 'https://doi.org/10.1007/BF02289447',
  },
  kaiser1974: {
    names: ['Kaiser'], year: 1974,
    full: 'KAISER, Henry F.. An index of factorial simplicity. **Psychometrika**, v. 39, n. 1, p. 31-36, 1974. DOI: 10.1007/BF02291575.',
    link: 'https://doi.org/10.1007/BF02291575',
  },
  fabrigar1999: {
    names: ['Fabrigar', 'Wegener', 'MacCallum', 'Strahan'], year: 1999,
    full: 'FABRIGAR, Leandre R.; WEGENER, Duane T.; MACCALLUM, Robert C.; STRAHAN, Erin J.. Evaluating the use of exploratory factor analysis in psychological research. **Psychological Methods**, v. 4, n. 3, p. 272-299, 1999. DOI: 10.1037/1082-989X.4.3.272.',
    link: 'https://doi.org/10.1037/1082-989X.4.3.272',
  },
  mcneish2018: {
    names: ['McNeish'], year: 2018,
    full: 'MCNEISH, Daniel. Thanks coefficient alpha, we’ll take it from here. **Psychological Methods**, v. 23, n. 3, p. 412-433, 2018. DOI: 10.1037/met0000144.',
    link: 'https://doi.org/10.1037/met0000144',
  },
  koo2016: {
    names: ['Koo', 'Li'], year: 2016,
    full: 'KOO, Terry K.; LI, Mae Y.. A guideline of selecting and reporting intraclass correlation coefficients for reliability research. **Journal of Chiropractic Medicine**, v. 15, n. 2, p. 155-163, 2016. DOI: 10.1016/j.jcm.2016.02.012.',
    link: 'https://doi.org/10.1016/j.jcm.2016.02.012',
  },
  landis1977: {
    names: ['Landis', 'Koch'], year: 1977,
    full: 'LANDIS, J. Richard; KOCH, Gary G.. The measurement of observer agreement for categorical data. **Biometrics**, v. 33, n. 1, p. 159-174, 1977. DOI: 10.2307/2529310.',
    link: 'https://doi.org/10.2307/2529310',
  },
  cohen1968: {
    names: ['Cohen'], year: 1968,
    full: 'COHEN, Jacob. Weighted kappa: nominal scale agreement provision for scaled disagreement or partial credit. **Psychological Bulletin**, v. 70, n. 4, p. 213-220, 1968. DOI: 10.1037/h0026256.',
    link: 'https://doi.org/10.1037/h0026256',
  },
  bland1986: {
    names: ['Bland', 'Altman'], year: 1986,
    full: 'BLAND, J. Martin; ALTMAN, Douglas G.. Statistical methods for assessing agreement between two methods of clinical measurement. **The Lancet**, v. 327, n. 8476, p. 307-310, 1986. DOI: 10.1016/S0140-6736(86)90837-8.',
    link: 'https://doi.org/10.1016/S0140-6736(86)90837-8',
  },
  inthout2014: {
    names: ['IntHout', 'Ioannidis', 'Borm'], year: 2014,
    full: 'INTHOUT, Joanna; IOANNIDIS, John P. A.; BORM, George F.. The Hartung-Knapp-Sidik-Jonkman method for random effects meta-analysis is straightforward and considerably outperforms the standard DerSimonian-Laird method. **BMC Medical Research Methodology**, v. 14, n. 1, art. 25, 2014. DOI: 10.1186/1471-2288-14-25.',
    link: 'https://doi.org/10.1186/1471-2288-14-25',
  },
  egger1997: {
    names: ['Egger', 'Smith', 'Schneider', 'Minder'], year: 1997,
    full: 'EGGER, Matthias; SMITH, George Davey; SCHNEIDER, Martin; MINDER, Christoph. Bias in meta-analysis detected by a simple, graphical test. **BMJ**, v. 315, n. 7109, p. 629-634, 1997. DOI: 10.1136/bmj.315.7109.629.',
    link: 'https://doi.org/10.1136/bmj.315.7109.629',
  },
  higgins2003: {
    names: ['Higgins', 'Thompson', 'Deeks', 'Altman'], year: 2003,
    full: 'HIGGINS, Julian P. T.; THOMPSON, Simon G.; DEEKS, Jonathan J.; ALTMAN, Douglas G.. Measuring inconsistency in meta-analyses. **BMJ**, v. 327, n. 7414, p. 557-560, 2003. DOI: 10.1136/bmj.327.7414.557.',
    link: 'https://doi.org/10.1136/bmj.327.7414.557',
  },
  delong1988: {
    names: ['DeLong', 'DeLong', 'Clarke-Pearson'], year: 1988,
    full: 'DELONG, Elizabeth R.; DELONG, David M.; CLARKE-PEARSON, Daniel L.. Comparing the areas under two or more correlated receiver operating characteristic curves: a nonparametric approach. **Biometrics**, v. 44, n. 3, p. 837-845, 1988. DOI: 10.2307/2531595.',
    link: 'https://doi.org/10.2307/2531595',
  },
  youden1950: {
    names: ['Youden'], year: 1950,
    full: 'YOUDEN, W. J.. Index for rating diagnostic tests. **Cancer**, v. 3, n. 1, p. 32-35, 1950. DOI: 10.1002/1097-0142(1950)3:1<32::AID-CNCR2820030106>3.0.CO;2-3.',
    link: 'https://doi.org/10.1002/1097-0142(1950)3:1%3C32::AID-CNCR2820030106%3E3.0.CO;2-3',
  },
  kaplan1958: {
    names: ['Kaplan', 'Meier'], year: 1958,
    full: 'KAPLAN, E. L.; MEIER, Paul. Nonparametric estimation from incomplete observations. **Journal of the American Statistical Association**, v. 53, n. 282, p. 457-481, 1958. DOI: 10.1080/01621459.1958.10501452.',
    link: 'https://doi.org/10.1080/01621459.1958.10501452',
  },
  cox1972: {
    names: ['Cox'], year: 1972,
    full: 'COX, D. R.. Regression models and life-tables. **Journal of the Royal Statistical Society: Series B**, v. 34, n. 2, p. 187-202, 1972. DOI: 10.1111/j.2517-6161.1972.tb00899.x.',
    link: 'https://doi.org/10.1111/j.2517-6161.1972.tb00899.x',
  },
  fisher1936: {
    names: ['Fisher'], year: 1936,
    full: 'FISHER, R. A.. The use of multiple measurements in taxonomic problems. **Annals of Eugenics**, v. 7, n. 2, p. 179-188, 1936. DOI: 10.1111/j.1469-1809.1936.tb02137.x.',
    link: 'https://doi.org/10.1111/j.1469-1809.1936.tb02137.x',
  },
  hotelling1936: {
    names: ['Hotelling'], year: 1936,
    full: 'HOTELLING, Harold. Relations between two sets of variates. **Biometrika**, v. 28, n. 3-4, p. 321-377, 1936. DOI: 10.1093/biomet/28.3-4.321.',
    link: 'https://doi.org/10.1093/biomet/28.3-4.321',
  },
  winters1960: {
    names: ['Winters'], year: 1960,
    full: 'WINTERS, Peter R.. Forecasting sales by exponentially weighted moving averages. **Management Science**, v. 6, n. 3, p. 324-342, 1960. DOI: 10.1287/mnsc.6.3.324.',
    link: 'https://doi.org/10.1287/mnsc.6.3.324',
  },
  sen1968: {
    names: ['Sen'], year: 1968,
    full: 'SEN, Pranab Kumar. Estimates of the regression coefficient based on Kendall’s tau. **Journal of the American Statistical Association**, v. 63, n. 324, p. 1379-1389, 1968. DOI: 10.1080/01621459.1968.10480934.',
    link: 'https://doi.org/10.1080/01621459.1968.10480934',
  },
  ljung1978: {
    names: ['Ljung', 'Box'], year: 1978,
    full: 'LJUNG, G. M.; BOX, G. E. P.. On a measure of lack of fit in time series models. **Biometrika**, v. 65, n. 2, p. 297-303, 1978. DOI: 10.1093/biomet/65.2.297.',
    link: 'https://doi.org/10.1093/biomet/65.2.297',
  },
  azen2003: {
    names: ['Azen', 'Budescu'], year: 2003,
    full: 'AZEN, Razia; BUDESCU, David V.. The dominance analysis approach for comparing predictors in multiple regression. **Psychological Methods**, v. 8, n. 2, p. 129-148, 2003. DOI: 10.1037/1082-989X.8.2.129.',
    link: 'https://doi.org/10.1037/1082-989X.8.2.129',
  },
  epskamp2018a: {
    names: ['Epskamp', 'Fried'], year: 2018,
    full: 'EPSKAMP, Sacha; FRIED, Eiko I. A tutorial on regularized partial correlation networks. **Psychological Methods**, v. 23, n. 4, p. 617-634, 2018. DOI: 10.1037/met0000167.',
    link: 'https://doi.org/10.1037/met0000167',
  },
  epskamp2018b: {
    names: ['Epskamp', 'Borsboom', 'Fried'], year: 2018,
    full: 'EPSKAMP, Sacha; BORSBOOM, Denny; FRIED, Eiko I. Estimating psychological networks and their accuracy: a tutorial paper. **Behavior Research Methods**, v. 50, n. 1, p. 195-212, 2018. DOI: 10.3758/s13428-017-0862-1.',
    link: 'https://doi.org/10.3758/s13428-017-0862-1',
  },
  christensen2021: {
    names: ['Christensen', 'Golino'], year: 2021,
    full: 'CHRISTENSEN, Alexander P.; GOLINO, Hudson. Estimating the stability of psychological dimensions via bootstrap exploratory graph analysis: a Monte Carlo simulation and tutorial. **Psych**, v. 3, n. 3, p. 479-500, 2021. DOI: 10.3390/psych3030032.',
    link: 'https://doi.org/10.3390/psych3030032',
  },
  golino2017: {
    names: ['Golino', 'Epskamp'], year: 2017,
    full: 'GOLINO, Hudson F.; EPSKAMP, Sacha. Exploratory graph analysis: a new approach for estimating the number of dimensions in psychological research. **PLOS ONE**, v. 12, n. 6, e0174035, 2017. DOI: 10.1371/journal.pone.0174035.',
    link: 'https://doi.org/10.1371/journal.pone.0174035',
  },
  vanborkulo2022: {
    names: ['van Borkulo', 'van Bork', 'Boschloo', 'Kossakowski', 'Tio', 'Schoevers', 'Borsboom', 'Waldorp'], year: 2023,
    full: 'VAN BORKULO, Claudia D. et al. Comparing network structures on three aspects: a permutation test. **Psychological Methods**, v. 28, n. 6, p. 1273-1285, 2023. DOI: 10.1037/met0000476.',
    link: 'https://doi.org/10.1037/met0000476',
  },
  haslbeck2018: {
    names: ['Haslbeck', 'Waldorp'], year: 2018,
    full: 'HASLBECK, Jonas M. B.; WALDORP, Lourens J. How well do network models predict observations? On the importance of predictability in network models. **Behavior Research Methods**, v. 50, n. 2, p. 853-861, 2018. DOI: 10.3758/s13428-017-0910-x.',
    link: 'https://doi.org/10.3758/s13428-017-0910-x',
  },
  vanborkulo2014: {
    names: ['van Borkulo', 'Borsboom', 'Epskamp', 'Blanken', 'Boschloo', 'Schoevers', 'Waldorp'], year: 2014,
    full: 'VAN BORKULO, Claudia D. et al. A new method for constructing networks from binary data. **Scientific Reports**, v. 4, 5918, 2014. DOI: 10.1038/srep05918.',
    link: 'https://doi.org/10.1038/srep05918',
  },
  pons2006: {
    names: ['Pons', 'Latapy'], year: 2006,
    full: 'PONS, Pascal; LATAPY, Matthieu. Computing communities in large networks using random walks. **Journal of Graph Algorithms and Applications**, v. 10, n. 2, p. 191-218, 2006. DOI: 10.7155/jgaa.00124.',
    link: 'https://doi.org/10.7155/jgaa.00124',
  },
  robinaugh2016: {
    names: ['Robinaugh', 'Millner', 'McNally'], year: 2016,
    full: 'ROBINAUGH, Donald J.; MILLNER, Alexander J.; McNALLY, Richard J. Identifying highly influential nodes in the complicated grief network. **Journal of Abnormal Psychology**, v. 125, n. 6, p. 747-757, 2016. DOI: 10.1037/abn0000181.',
    link: 'https://doi.org/10.1037/abn0000181',
  },
  bringmann2019: {
    names: ['Bringmann', 'Elmer', 'Epskamp', 'Krause', 'Schoch', 'Wichers', 'Wigman', 'Snippe'], year: 2019,
    full: 'BRINGMANN, Laura F. et al. What do centrality measures measure in psychological networks? **Journal of Abnormal Psychology**, v. 128, n. 8, p. 892-903, 2019. DOI: 10.1037/abn0000446.',
    link: 'https://doi.org/10.1037/abn0000446',
  },
  muthen2002: {
    names: ['Muthén', 'Muthén'], year: 2002,
    full: 'MUTHÉN, Linda K.; MUTHÉN, Bengt O. How to use a Monte Carlo study to decide on sample size and determine power. **Structural Equation Modeling**, v. 9, n. 4, p. 599-620, 2002. DOI: 10.1207/S15328007SEM0904_8.',
    link: 'https://doi.org/10.1207/S15328007SEM0904_8',
  },
  hoenig2001: {
    names: ['Hoenig', 'Heisey'], year: 2001,
    full: 'HOENIG, John M.; HEISEY, Dennis M. The abuse of power: the pervasive fallacy of power calculations for data analysis. **The American Statistician**, v. 55, n. 1, p. 19-24, 2001. DOI: 10.1198/000313001300339897.',
    link: 'https://doi.org/10.1198/000313001300339897',
  },
  maas2005: {
    names: ['Maas', 'Hox'], year: 2005,
    full: 'MAAS, Cora J. M.; HOX, Joop J. Sufficient sample sizes for multilevel modeling. **Methodology**, v. 1, n. 3, p. 86-92, 2005. DOI: 10.1027/1614-2241.1.3.86.',
    link: 'https://doi.org/10.1027/1614-2241.1.3.86',
  },
  enders2007: {
    names: ['Enders', 'Tofighi'], year: 2007,
    full: 'ENDERS, Craig K.; TOFIGHI, Davood. Centering predictor variables in cross-sectional multilevel models: a new look at an old issue. **Psychological Methods**, v. 12, n. 2, p. 121-138, 2007. DOI: 10.1037/1082-989X.12.2.121.',
    link: 'https://doi.org/10.1037/1082-989X.12.2.121',
  },
  nakagawa2013: {
    names: ['Nakagawa', 'Schielzeth'], year: 2013,
    full: 'NAKAGAWA, Shinichi; SCHIELZETH, Holger. A general and simple method for obtaining R² from generalized linear mixed-effects models. **Methods in Ecology and Evolution**, v. 4, n. 2, p. 133-142, 2013. DOI: 10.1111/j.2041-210x.2012.00261.x.',
    link: 'https://doi.org/10.1111/j.2041-210x.2012.00261.x',
  },
  kuznetsova2017: {
    names: ['Kuznetsova', 'Brockhoff', 'Christensen'], year: 2017,
    full: 'KUZNETSOVA, Alexandra; BROCKHOFF, Per B.; CHRISTENSEN, Rune H. B. lmerTest package: tests in linear mixed effects models. **Journal of Statistical Software**, v. 82, n. 13, 2017. DOI: 10.18637/jss.v082.i13.',
    link: 'https://doi.org/10.18637/jss.v082.i13',
  },
  kenny2015: {
    names: ['Kenny', 'Kaniskan', 'McCoach'], year: 2015,
    full: 'KENNY, David A.; KANISKAN, Burcu; MCCOACH, D. Betsy. The performance of RMSEA in models with small degrees of freedom. **Sociological Methods & Research**, v. 44, n. 3, p. 486-507, 2015. DOI: 10.1177/0049124114543236.',
    link: 'https://doi.org/10.1177/0049124114543236',
  },
  hamaker2015: {
    names: ['Hamaker', 'Kuiper', 'Grasman'], year: 2015,
    full: 'HAMAKER, Ellen L.; KUIPER, Rebecca M.; GRASMAN, Raoul P. P. P. A critique of the cross-lagged panel model. **Psychological Methods**, v. 20, n. 1, p. 102-116, 2015. DOI: 10.1037/a0038889.',
    link: 'https://doi.org/10.1037/a0038889',
  },
  curran2010: {
    names: ['Curran', 'Obeidat', 'Losardo'], year: 2010,
    full: 'CURRAN, Patrick J.; OBEIDAT, Khawla; LOSARDO, Diane. Twelve frequently asked questions about growth curve modeling. **Journal of Cognition and Development**, v. 11, n. 2, p. 121-136, 2010. DOI: 10.1080/15248371003699969.',
    link: 'https://doi.org/10.1080/15248371003699969',
  },
  orth2024: {
    names: ['Orth', 'Meier', 'Bühler', 'Dapp', 'Krauss', 'Messerli', 'Robins'], year: 2024,
    full: 'ORTH, Ulrich; MEIER, Laurenz L.; BÜHLER, Janina Larissa; DAPP, Laura C.; KRAUSS, Samantha; MESSERLI, Denise; ROBINS, Richard W. Effect size guidelines for cross-lagged effects. **Psychological Methods**, v. 29, n. 2, p. 421-433, 2024. DOI: 10.1037/met0000499.',
    link: 'https://doi.org/10.1037/met0000499',
  },
  putnick2016: {
    names: ['Putnick', 'Bornstein'], year: 2016,
    full: 'PUTNICK, Diane L.; BORNSTEIN, Marc H. Measurement invariance conventions and reporting: the state of the art and future directions for psychological research. **Developmental Review**, v. 41, p. 71-90, 2016. DOI: 10.1016/j.dr.2016.06.004.',
    link: 'https://doi.org/10.1016/j.dr.2016.06.004',
  },
  austin2009: {
    names: ['Austin'], year: 2009,
    full: 'AUSTIN, Peter C. Balance diagnostics for comparing the distribution of baseline covariates between treatment groups in propensity-score matched samples. **Statistics in Medicine**, v. 28, n. 25, p. 3083-3107, 2009. DOI: 10.1002/sim.3697.',
    link: 'https://doi.org/10.1002/sim.3697',
  },
  austin2011: {
    names: ['Austin'], year: 2011,
    full: 'AUSTIN, Peter C. Optimal caliper widths for propensity-score matching when estimating differences in means and differences in proportions in observational studies. **Pharmaceutical Statistics**, v. 10, n. 2, p. 150-161, 2011. DOI: 10.1002/pst.433.',
    link: 'https://doi.org/10.1002/pst.433',
  },
  cinelli2020: {
    names: ['Cinelli', 'Hazlett'], year: 2020,
    full: 'CINELLI, Carlos; HAZLETT, Chad. Making sense of sensitivity: extending omitted variable bias. **Journal of the Royal Statistical Society: Series B (Statistical Methodology)**, v. 82, n. 1, p. 39-67, 2020. DOI: 10.1111/rssb.12348.',
    link: 'https://doi.org/10.1111/rssb.12348',
  },
  ho2011: {
    names: ['Ho', 'Imai', 'King', 'Stuart'], year: 2011,
    full: 'HO, Daniel E.; IMAI, Kosuke; KING, Gary; STUART, Elizabeth A. MatchIt: nonparametric preprocessing for parametric causal inference. **Journal of Statistical Software**, v. 42, n. 8, 2011. DOI: 10.18637/jss.v042.i08.',
    link: 'https://doi.org/10.18637/jss.v042.i08',
  },
  angrist2009: {
    names: ['Angrist', 'Pischke'], year: 2009,
    full: 'ANGRIST, Joshua D.; PISCHKE, Jörn-Steffen. **Mostly harmless econometrics**: an empiricist’s companion. Princeton: Princeton University Press, 2009. DOI: 10.1515/9781400829828.',
    link: 'https://doi.org/10.1515/9781400829828',
  },
  bertrand2004: {
    names: ['Bertrand', 'Duflo', 'Mullainathan'], year: 2004,
    full: 'BERTRAND, Marianne; DUFLO, Esther; MULLAINATHAN, Sendhil. How much should we trust differences-in-differences estimates? **The Quarterly Journal of Economics**, v. 119, n. 1, p. 249-275, 2004. DOI: 10.1162/003355304772839588.',
    link: 'https://doi.org/10.1162/003355304772839588',
  },
  nylund2007: {
    names: ['Nylund', 'Asparouhov', 'Muthén'], year: 2007,
    full: 'NYLUND, Karen L.; ASPAROUHOV, Tihomir; MUTHÉN, Bengt O. Deciding on the number of classes in latent class analysis and growth mixture modeling: a Monte Carlo simulation study. **Structural Equation Modeling: A Multidisciplinary Journal**, v. 14, n. 4, p. 535-569, 2007. DOI: 10.1080/10705510701575396.',
    link: 'https://doi.org/10.1080/10705510701575396',
  },
  linzer2011: {
    names: ['Linzer', 'Lewis'], year: 2011,
    full: 'LINZER, Drew A.; LEWIS, Jeffrey B. poLCA: an R package for polytomous variable latent class analysis. **Journal of Statistical Software**, v. 42, n. 10, 2011. DOI: 10.18637/jss.v042.i10.',
    link: 'https://doi.org/10.18637/jss.v042.i10',
  },
  scrucca2016: {
    names: ['Scrucca', 'Fop', 'Murphy', 'Raftery'], year: 2016,
    full: 'SCRUCCA, Luca; FOP, Michael; MURPHY, T. Brendan; RAFTERY, Adrian E. mclust 5: clustering, classification and density estimation using Gaussian finite mixture models. **The R Journal**, v. 8, n. 1, p. 289, 2016. DOI: 10.32614/RJ-2016-021.',
    link: 'https://doi.org/10.32614/RJ-2016-021',
  },
  samejima1969: {
    names: ['Samejima'], year: 1969,
    full: 'SAMEJIMA, Fumiko. Estimation of latent ability using a response pattern of graded scores. **Psychometrika**, v. 34, supl. 1, p. 1-97, 1969. DOI: 10.1007/BF03372160.',
    link: 'https://doi.org/10.1007/BF03372160',
  },
  rizopoulos2006: {
    names: ['Rizopoulos'], year: 2006,
    full: 'RIZOPOULOS, Dimitris. ltm: an R package for latent variable modeling and item response theory analyses. **Journal of Statistical Software**, v. 17, n. 5, 2006. DOI: 10.18637/jss.v017.i05.',
    link: 'https://doi.org/10.18637/jss.v017.i05',
  },
  baker2001: {
    names: ['Baker'], year: 2001,
    full: 'BAKER, Frank B. **The basics of item response theory**. 2. ed. [S. l.]: ERIC Clearinghouse on Assessment and Evaluation, 2001.',
  },
  nye2011: {
    names: ['Nye', 'Drasgow'], year: 2011,
    full: 'NYE, Christopher D.; DRASGOW, Fritz. Effect size indices for analyses of measurement equivalence: understanding the practical importance of differences between groups. **Journal of Applied Psychology**, v. 96, n. 5, p. 966-980, 2011. DOI: 10.1037/a0022955.',
    link: 'https://doi.org/10.1037/a0022955',
  },
  swaminathan1990: {
    names: ['Swaminathan', 'Rogers'], year: 1990,
    full: 'SWAMINATHAN, Hariharan; ROGERS, H. Jane. Detecting differential item functioning using logistic regression procedures. **Journal of Educational Measurement**, v. 27, n. 4, p. 361-370, 1990. DOI: 10.1111/j.1745-3984.1990.tb00754.x.',
    link: 'https://doi.org/10.1111/j.1745-3984.1990.tb00754.x',
  },
  jodoin2001: {
    names: ['Jodoin', 'Gierl'], year: 2001,
    full: 'JODOIN, Michael G.; GIERL, Mark J. Evaluating type I error and power rates using an effect size measure with the logistic regression procedure for DIF detection. **Applied Measurement in Education**, v. 14, n. 4, p. 329-349, 2001. DOI: 10.1207/S15324818AME1404_2.',
    link: 'https://doi.org/10.1207/S15324818AME1404_2',
  },
  asparouhov2014: {
    names: ['Asparouhov', 'Muthén'], year: 2014,
    full: 'ASPAROUHOV, Tihomir; MUTHÉN, Bengt. Multiple-group factor analysis alignment. **Structural Equation Modeling: A Multidisciplinary Journal**, v. 21, n. 4, p. 495-508, 2014. DOI: 10.1080/10705511.2014.919210.',
    link: 'https://doi.org/10.1080/10705511.2014.919210',
  },
  vanbrabant2015: {
    names: ['Vanbrabant', 'Van de Schoot', 'Rosseel'], year: 2015,
    full: 'VANBRABANT, Leonard; VAN DE SCHOOT, Rens; ROSSEEL, Yves. Constrained statistical inference: sample-size tables for ANOVA and regression. **Frontiers in Psychology**, v. 5, 1565, 2015. DOI: 10.3389/fpsyg.2014.01565.',
    link: 'https://doi.org/10.3389/fpsyg.2014.01565',
  },
  edwards1993: {
    names: ['Edwards', 'Parry'], year: 1993,
    full: 'EDWARDS, Jeffrey R.; PARRY, Mark E. On the use of polynomial regression equations as an alternative to difference scores in organizational research. **Academy of Management Journal**, v. 36, n. 6, p. 1577-1613, 1993. DOI: 10.2307/256822.',
    link: 'https://doi.org/10.2307/256822',
  },
  shanock2010: {
    names: ['Shanock', 'Baran', 'Gentry', 'Pattison', 'Heggestad'], year: 2010,
    full: 'SHANOCK, Linda Rhoades; BARAN, Benjamin E.; GENTRY, William A.; PATTISON, Stacy Clever; HEGGESTAD, Eric D. Polynomial regression with response surface analysis: a powerful approach for examining moderation and overcoming limitations of difference scores. **Journal of Business and Psychology**, v. 25, n. 4, p. 543-554, 2010. DOI: 10.1007/s10869-010-9183-4.',
    link: 'https://doi.org/10.1007/s10869-010-9183-4',
  },
  schonbrodt2018: {
    names: ['Schönbrodt', 'Humberg', 'Nestler'], year: 2018,
    full: 'SCHÖNBRODT, Felix D.; HUMBERG, Sarah; NESTLER, Steffen. Testing similarity effects with dyadic response surface analysis. **European Journal of Personality**, v. 32, n. 6, p. 627-641, 2018. DOI: 10.1002/per.2169.',
    link: 'https://doi.org/10.1002/per.2169',
  },
  cook2005: {
    names: ['Cook', 'Kenny'], year: 2005,
    full: 'COOK, William L.; KENNY, David A. The actor-partner interdependence model: a model of bidirectional effects in developmental studies. **International Journal of Behavioral Development**, v. 29, n. 2, p. 101-109, 2005. DOI: 10.1080/01650250444000405.',
    link: 'https://doi.org/10.1080/01650250444000405',
  },
  shipley2009: {
    names: ['Shipley'], year: 2009,
    full: 'SHIPLEY, Bill. Confirmatory path analysis in a generalized multilevel context. **Ecology**, v. 90, n. 2, p. 363-368, 2009. DOI: 10.1890/08-1034.1.',
    link: 'https://doi.org/10.1890/08-1034.1',
  },
  raftery1995: {
    names: ['Raftery'], year: 1995,
    full: 'RAFTERY, Adrian E. Bayesian model selection in social research. **Sociological Methodology**, v. 25, p. 111-163, 1995. DOI: 10.2307/271063.',
    link: 'https://doi.org/10.2307/271063',
  },
  lee1990: {
    names: ['Lee', 'Hershberger'], year: 1990,
    full: 'LEE, Soonmook; HERSHBERGER, Scott. A simple rule for generating equivalent models in covariance structure modeling. **Multivariate Behavioral Research**, v. 25, n. 3, p. 313-334, 1990. DOI: 10.1207/s15327906mbr2503_4.',
    link: 'https://doi.org/10.1207/s15327906mbr2503_4',
  },
  maccallum1992: {
    names: ['MacCallum', 'Roznowski', 'Necowitz'], year: 1992,
    full: 'MACCALLUM, Robert C.; ROZNOWSKI, Mary; NECOWITZ, Lawrence B. Model modifications in covariance structure analysis: the problem of capitalization on chance. **Psychological Bulletin**, v. 111, n. 3, p. 490-504, 1992. DOI: 10.1037/0033-2909.111.3.490.',
    link: 'https://doi.org/10.1037/0033-2909.111.3.490',
  },
  jacobucci2016: {
    names: ['Jacobucci', 'Grimm', 'McArdle'], year: 2016,
    full: 'JACOBUCCI, Ross; GRIMM, Kevin J.; MCARDLE, John J. Regularized structural equation modeling. **Structural Equation Modeling: A Multidisciplinary Journal**, v. 23, n. 4, p. 555-566, 2016. DOI: 10.1080/10705511.2016.1154793.',
    link: 'https://doi.org/10.1080/10705511.2016.1154793',
  },
  zou2006: {
    names: ['Zou'], year: 2006,
    full: 'ZOU, Hui. The adaptive lasso and its oracle properties. **Journal of the American Statistical Association**, v. 101, n. 476, p. 1418-1429, 2006. DOI: 10.1198/016214506000000735.',
    link: 'https://doi.org/10.1198/016214506000000735',
  },
  cook1977: {
    names: ['Cook'], year: 1977,
    full: 'COOK, R. Dennis. Detection of influential observation in linear regression. **Technometrics**, v. 19, n. 1, p. 15-18, 1977. DOI: 10.1080/00401706.1977.10489493.',
    link: 'https://doi.org/10.1080/00401706.1977.10489493',
  },
  nagelkerke1991: {
    names: ['Nagelkerke'], year: 1991,
    full: 'NAGELKERKE, N. J. D. A note on a general definition of the coefficient of determination. **Biometrika**, v. 78, n. 3, p. 691-692, 1991. DOI: 10.1093/biomet/78.3.691.',
    link: 'https://doi.org/10.1093/biomet/78.3.691',
  },
  hosmer2013: {
    names: ['Hosmer', 'Lemeshow', 'Sturdivant'], year: 2013,
    full: 'HOSMER, David W.; LEMESHOW, Stanley; STURDIVANT, Rodney X. **Applied logistic regression**. 3. ed. Hoboken: Wiley, 2013. DOI: 10.1002/9781118548387.',
    link: 'https://doi.org/10.1002/9781118548387',
  },
  cameron2013: {
    names: ['Cameron', 'Trivedi'], year: 2013,
    full: 'CAMERON, A. Colin; TRIVEDI, Pravin K. **Regression analysis of count data**. 2. ed. Cambridge: Cambridge University Press, 2013. DOI: 10.1017/CBO9781139013567.',
    link: 'https://doi.org/10.1017/CBO9781139013567',
  },
  lamberti2016: {
    names: ['Lamberti', 'Aluja', 'Sanchez'], year: 2016,
    full: 'LAMBERTI, Giuseppe; ALUJA, Tomàs Banet; SANCHEZ, Gaston. The Pathmox approach for PLS path modeling segmentation. **Applied Stochastic Models in Business and Industry**, v. 32, n. 4, p. 453-468, 2016. DOI: 10.1002/asmb.2168.',
    link: 'https://doi.org/10.1002/asmb.2168',
  },
  espositovinzi2008: {
    names: ['Esposito Vinzi', 'Trinchera', 'Squillacciotti', 'Tenenhaus'], year: 2008,
    full: 'ESPOSITO VINZI, Vincenzo; TRINCHERA, Laura; SQUILLACCIOTTI, Silvia; TENENHAUS, Michel. REBUS-PLS: a response-based procedure for detecting unit segments in PLS path modelling. **Applied Stochastic Models in Business and Industry**, v. 24, n. 5, p. 439-458, 2008. DOI: 10.1002/asmb.728.',
    link: 'https://doi.org/10.1002/asmb.728',
  },
  schuberth2018ord: {
    names: ['Schuberth', 'Henseler', 'Dijkstra'], year: 2018,
    full: 'SCHUBERTH, Florian; HENSELER, Jörg; DIJKSTRA, Theo K. Partial least squares path modeling using ordinal categorical indicators. **Quality & Quantity**, v. 52, n. 1, p. 9-35, 2018. DOI: 10.1007/s11135-016-0401-7.',
    link: 'https://doi.org/10.1007/s11135-016-0401-7',
  },
  schamberger2020: {
    names: ['Schamberger', 'Schuberth', 'Henseler', 'Dijkstra'], year: 2020,
    full: 'SCHAMBERGER, Tamara; SCHUBERTH, Florian; HENSELER, Jörg; DIJKSTRA, Theo K. Robust partial least squares path modeling. **Behaviormetrika**, v. 47, n. 1, p. 307-334, 2020. DOI: 10.1007/s41237-019-00088-2.',
    link: 'https://doi.org/10.1007/s41237-019-00088-2',
  },
  hwang2004: {
    names: ['Hwang', 'Takane'], year: 2004,
    full: 'HWANG, Heungsun; TAKANE, Yoshio. Generalized structured component analysis. **Psychometrika**, v. 69, n. 1, p. 81-99, 2004. DOI: 10.1007/BF02295841.',
    link: 'https://doi.org/10.1007/BF02295841',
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
