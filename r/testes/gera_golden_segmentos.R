# Referência da endogeneidade (cópula), do FIMIX-PLS e do PLS-POS.
# Uso: Rscript r/testes/gera_golden_segmentos.R (na raiz do repositório)
suppressPackageStartupMessages({ library(seminr); library(seminrExtras); library(jsonlite) })
d <- as.data.frame(corp_rep_data); d[d == -99] <- NA
x <- d[, c(paste0("comp_", 1:3), paste0("like_", 1:3), "cusa", paste0("cusl_", 1:3))]
for (j in names(x)) x[[j]][is.na(x[[j]])] <- mean(x[[j]], na.rm = TRUE)
estima <- function(x) suppressMessages(estimate_pls(x,
  constructs(composite("c1", multi_items("comp_", 1:3)), composite("c2", multi_items("like_", 1:3)), composite("c3", single_item("cusa")), composite("c4", multi_items("cusl_", 1:3))),
  relationships(paths(c("c1", "c2"), c("c3", "c4")), paths("c3", "c4"))))
m <- estima(x)
# Cópula: segunda implementação, com lm() e a função acumulada ajustada de Liengaard et al. (2025).
S <- as.data.frame(m$construct_scores); n <- nrow(S)
f4 <- function(v) qnorm(1 / (2 * n) + (n - 1) / n * ecdf(v)(v))
modelo <- function(S, para, de, com) { D <- S; for (k in com) D[[paste0("g", k)]] <- f4(round(S[[k]], 10)); coef(lm(reformulate(c(de, paste0("g", com)), para), D)) }
casos <- list(list("c3", c("c1", "c2"), "c1"), list("c4", c("c1", "c2", "c3"), "c2"), list("c4", c("c1", "c2", "c3"), c("c1", "c2", "c3")))
cop <- lapply(casos, function(k) {
  f <- function(S) { b <- modelo(S, k[[1]], k[[2]], k[[3]]); b[c(k[[3]], paste0("g", k[[3]]))] }
  B <- matrix(sapply(1:100, function(i) { set.seed(123 + i); f(S[sample(n, n, TRUE), ]) }), ncol = 100)
  list(to = k[[1]], with = I(k[[3]]), value = unname(f(S)), sd = apply(B, 1, sd))
})
forma <- function(v) { z <- sort((v - mean(v)) / sd(v)); i <- seq_along(z); c(mean((v - mean(v))^3) / mean((v - mean(v))^2)^1.5, -n - mean((2 * i - 1) * (pnorm(z, log.p = TRUE) + pnorm(rev(z), lower.tail = FALSE, log.p = TRUE)))) }
shape <- lapply(S[paste0("c", 1:4)], forma)
# FIMIX: uma partida por semente, como na ferramenta.
fim <- unlist(lapply(2:4, function(K) lapply(124:126, function(s) {
  r <- suppressWarnings(assess_fimix(m, K = K, nstart = 1, seed = s))
  if (is.null(r)) return(NULL)
  list(k = K, seed = s, lnL = r$log_likelihood, share = unname(r$segment_proportions), variance = unname(r$segment_variances), q = r$n_parameters, ic = as.list(r$info_criteria), sizes = unname(r$segment_sizes),
    paths = lapply(seq_len(K), function(g) { p <- r$segment_paths[[g]]; unname(c(p["c1", "c3"], p["c2", "c3"], p["c1", "c4"], p["c2", "c4"], p["c3", "c4"])) }))
})), recursive = FALSE)
fim <- Filter(Negate(is.null), fim)
for (r in fim) cat(r$k, r$seed, r$lnL, min(unlist(r$variance)), r$sizes, "\n")
# PLS-POS com 90 casos: no R, cada troca reestima o modelo.
y <- x[seq(1, 344, length.out = 90), ]; my <- estima(y)
pos <- lapply(124:125, function(s) { r <- assess_pos(my, K = 2, nstart = 1, max_iter = 5000, seed = s)
  cat("POS", s, r$objective, r$segment_sizes, r$iterations, "\n")
  list(seed = s, objective = r$objective, member = r$segment_assignment, r2 = unname(r$segment_rsquared)) })
set.seed(1); ex <- rexp(50)
writeLines(toJSON(list(data = unname(lapply(x, function(v) v)), rows = round(seq(1, 344, length.out = 90)), small = unname(lapply(y, function(v) v)), rexp = ex, copula = cop, shape = shape, fimix = fim, pos = pos), digits = NA, auto_unbox = TRUE), "frontend/tests/golden/_segmentos.json")
