# Fatorial, confiabilidade, meta-análise, ROC, sobrevivência, séries, discriminante, canônica, importância e poder.
# Uso: RREF=<biblioteca com pROC e relaimpo> Rscript r/testes/gera_golden_estatistica2.R (na raiz do repositório)
if (nzchar(Sys.getenv("RREF"))) .libPaths(c(Sys.getenv("RREF"), .libPaths()))
suppressMessages({library(jsonlite); library(psych); library(metafor); library(survival); library(MASS)})
a <- fromJSON("frontend/public/examples/corp_rep_data.json")$columns
d <- as.data.frame(setNames(a$values, a$name)); d[d == -99] <- NA
itens <- c(paste0("qual_", 1:6), paste0("csor_", 1:5), paste0("attr_", 1:3)); x <- na.omit(d[itens])
u <- function(v) unname(unlist(v))
s <- list(fa = list(data = lapply(d[itens], identity)))
R <- cor(x); k <- KMO(R); b <- cortest.bartlett(R, nrow(x))
par <- function(m, f) { l <- unclass(m$loadings); attributes(l) <- list(dim = dim(l)); l }
f3 <- fa(R, 3, n.obs = nrow(x), rotate = "none", fm = "minres")
ob <- GPArotation::oblimin(unclass(f3$loadings), eps = 1e-9, maxit = 10000)
s$fa <- c(s$fa, list(kmo = k$MSA, msa = u(k$MSAi), bart = u(b[c("chisq", "df", "p.value")]), eigen = eigen(R)$values, h = u(f3$communality), rmsr = f3$rms,
  varimax = matrix(unclass(varimax(unclass(f3$loadings), eps = 1e-12)$loadings), ncol = 3), oblimin = matrix(unclass(ob$loadings), ncol = 3), phi = unname(ob$Phi)))
q <- x[paste0("qual_", 1:6)]; al <- psych::alpha(q, check.keys = FALSE); lav <- lavaan::cfa(paste("f =~", paste(names(q), collapse = "+")), q, std.lv = TRUE)
e <- lavaan::lavInspect(lav, "est"); fe <- psych::alpha.ci(al$total$raw_alpha, nrow(q), 6)
s$rel <- list(alpha = u(al$total[c("raw_alpha", "std.alpha")]), ci = u(al$feldt[c("lower.ci", "upper.ci")]), rest = u(al$item.stats$r.drop), drop = u(al$alpha.drop$raw_alpha), omega = sum(e$lambda)^2 / (sum(e$lambda)^2 + sum(diag(e$theta))))
g <- metadat::dat.bcg; g <- escalc("RR", ai = tpos, bi = tneg, ci = cpos, di = cneg, data = g); g$se <- sqrt(g$vi)
mt <- function(y, v) { m <- rma(y, v, method = "REML", test = "knha", control = list(threshold = 1e-12, maxiter = 1000)); f <- rma(y, v, method = "FE"); p <- predict(m); l <- leave1out(m)
  eg <- summary(lm(I(y / sqrt(v)) ~ I(1 / sqrt(v))))$coefficients[1, c(1, 3, 4)]
  list(y = as.numeric(y), v = as.numeric(v), random = c(m$beta, m$se, m$ci.lb, m$ci.ub, m$pval), fixed = c(f$beta, f$se, f$ci.lb, f$ci.ub, f$pval), pi = c(p$pi.lb, p$pi.ub), q = c(m$QE, m$QEp), tau2 = m$tau2, i2 = m$I2 / 100, egger = unname(eg), loo = unname(l$estimate)) }
