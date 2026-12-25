# Referências do lavaan para os modelos ao longo do tempo. Rodar na raiz do projeto.
library(lavaan); library(jsonlite)
fm <- function(f) as.list(fitMeasures(f, c("chisq", "df", "cfi.robust", "chisq.scaled", "chisq.scaling.factor", "pvalue.scaled", "cfi", "rmsea", "rmsea.robust")))
pe <- function(f) { p <- parameterEstimates(f); list(nome = paste0(p$lhs, p$op, p$rhs), b = p$est, ep = p$se, p = p$pvalue) }
sai <- function(f) c(fm(f), pe(f))
r <- list()
d <- Demo.growth; d$x1 <- d$x1 - mean(d$x1); d$x2 <- d$x2 - mean(d$x2)
r$cresce_dados <- as.list(d[c("t1", "t2", "t3", "t4", "x1", "x2")])
reta <- "i =~ 1*t1 + 1*t2 + 1*t3 + 1*t4\ns =~ 0*t1 + 1*t2 + 2*t3 + 3*t4"
curva <- paste0(reta, "\nq =~ 0*t1 + 1*t2 + 4*t3 + 9*t4")
g <- function(m, ...) growth(m, d, estimator = "MLR", fixed.x = FALSE, ...)
a <- g(reta); b <- g(curva); r$reta <- sai(a); r$curva <- sai(b); r$reta_x <- sai(g(paste0(reta, "\ni + s ~ x1 + x2\nx1 ~ 1\nx2 ~ 1\nx1 ~~ x2")))
r$dobra <- as.list(lavTestLRT(a, b)[2, c("Chisq diff", "Df diff", "Pr(>Chisq)")])
# Painel cruzado simulado, com nível estável de cada pessoa.
set.seed(11); n <- 400; T <- 4
ri <- matrix(rnorm(2 * n), n) %*% chol(matrix(c(1, .5, .5, .8), 2)); x <- y <- matrix(0, n, T)
x[, 1] <- rnorm(n); y[, 1] <- .3 * x[, 1] + rnorm(n)
for (t in 2:T) { e <- rnorm(n); x[, t] <- .35 * x[, t - 1] + .05 * y[, t - 1] + e; y[, t] <- .25 * y[, t - 1] + .3 * x[, t - 1] + .3 * e + rnorm(n) }
dp <- data.frame(round(x + ri[, 1] + 3, 3), round(y + ri[, 2] + 4, 3)); names(dp) <- c(paste0("x", 1:T), paste0("y", 1:T)); r$painel_dados <- as.list(dp)
painel <- function(T, ri, igual) {
  v <- function(k, t) if (ri) paste0("w", k, t) else paste0(k, t); l <- c()
  if (ri) l <- c(l, paste("RIx =~", paste0("1*x", 1:T, collapse = " + ")), paste("RIy =~", paste0("1*y", 1:T, collapse = " + ")), "RIx ~~ RIx", "RIy ~~ RIy", "RIx ~~ RIy",
    unlist(lapply(c("x", "y"), function(k) paste0("w", k, 1:T, " =~ 1*", k, 1:T))), unlist(lapply(c("x", "y"), function(k) paste0(k, 1:T, " ~~ 0*", k, 1:T))))
  for (t in 1:T) { l <- c(l, paste(v("x", t), "~~", v("x", t)), paste(v("y", t), "~~", v("y", t)), paste(v("x", t), "~~", v("y", t)))
    if (t > 1) for (a in c("x", "y")) l <- c(l, paste(v(a, t), "~", paste0(if (igual) paste0(c("x", "y"), a, "*") else "", v(c("x", "y"), t - 1), collapse = " + "))) }
  paste(l, collapse = "\n")
}
aj <- function(T, ri, igual) lavaan(painel(T, ri, igual), dp, estimator = "MLR", fixed.x = FALSE, meanstructure = TRUE, int.ov.free = TRUE, int.lv.free = FALSE)
for (T in 2:4) for (ri in c(TRUE, FALSE)) if (!(ri && T == 2)) { a <- aj(T, ri, FALSE); k <- paste0(if (ri) "ri" else "cl", T); r[[k]] <- sai(a)
  if (T > 2) { b <- aj(T, ri, TRUE); r[[paste0(k, "i")]] <- sai(b); r[[paste0(k, "d")]] <- as.list(lavTestLRT(b, a)[2, c("Chisq diff", "Df diff", "Pr(>Chisq)")]) } }
# Mesma medida no tempo: democracia em 1960 e em 1965.
r$tempo_dados <- as.list(PoliticalDemocracy[paste0("y", 1:8)])
f <- function(n) { l <- if (n >= 1) c("b*", "c*", "e*") else rep("", 3); i <- if (n >= 2) paste0("i", 1:4, "*") else rep("", 4); v <- if (n >= 3) paste0("v", 1:4, "*") else rep("", 4)
  paste(c(paste0("A =~ y1 + ", paste0(l, "y", 2:4, collapse = " + ")), paste0("B =~ y5 + ", paste0(l, "y", 6:8, collapse = " + ")), paste0("y", 1:4, " ~~ y", 5:8),
    paste0("y", 1:8, " ~ ", i, "1"), paste0("y", 1:8, " ~~ ", v, "y", 1:8), if (n >= 2) "B ~ 1"), collapse = "\n") }
fs <- lapply(0:3, function(n) cfa(f(n), PoliticalDemocracy, estimator = "MLR", meanstructure = TRUE)); r$tempo <- lapply(fs, sai)
r$tempo_d <- lapply(2:4, function(i) as.list(lavTestLRT(fs[[i]], fs[[i - 1]])[2, c("Chisq diff", "Df diff", "Pr(>Chisq)")])); r$tempo_lv <- { m <- lavInspect(fs[[3]], "est"); list(psi = m$psi[1:2, 1:2], alpha = m$alpha[, 1]) }
write_json(r, "frontend/tests/golden/_longitudinal.json", digits = 10, auto_unbox = TRUE)
