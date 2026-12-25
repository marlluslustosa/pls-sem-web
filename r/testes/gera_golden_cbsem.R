# Referência do CB-SEM (ML com correção MLR), com o lavaan.
# Uso: Rscript r/testes/gera_golden_cbsem.R (na raiz do repositório)
suppressPackageStartupMessages({ library(lavaan); library(jsonlite) })
d <- as.data.frame(seminr::corp_rep_data); d[d == -99] <- NA
x <- na.omit(d[, c(paste0("comp_", 1:3), paste0("like_", 1:3), "cusa", paste0("cusl_", 1:3), paste0("attr_", 1:3))]); names(x) <- paste0("x", 1:13)
med <- "c1 =~ x1+x2+x3\nc2 =~ x4+x5+x6\nc3 =~ x7\nc4 =~ x8+x9+x10\nc5 =~ x11+x12+x13\n"
um <- function(m, f = sem) {
  a <- f(m, x, estimator = "MLR"); print(a)
  s <- standardizedSolution(a); p <- parameterEstimates(a); k <- p$op %in% c("=~", "~", "~~") & !(p$lhs %in% names(x))
  mi <- modindices(a, op = NULL); mi <- mi[(mi$op == "=~" | (mi$op == "~~" & mi$lhs %in% names(x))) & mi$lhs != "c6" & mi$lhs != "x7" & mi$rhs != "x7", ]
  mi <- head(mi[order(-mi$mi), ], 12)
  list(fit = as.list(fitMeasures(a, c("chisq", "df", "chisq.scaling.factor", "pvalue.scaled", "cfi.robust", "tli.robust", "rmsea.robust", "rmsea.ci.lower.robust", "rmsea.ci.upper.robust", "srmr_bentler_nomean", "aic", "bic", "npar"))),
    est = data.frame(lhs = p$lhs, op = p$op, rhs = p$rhs, est = p$est, se = p$se, std = s$est.std, stdse = s$se, p = s$pvalue)[k, ], mi = data.frame(lhs = mi$lhs, op = mi$op, rhs = mi$rhs, mi = mi$mi, epc = mi$sepc.all))
}
out <- list(data = unname(lapply(x, function(v) v)),
  sem = um(paste0(med, "c3 ~ c1 + c2 + c5\nc4 ~ c1 + c2 + c3")), cfa = um(med, cfa),
  higher = um("c1 =~ x1+x2+x3\nc2 =~ x4+x5+x6\nc4 =~ x8+x9+x10\nc5 =~ x11+x12+x13\nc3 =~ x7\nc6 =~ c1 + c2 + c5\nc3 ~ c6\nc4 ~ c6 + c3"))
