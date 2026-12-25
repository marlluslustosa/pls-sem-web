# Referência do modelo enxuto: lasso adaptativo por minimização direta e novo ajuste no lavaan. Rodar na raiz do projeto.
suppressMessages({library(lavaan); library(jsonlite)})
g <- fromJSON("frontend/tests/golden/_cbsem.json"); x <- as.data.frame(if (is.matrix(g$data)) t(g$data) else g$data); names(x) <- paste0("x", 1:13)
med <- "c1 =~ x1+x2+x3\nc2 =~ x4+x5+x6\nc3 =~ 1*x7\nc4 =~ x8+x9+x10\nc5 =~ x11+x12+x13\nx7 ~~ 0*x7\n"
f <- sem(paste0(med, "c3 ~ c1 + c2 + c5\nc4 ~ c1 + c2 + c3"), x)
nome <- c("c3~c1", "c3~c2", "c3~c5", "c4~c1", "c4~c2", "c4~c3"); ml <- coef(f)[nome]
s <- list(ml = unname(ml), lambda = c(.01, .03, .06))
# Conferência direta da mesma função: verossimilhança do lavaan e penalidade, com o valor absoluto dividido em duas partes positivas.
S <- cov(x) * (nrow(x) - 1) / nrow(x)
obj <- function(p, l) { z <- coef(f); z[] <- p[seq_along(z)]; k <- length(z); z[nome] <- p[k + 1:6] - p[k + 7:12]
  m <- lav_model_set_parameters(f@Model, z); M <- lavaan:::lav_model_implied(m)$cov[[1]]; e <- tryCatch(chol(M), error = function(e) NULL); if (is.null(e)) return(1e6)
  .5 * (2 * sum(log(diag(e))) + sum(diag(chol2inv(e) %*% S))) + l * sum((p[k + 1:6] + p[k + 7:12]) / abs(ml)) }
s$b <- lapply(s$lambda, function(l) { k <- length(coef(f)); p <- c(coef(f), pmax(ml, 0), pmax(-ml, 0)); lo <- c(rep(-Inf, k), rep(0, 12)); 
  for (i in 1:4) p <- nlminb(p, obj, l = l, lower = lo, control = list(iter.max = 5000, eval.max = 1e5, rel.tol = 1e-14, x.tol = 1e-12))$par
  round(unname(p[k + 1:6] - p[k + 7:12]), 7) })
print(s$b)
s$bic <- sapply(c("c3 ~ c1 + c2 + c5\nc4 ~ c1 + c2 + c3", "c3 ~ c1 + c2\nc4 ~ c2 + c3", "c3 ~ c2\nc4 ~ c2 + c3\nc1 ~~ c5 + c2"), function(m) BIC(sem(paste0(med, m), x)), USE.NAMES = FALSE); print(s$bic)
write_json(s, "frontend/tests/golden/_enxuto.json", digits = 10, auto_unbox = TRUE)
