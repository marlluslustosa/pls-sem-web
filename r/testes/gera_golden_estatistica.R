# Estatística geral: comparações, correlações, tabelas cruzadas e concordância.
# Base do R, car, BayesFactor, psych, ppcor e irr; blocos de tamanhos diferentes, empates e ausentes.
# Uso: RREF=<biblioteca com BayesFactor e irr> Rscript r/testes/gera_golden_estatistica.R (na raiz do repositório)
if (nzchar(Sys.getenv("RREF"))) .libPaths(c(Sys.getenv("RREF"), .libPaths()))
suppressMessages({library(jsonlite); library(BayesFactor)})
options(contrasts = c("contr.treatment", "contr.poly"))
a <- fromJSON("frontend/public/examples/corp_rep_data.json")$columns
d <- as.data.frame(setNames(a$values, a$name)); d[d == -99] <- NA
d <- d[c("cusa", "cusl_1", "cusl_2", "comp_1", "comp_2", "comp_3", "like_1", "serviceprovider", "servicetype")][1:180, ]
bf <- function(x) as.numeric(extractBF(x)$bf)
tt <- function(p) unname(c(p$statistic, p$parameter, p$p.value, p$conf.int))
s <- list(data = lapply(d, identity))
x <- na.omit(d[c("cusa", "servicetype")]); u <- split(x$cusa, x$servicetype)
s$two <- list(t = tt(t.test(u[[1]], u[[2]])), w = unname(unlist(wilcox.test(u[[1]], u[[2]], exact = FALSE)[c("statistic", "p.value")])), bf = bf(ttestBF(u[[1]], u[[2]])), levene = unlist(car::leveneTest(cusa ~ factor(servicetype), x)[1, 2:3]))
x <- na.omit(d[c("cusa", "serviceprovider")]); x$g <- factor(x$serviceprovider)
o <- oneway.test(cusa ~ g, x); f <- anova(lm(cusa ~ g, x)); k <- kruskal.test(cusa ~ g, x)
s$many <- list(welch = unname(c(o$statistic, o$parameter, o$p.value)), f = c(f[1, 4], f[1, 5]), kw = unname(c(k$statistic, k$p.value)), bf = bf(anovaBF(cusa ~ g, x, progress = FALSE)), eta = f[1, 2] / sum(f[, 2]),
  levene = unlist(car::leveneTest(cusa ~ g, x)[1, 2:3]), pares = unname(sapply(combn(levels(x$g), 2, simplify = FALSE), function(p) t.test(x$cusa[x$g == p[2]], x$cusa[x$g == p[1]])$p.value)))
x <- na.omit(d[c("cusa", "serviceprovider", "servicetype", "comp_1")]); x$g <- factor(x$serviceprovider); x$h <- factor(x$servicetype)
m <- lm(cusa ~ g * h + comp_1, x); q <- as.data.frame(car::Anova(m, type = 2))
s$ancova <- list(f = q[c("g", "h", "comp_1", "g:h"), "F value"], p = q[c("g", "h", "comp_1", "g:h"), "Pr(>F)"], r2 = summary(m)$r.squared)
m <- lm(cusa ~ g + comp_1, x); s$adj <- unname(predict(m, data.frame(g = levels(x$g), comp_1 = mean(x$comp_1))))
x <- na.omit(d[c("cusa", "cusl_1", "like_1", "serviceprovider")])
s$manova <- unname(summary(manova(as.matrix(x[1:3]) ~ factor(x$serviceprovider)))$stats[1, c("Pillai", "approx F", "num Df", "den Df", "Pr(>F)")])
x <- na.omit(d[c("comp_1", "comp_2", "comp_3", "servicetype")]); x$servicetype <- factor(x$servicetype)
id <- data.frame(t = factor(1:3))
w <- summary(car::Anova(lm(cbind(comp_1, comp_2, comp_3) ~ servicetype, x), idata = id, idesign = ~t, type = 2), multivariate = FALSE)
s$repeated <- list(uni = unname(w$univariate.tests[2:4, c("F value", "Pr(>F)")]), gg = unname(w$pval.adjustments[, 1:2]))
y <- as.matrix(x[1:3]); w1 <- summary(car::Anova(lm(y ~ 1), idata = id, idesign = ~t, type = 3), multivariate = FALSE); fr <- friedman.test(y)
s$single <- list(f = unname(w1$univariate.tests[2, c("F value", "Pr(>F)")]), gg = unname(w1$pval.adjustments[1, 1:2]), friedman = unname(c(fr$statistic, fr$p.value)))
v <- wilcox.test(x$comp_2, x$comp_1, paired = TRUE, exact = FALSE)
s$paired <- list(t = tt(t.test(x$comp_2, x$comp_1, paired = TRUE)), w = unname(c(v$statistic, v$p.value)), bf = bf(ttestBF(x$comp_2, x$comp_1, paired = TRUE)))
cr <- function(m) { k <- cor.test(d$cusa, d$comp_1, method = m, exact = FALSE); c(k$estimate, k$p.value) }
x <- na.omit(d[c("cusa", "comp_1", "like_1", "cusl_1")])
s$cor <- list(pearson = unname(c(cr("pearson"), cor.test(d$cusa, d$comp_1)$conf.int)), spearman = unname(cr("spearman")), kendall = unname(cr("kendall")), bf = bf(correlationBF(d$cusa[!is.na(d$cusa) & !is.na(d$comp_1)], d$comp_1[!is.na(d$cusa) & !is.na(d$comp_1)])),
  partial = unlist(ppcor::pcor.test(x$cusa, x$comp_1, x[3:4])[1:2]), partialS = unlist(ppcor::pcor.test(x$cusa, x$comp_1, x[3:4], method = "spearman")[1:2]))
tb <- table(d$serviceprovider, d$servicetype); q <- chisq.test(tb, correct = FALSE)
set.seed(1); hi <- factor(d$cusa > 5); t2 <- table(d$servicetype, hi); t3 <- table(d$cusa, d$serviceprovider)
s$cross <- list(chi = unname(c(q$statistic, q$p.value)), res = matrix(q$stdres, nrow(tb)), fisher = fisher.test(t2)$p.value, sim = suppressWarnings(chisq.test(t3, simulate.p.value = TRUE, B = 200000)$p.value), v = unname(sqrt(q$statistic / sum(tb))), t2 = matrix(t2, 2))
x <- na.omit(d[c("comp_1", "comp_2", "comp_3")]); i <- suppressWarnings(psych::ICC(x, lmer = FALSE)$results)
s$icc <- list(value = i$ICC, low = i$`lower bound`, high = i$`upper bound`, f = i$F, p = i$p)
kp <- psych::cohen.kappa(x[1:2]); kf <- irr::kappam.fleiss(x); z <- irr::kappa2(x[1:2], "squared"); z1 <- irr::kappa2(x[1:2])
s$kappa <- list(plain = unname(kp$confid[1, ]), weighted = unname(kp$confid[2, ]), fleiss = c(kf$value, kf$statistic), stat = c(z1$statistic, z$statistic))
write_json(s, "frontend/tests/golden/_estatistica.json", digits = 15, auto_unbox = TRUE, na = "null"); str(s[-1])
