# Referência da comparação de modelos: BIC, AIC e pesos do seminr e CVPAT do seminrExtras.
# Uso: Rscript r/testes/gera_golden_modelos.R (na raiz do repositório)
suppressPackageStartupMessages({ library(seminr); library(jsonlite) })
d <- as.data.frame(corp_rep_data); d[d == -99] <- NA
x <- d[, c(paste0("comp_", 1:3), paste0("like_", 1:3), "cusa", paste0("cusl_", 1:3))]
mm <- constructs(composite("c1", multi_items("comp_", 1:3)), composite("c2", multi_items("like_", 1:3)), composite("c3", single_item("cusa")), composite("c4", multi_items("cusl_", 1:3)))
est <- function(s) suppressMessages(estimate_pls(x, mm, s))
a <- est(relationships(paths(c("c1", "c2"), c("c3", "c4")), paths("c3", "c4")))
b <- est(relationships(paths(c("c1", "c2"), "c3"), paths("c3", "c4")))
bic <- function(m) unname(m$rSquared[c("BIC"), "c4"]); aic <- function(m) unname(m$rSquared["AIC", "c4"])
print(a$rSquared)
n <- nrow(x); it <- function(m, k) { r <- m$rSquared["Rsq", "c4"]; c(seminr:::BIC_func(r, k, n, m$construct_scores[, "c4"]), seminr:::AIC_func(r, k, n, m$construct_scores[, "c4"])) }
v <- rbind(it(a, 3), it(b, 1))
cv <- suppressMessages(seminrExtras::assess_cvpat_compare(a, b, nboot = 5000, seed = 123, noFolds = 10, reps = 1, cores = 1)); print(cv)
writeLines(toJSON(list(data = unname(lapply(x, function(v) v)), criteria = v, weights = cbind(compute_itcriteria_weights(v[, 1]), compute_itcriteria_weights(v[, 2])), cvpat = unname(unclass(cv)["c4", ])), digits = NA, na = "null"), "frontend/tests/golden/_modelos.json")
