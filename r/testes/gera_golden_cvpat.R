# Referência do CVPAT: seminrExtras::assess_cvpat. Uso: Rscript r/testes/gera_golden_cvpat.R (na raiz do repositório)
suppressPackageStartupMessages({ library(seminr); library(jsonlite) })
d <- as.data.frame(corp_rep_data); d[d == -99] <- NA
x <- d[, c(paste0("comp_", 1:3), paste0("like_", 1:3), "cusa", paste0("cusl_", 1:3))]
m <- suppressMessages(estimate_pls(x, constructs(composite("c1", multi_items("comp_", 1:3)), composite("c2", multi_items("like_", 1:3)), composite("c3", single_item("cusa")), composite("c4", multi_items("cusl_", 1:3))),
  relationships(paths(c("c1", "c2"), c("c3", "c4")), paths("c3", "c4"))))
r <- suppressMessages(seminrExtras::assess_cvpat(m, nboot = 5000, seed = 123, noFolds = 10, reps = 1, cores = 1))
print(lapply(r, unclass)); s <- function(t) unname(apply(unclass(t), 1, as.list))
writeLines(toJSON(list(data = unname(lapply(x, function(v) v)), lm = unname(unclass(r$CVPAT_compare_LM)[, 1:5]), ia = unname(unclass(r$CVPAT_compare_IA)[, 1:5])), digits = NA, na = "null"), "frontend/tests/golden/_cvpat.json")