print(unlist(out$sem$fit)); print(out$sem$mi)
# Invariância: dois grupos, com as restrições em sequência.
g <- as.data.frame(seminr::corp_rep_data)[rownames(x), "servicetype"]; xg <- cbind(x, g = g)
niveis <- list(NULL, "loadings", c("loadings", "intercepts"), c("loadings", "intercepts", "residuals"))
fs <- lapply(niveis, function(e) cfa(med, xg, estimator = "MLR", group = "g", group.equal = e, group.label = c("1", "2")))
dif <- as.data.frame(do.call(lavTestLRT, c(unname(fs), method = "satorra.bentler.2001")))
pe <- parameterEstimates(fs[[3]]); a2 <- pe[pe$op == "~1" & pe$lhs %in% paste0("c", 1:5) & pe$group == 2, ]; v1 <- pe[pe$op == "~~" & pe$lhs == pe$rhs & pe$lhs %in% paste0("c", 1:5) & pe$group == 1, ]
out$group <- g
out$invariance <- list(fit = lapply(fs, function(f) as.list(fitMeasures(f, c("chisq", "df", "chisq.scaling.factor", "cfi.robust", "rmsea.robust")))), diff = dif[["Chisq diff"]][-1], ddf = dif[["Df diff"]][-1], p = dif[["Pr(>Chisq)"]][-1], means = a2$est / sqrt(v1$est[match(a2$lhs, v1$lhs)]), pmeans = a2$pvalue)
str(out$invariance)
# Bollen-Stine e percentis: só a ordem de grandeza se compara, porque o sorteio é outro.
set.seed(1); out$bollenStine <- mean(bootstrapLavaan(sem(paste0(med, "c3 ~ c1 + c2 + c5\nc4 ~ c1 + c2 + c3"), x), R = 300, type = "bollen.stine", FUN = fitMeasures, fit.measures = "chisq") >= out$sem$fit$chisq, na.rm = TRUE); print(out$bollenStine)
b <- bootstrapLavaan(sem(paste0(med, "c3 ~ c1 + c2 + c5\nc4 ~ c1 + c2 + c3"), x), R = 400, FUN = function(f) { z <- standardizedSolution(f, se = FALSE); setNames(z$est.std, paste(z$lhs, z$op, z$rhs))[c("c3 ~ c1", "c3 ~ c2", "c3 ~ c5", "c4 ~ c1", "c4 ~ c2", "c4 ~ c3")] }, iseed = 2)
out$bootstrap <- unname(apply(b, 2, function(v) diff(quantile(v, c(.025, .975), na.rm = TRUE)))); print(out$bootstrap)
# Os mesmos caminhos em duas etapas (SAM, com a mensuração inteira em um bloco) e por instrumentos (MIIVsem).
modelo <- paste0(med, "c3 ~ c1 + c2 + c5\nc4 ~ c1 + c2 + c3")
s2 <- standardizedSolution(sam(modelo, x, mm.list = list(paste0("c", 1:5)))); s2 <- s2[s2$op == "~", ]
out$sam <- setNames(as.list(s2$est.std), paste0(s2$rhs, ">", s2$lhs))
if (nzchar(Sys.getenv("RREF"))) .libPaths(c(Sys.getenv("RREF"), .libPaths()))
mi <- MIIVsem::miive(modelo, x); e <- MIIVsem::estimatesTable(mi); e <- e[e$op == "~", ]
out$miiv <- list(b = setNames(as.list(e$est), paste0(e$rhs, ">", e$lhs)), se = setNames(as.list(e$se), paste0(e$rhs, ">", e$lhs)))
out$sargan <- lapply(Filter(function(q) q$EQmod == "regression", mi$eqn), function(q) list(stat = as.numeric(q$sargan), df = as.numeric(q$sargan.df), p = as.numeric(q$sargan.p)))
# O mesmo, com o item único x7 como instrumento dele próprio: mínimos quadrados em dois estágios à mão.
z2 <- as.matrix(x[c("x2", "x3", "x5", "x6", "x7", "x11", "x12", "x13")]); p1 <- as.data.frame(lapply(x[c("x1", "x4", "x7")], function(v) fitted(lm(v ~ z2))))
b2 <- coef(lm(x$x8 ~ ., p1))[-1]; u2 <- c(scale(x$x8 - as.matrix(x[c("x1", "x4", "x7")]) %*% b2, scale = FALSE))
out$own <- list(b = unname(b2), sargan = nrow(x) * summary(lm(u2 ~ z2))$r.squared)
dn <- as.data.frame(lavTestLRT(sem(modelo, x, estimator = "MLR"), cfa(med, x, estimator = "MLR"), method = "satorra.bentler.2001")); out$nested <- list(chi2 = dn[["Chisq diff"]][2], df = dn[["Df diff"]][2], p = dn[["Pr(>Chisq)"]][2])
# Moderação por produto de itens, com pares por força da carga e centragem dupla.
carga <- standardizedSolution(cfa(med, x)); ordem <- function(f) { k <- carga[carga$op == "=~" & carga$lhs == f, ]; k$rhs[order(-abs(k$est.std))] }
c0 <- function(v) v - mean(v); xm <- x; pares <- function(a, b) { a <- ordem(a); b <- ordem(b); if (length(b) == 1) b <- rep(b, length(a)); k <- seq_len(min(length(a), length(b))); cbind(a[k], b[k]) }
P1 <- pares("c1", "c5"); P2 <- pares("c2", "c5"); P3 <- pares("c1", "c3")
for (i in 1:3) { xm[[paste0("p", i)]] <- c0(c0(x[[P1[i, 1]]]) * c0(x[[P1[i, 2]]])); xm[[paste0("q", i)]] <- c0(c0(x[[P2[i, 1]]]) * c0(x[[P2[i, 2]]])); xm[[paste0("r", i)]] <- c0(c0(x[[P3[i, 1]]]) * c0(x[[P3[i, 2]]])) }
prod <- function(m) { a <- sem(m, xm, estimator = "MLR"); p <- parameterEstimates(a); p <- p[p$op == "~", ]; v <- diag(lavInspect(a, "cov.lv")); list(fit = as.list(fitMeasures(a, c("chisq", "df", "chisq.scaling.factor", "cfi.robust", "srmr_bentler_nomean"))), b = setNames(as.list(p$est), paste0(p$rhs, ">", p$lhs)), se = setNames(as.list(p$se), paste0(p$rhs, ">", p$lhs)), v = as.list(v)) }
out$product <- list(
  one = prod(paste0(med, "i1 =~ p1+p2+p3\nc3 ~ c1 + c2 + c5\nc4 ~ c1 + c2 + c3 + c5 + i1")),
  two = prod(paste0(med, "i1 =~ p1+p2+p3\ni2 =~ q1+q2+q3\n", paste0("p", 1:3, " ~~ q", 1:3, collapse = "\n"), "\nc3 ~ c1 + c2 + c5\nc4 ~ c1 + c2 + c3 + c5 + i1 + i2")),
  single = prod(paste0(med, "i1 =~ r1+r2+r3\nc3 ~ c1 + c2 + c5\nc4 ~ c1 + c2 + c3 + i1")))
str(out[c("sam", "miiv", "sargan", "nested", "product")])
writeLines(toJSON(out, digits = NA, auto_unbox = TRUE), "frontend/tests/golden/_cbsem.json")
