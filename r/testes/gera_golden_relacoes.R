# Referência dos efeitos condicionais, das curvas e do Q² por blindfolding.
# Uso: Rscript r/testes/gera_golden_relacoes.R (na raiz do repositório)
suppressPackageStartupMessages({ library(seminr); library(jsonlite) })
d <- as.data.frame(corp_rep_data); d[d == -99] <- NA
x <- d[, c(paste0("comp_", 1:3), paste0("like_", 1:3), "cusa", paste0("cusl_", 1:3), paste0("switch_", 1:4))]
base <- list(composite("c1", multi_items("comp_", 1:3)), composite("c2", multi_items("like_", 1:3)), composite("c3", single_item("cusa")), composite("c4", multi_items("cusl_", 1:3)))
nb <- 200
estima <- function(dados, mm, sm) suppressMessages(estimate_pls(dados, mm, sm))
# Moderação de c5 em c3 → c4: efeito por nível, índice e efeito indireto condicional, do bootstrap do seminr.
m <- estima(x, do.call(constructs, c(base, list(composite("c5", multi_items("switch_", 1:4)), interaction_term("c3", "c5", method = two_stage)))),
  relationships(paths(c("c1", "c2"), c("c3", "c4")), paths(c("c3", "c5", "c3*c5"), "c4")))
b <- suppressMessages(bootstrap_model(m, nboot = nb, cores = 1, seed = 123))
P <- b$boot_paths; q <- function(v) unname(quantile(v, c(.025, .975)))
nivel <- function(w) { o <- m$path_coef; f <- function(A) A["c3", "c4"] + w * A["c3*c5", "c4"]; v <- apply(P, 3, f)
  g <- function(A) A["c1", "c3"] * f(A); c(f(o), q(v), g(o), q(apply(P, 3, g))) }
ind <- function(A) A["c1", "c3"] * A["c3*c5", "c4"]
cond <- list(levels = t(sapply(c(-1, 0, 1, 2), nivel)), index = c(ind(m$path_coef), q(apply(P, 3, ind))))
# Quadrado de c2 em c2 → c4.
mq <- estima(x, do.call(constructs, c(base, list(quadratic_term("c2", method = two_stage)))), relationships(paths(c("c1", "c2"), c("c3", "c4")), paths(c("c3", "c2*c2"), "c4")))
bq <- suppressMessages(bootstrap_model(mq, nboot = nb, cores = 1, seed = 123)); vq <- bq$boot_paths["c2*c2", "c4", ]
quad <- c(mq$path_coef["c2", "c4"], mq$path_coef["c2*c2", "c4"], mean(vq), sd(vq), mq$rSquared["Rsq", "c4"])
# Q²: segunda implementação, com o seminr reestimando a cada omissão.
sm <- relationships(paths(c("c1", "c2"), c("c3", "c4")), paths("c3", "c4")); x0 <- x[, 1:10]; n <- nrow(x0); D <- 7
q2 <- sapply(list(c3 = "cusa", c4 = paste0("cusl_", 1:3)), function(I) {
  alvo <- if (length(I) == 1) "c3" else "c4"; Z <- scale(sapply(x0[, I, drop = FALSE], function(v) replace(v, is.na(v), mean(v, na.rm = TRUE)))); se <- so <- 0
  for (k in 0:(D - 1)) {
    fora <- matrix(((seq_len(n * length(I)) - 1) %% D) == k, n) & !is.na(as.matrix(x0[, I, drop = FALSE]))
    y <- x0; for (j in seq_along(I)) y[fora[, j], I[j]] <- NA
    for (j in names(y)) y[is.na(y[[j]]), j] <- mean(y[[j]], na.rm = TRUE)
    e <- estima(y, do.call(constructs, base), sm)
    ant <- rownames(e$path_coef)[e$path_coef[, alvo] != 0]
    s <- as.matrix(e$construct_scores[, ant]) %*% e$path_coef[ant, alvo]
    prev <- s %*% t(e$outer_loadings[I, alvo]); se <- se + sum((Z - prev)[fora]^2); so <- so + sum(Z[fora]^2)
  }
  1 - se / so
})
print(cond); print(quad); print(q2)
writeLines(toJSON(list(data = unname(lapply(x, function(v) v)), cond = cond, quad = unname(quad), q2 = unname(q2)), digits = NA, na = "null"), "frontend/tests/golden/_relacoes.json")
