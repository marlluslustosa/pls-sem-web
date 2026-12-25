# Referência do PLS ponderado e da análise de redundância. Um peso inteiro equivale a repetir o caso.
# Uso: Rscript r/testes/gera_golden_pesos.R (na raiz do repositório)
suppressPackageStartupMessages({ library(seminr); library(jsonlite) })
d <- as.data.frame(corp_rep_data); d[d == -99] <- NA
x <- d[, c(paste0("comp_", 1:3), paste0("like_", 1:3), "cusa", paste0("cusl_", 1:3), paste0("switch_", 1:4))]
set.seed(9); w <- sample(1:4, nrow(x), TRUE)
estima <- function(x) suppressMessages(estimate_pls(x,
  constructs(composite("c1", multi_items("comp_", 1:3)), composite("c2", multi_items("like_", 1:3)), composite("c3", single_item("cusa")), composite("c4", multi_items("cusl_", 1:3)),
    composite("c5", multi_items("switch_", 1:4), weights = mode_B), interaction_term("c3", "c5", method = two_stage)),
  relationships(paths(c("c1", "c2"), c("c3", "c4")), paths(c("c3", "c5", "c3*c5"), "c4"))))
m <- estima(x[rep(seq_len(nrow(x)), w), ])
s <- m$path_coef; itens <- names(x)
f <- d[, c("qual_1", "qual_2", "qual_3", "csor_global")]
red <- suppressMessages(estimate_pls(f, constructs(composite("F", c("qual_1", "qual_2", "qual_3"), weights = mode_B), composite("G", single_item("csor_global"))), relationships(paths("F", "G"))))
b <- sapply(1:100, function(i) { set.seed(123 + i); suppressMessages(rerun(red, data = f[sample(nrow(f), replace = TRUE), ]))$path_coef["F", "G"] })
out <- list(data = unname(lapply(x, function(v) v)), w = w,
  paths = unname(c(s["c1", "c3"], s["c2", "c3"], s["c1", "c4"], s["c2", "c4"], s["c3", "c4"], s["c5", "c4"], s["c3*c5", "c4"])),
  loadings = unname(rowSums(m$outer_loadings)[itens]), r2 = unname(m$rSquared["Rsq", c("c3", "c4")]),
  redundancy = list(data = unname(lapply(f, function(v) v)), path = red$path_coef["F", "G"], sd = sd(b), low = unname(quantile(b, .025))))
print(out$paths); print(out$redundancy$path)
writeLines(toJSON(out, digits = NA, na = "null", auto_unbox = TRUE), "frontend/tests/golden/_pesos.json")
