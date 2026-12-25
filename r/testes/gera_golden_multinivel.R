# Referência da regressão multinível: lme4, lmerTest e performance.
# RREF aponta para a biblioteca com os pacotes usados só na conferência.
.libPaths(c(.libPaths(), Sys.getenv("RREF")))
suppressMessages({library(lme4); library(lmerTest)})
set.seed(11)
G <- 40; ng <- sample(4:18, G, TRUE); turma <- rep(seq_len(G), ng); n <- length(turma)
w <- rnorm(G); x <- rnorm(n) + 0.6 * w[turma]; z <- rnorm(n); s <- rbinom(n, 1, 0.5)
u <- matrix(rnorm(2 * G), G) %*% chol(matrix(c(0.5, 0.12, 0.12, 0.15), 2))
y <- 2 + (0.4 + u[turma, 2]) * x + 0.3 * w[turma] + 0.2 * z - 0.3 * s + u[turma, 1] + rnorm(n)
liso <- 1 + 0.5 * x + rnorm(n)
d <- data.frame(turma, y, x, z, s, liso)
ctl <- lmerControl(optimizer = "bobyqa", optCtrl = list(rhoend = 1e-10), calc.derivs = FALSE, check.conv.singular = "ignore")
sai <- function(f, d) {
  m <- lmer(f, d, control = ctl); k <- coef(summary(m)); v <- VarCorr(m)[[1]]
  r <- suppressWarnings(performance::r2_nakagawa(m, tolerance = 0))
  list(b = k[, 1], ep = k[, 2], gl = k[, 3], p = k[, 5], G = unname(matrix(c(v), nrow(v))), sigma = sigma(m), desvio = REMLcrit(m), ml = -2 * as.numeric(logLik(refitML(m))),
       aleatorios = unname(as.matrix(ranef(m)[[1]]))[1:5, , drop = FALSE], r2 = unlist(r))
}
sl <- as.data.frame(lme4::sleepstudy); sl$Subject <- as.integer(sl$Subject)
r <- list(dados = d, sono = sl, vazio = sai(y ~ 1 + (1 | turma), d), intercepto = sai(y ~ x + z + s + (1 | turma), d), inclinacao = sai(y ~ x + z + s + (x | turma), d),
  duas = sai(y ~ x + z + s + (x + z | turma), d), sono1 = sai(Reaction ~ Days + (Days | Subject), sl), liso = sai(liso ~ x + (1 | turma), d))
w1 <- ave(d$x, d$turma); d2 <- transform(d, xd = x - w1, xe = w1)
r$separado <- sai(y ~ xd + xe + (1 | turma), d2)
rv <- function(m) as.data.frame(ranova(m, reduce.terms = FALSE))
m0 <- lmer(y ~ 1 + (1 | turma), d, control = ctl); m1 <- lmer(y ~ x + z + s + (1 | turma), d, control = ctl); m2 <- lmer(y ~ x + z + s + (x | turma), d, control = ctl)
l0 <- -2 * as.numeric(logLik(lm(y ~ 1, d), REML = TRUE)) - REMLcrit(m0); l1 <- REMLcrit(m1) - REMLcrit(m2)
# O zero fica na borda do espaço dos parâmetros: mistura de qui-quadrados, metade em cada um.
r$p_grupo <- 0.5 * pchisq(l0, 1, lower.tail = FALSE); r$p_inclinacao <- 0.5 * pchisq(l1, 1, lower.tail = FALSE) + 0.5 * pchisq(l1, 2, lower.tail = FALSE)
r$icc <- { v <- as.data.frame(VarCorr(m0))$vcov; v[1] / sum(v) }
# PLS em dois passos: escores do seminr e lme4 em cada equação.
suppressMessages(library(seminr)); set.seed(4); mb <- mobi; esc <- sample(1:25, nrow(mb), TRUE); a <- rnorm(25)
for (v in c("CUSA1", "CUSA2", "CUSA3", "CUSL1", "CUSL2", "CUSL3")) mb[[v]] <- mb[[v]] + a[esc]
pm <- estimate_pls(mb, constructs(composite("I", multi_items("IMAG", 1:5)), composite("S", multi_items("CUSA", 1:3)), composite("L", multi_items("CUSL", 1:3))), relationships(paths("I", c("S", "L")), paths("S", "L")))
sc <- data.frame(pm$construct_scores, esc)
r$pls <- list(escola = esc, dados = as.list(mb[c(paste0("IMAG", 1:5), paste0("CUSA", 1:3), paste0("CUSL", 1:3))]), s = sai(S ~ I + (1 | esc), sc), l = sai(L ~ I + S + (1 | esc), sc), icc = { v <- as.data.frame(VarCorr(lmer(S ~ 1 + (1 | esc), sc, control = ctl)))$vcov; v[1] / sum(v) })
invisible(ranova(lmer(y ~ x + z + s + (x | turma), d, control = ctl))); str(r[-(1:2)])
jsonlite::write_json(r, "frontend/tests/golden/_multinivel.json", digits = NA, auto_unbox = TRUE, dataframe = "columns")