s$meta <- mt(g$yi, g$vi); z <- metadat::dat.molloy2014; z <- escalc("ZCOR", ri = ri, ni = ni, data = z); s$metar <- c(mt(z$yi, z$vi), list(r = z$ri, n = z$ni))
data(aSAH, package = "pROC"); r1 <- pROC::roc(aSAH$outcome, aSAH$s100b, quiet = TRUE, direction = "<"); r2 <- pROC::roc(aSAH$outcome, aSAH$ndka, quiet = TRUE, direction = "<")
s$roc <- list(out = as.integer(aSAH$outcome) - 1L, a = aSAH$s100b, b = aSAH$ndka, auc = c(as.numeric(pROC::ci.auc(r1)), as.numeric(pROC::ci.auc(r2))), best = u(pROC::coords(r1, "best", ret = c("threshold", "sensitivity", "specificity", "ppv", "npv"))[1, ]), diff = pROC::roc.test(r1, r2)$p.value)
l <- na.omit(lung[c("time", "status", "sex", "age", "ph.ecog")]); km <- survfit(Surv(time, status) ~ sex, l); lr <- survdiff(Surv(time, status) ~ sex, l)
cx <- coxph(Surv(time, status) ~ factor(sex) + age + ph.ecog, l); sc <- summary(cx)
s$surv <- list(data = lapply(l, as.numeric), med = unname(summary(km)$table[, c("median", "0.95LCL", "0.95UCL")]), s = summary(km, times = 300)$surv, lo = summary(km, times = 300)$lower, lr = c(lr$chisq, pchisq(lr$chisq, 1, lower.tail = FALSE)), b = u(coef(cx)), se = u(sc$coefficients[, 3]), lrt = u(sc$logtest[c(1, 3)]), conc = unname(sc$concordance[1]))
hw <- function(x, g, start) { o <- list(L = function(p) HoltWinters(x, p[1], p[2], if (g) p[3] else FALSE)$SSE); p <- optim(start, o$L, method = "L-BFGS-B", lower = 1e-7, upper = 1, control = list(factr = 1, pgtol = 1e-12))$par; for (i in 1:5) p <- optim(p, o$L, method = "L-BFGS-B", lower = 1e-7, upper = 1, control = list(factr = 1))$par
  m <- HoltWinters(x, p[1], p[2], if (g) p[3] else FALSE); q <- predict(m, 14, prediction.interval = TRUE); list(x = as.numeric(x), par = p, sse = m$SSE, f = matrix(q, 14), box = u(Box.test(residuals(m), if (g) 24 else 10, "Ljung")[c("statistic", "p.value")]), acf = acf(x, 6, plot = FALSE)$acf[-1]) }
s$air <- hw(AirPassengers, TRUE, c(0.25, 0.03, 0.9)); s$nile <- hw(Nile, FALSE, c(0.3, 0.1)); s$nile$mk <- u(cor.test(as.numeric(Nile), 1:100, method = "kendall", exact = FALSE)[c("estimate", "p.value")])
ld <- lda(Species ~ ., iris); cv <- lda(Species ~ ., iris, CV = TRUE); S <- Reduce(`+`, lapply(split(iris[1:4], iris$Species), function(v) cov(v) * 49)) / 147
s$lda <- list(x = lapply(iris[1:4], identity), g = as.integer(iris$Species), eigen = (ld$svd^2 * 2 / 147), coef = unname(ld$scaling * sqrt(diag(S))), cv = matrix(table(iris$Species, cv$class), 3))
ir <- iris[-(1:20), ]; ld <- lda(Species ~ Sepal.Length + Sepal.Width, ir, CV = TRUE); s$lda$cv2 <- matrix(table(ir$Species, ld$class), 3)
X <- as.matrix(x[paste0("csor_", 1:3)]); Y <- as.matrix(x[paste0("qual_", 1:4)]); cc <- cancor(X, Y); an <- anova(lm(Y ~ X), test = "Wilks")
s$cca <- list(r = cc$cor, wilks = u(an[2, c("Wilks", "approx F", "num Df", "den Df", "Pr(>F)")]), sx = unname(abs(cor(X, X %*% cc$xcoef[, 1:3]))), sy = unname(abs(cor(Y, Y %*% cc$ycoef[, 1:3]))))
m <- lm(qual_1 ~ csor_1 + csor_2 + csor_3 + attr_1, x); s$lmg <- u(relaimpo::calc.relimp(m, "lmg")@lmg)
s$bfr <- as.numeric(BayesFactor::extractBF(BayesFactor::lmBF(qual_1 ~ csor_1 + csor_2 + csor_3 + attr_1, x, progress = FALSE))$bf)
s$pwr <- list(two = pwr::pwr.t.test(d = 0.5, power = 0.8)$n, paired = pwr::pwr.t.test(d = 0.3, power = 0.9, type = "paired")$n, groups = pwr::pwr.anova.test(4, f = 0.25, power = 0.8)$n, cor = pwr::pwr.r.test(r = 0.3, power = 0.8)$n, reg = pwr::pwr.f2.test(3, f2 = 0.15, power = 0.8)$v + 4)
write_json(s, "frontend/tests/golden/_estatistica2.json", digits = 15, auto_unbox = TRUE, na = "null"); str(s$pwr)
