# Referência do CTA-PLS e do viés do método comum.
# Uso: Rscript r/testes/gera_golden_cta.R (na raiz do repositório)
suppressPackageStartupMessages({ library(seminr); library(jsonlite) })
g <- function(f) getFromNamespace(f, "seminrExtras")
d <- as.data.frame(corp_rep_data); d[d == -99] <- NA
x <- d[, c(paste0("comp_", 1:3), paste0("like_", 1:3), "cusa", paste0("cusl_", 1:3), paste0("switch_", 1:4))]
m <- suppressMessages(estimate_pls(x,
  constructs(composite("c1", multi_items("comp_", 1:3)), composite("c2", multi_items("like_", 1:3)), composite("c3", single_item("cusa")),
    composite("c4", multi_items("cusl_", 1:3)), composite("c5", multi_items("switch_", 1:4), weights = mode_B)),
  relationships(paths(c("c1", "c2"), c("c3", "c4")), paths(c("c3", "c5"), "c4"))))
nb <- 300
p <- suppressMessages(seminrExtras::assess_cta(m, nboot = 3000, seed = 123))
# O pacote usa um sorteio contínuo; aqui cada subamostra tem a sua semente, como na ferramenta.
Z <- scale(sapply(x, function(v) replace(v, is.na(v), mean(v, na.rm = TRUE)))); n <- nrow(Z)
out <- lapply(names(p$tetrad_details), function(k) {
  itens <- g("items_of_construct")(k, m); b <- p$borrowing[[k]]
  if (!is.null(b)) {
    alheios <- g("items_of_construct")(b$donor, m)[seq_len(4 - length(itens))]
    td <- g("enumerate_borrowed_tetrads")(itens, alheios, b$vanishing_pattern)
  } else td <- g("enumerate_tetrads")(itens)
  o <- g("compute_tetrads")(cov(Z), td)
  B <- matrix(sapply(seq_len(nb), function(i) { set.seed(123 + i); g("compute_tetrads")(cov(Z[sample(n, n, TRUE), ]), td) }), ncol = nb)
  pv <- apply(B, 1, function(v) 2 * min(mean(v >= 0), mean(v <= 0)))
  list(construct = k, donor = if (is.null(b)) NA else b$donor, value = o, low = apply(B, 1, quantile, .025), high = apply(B, 1, quantile, .975), p = pv, adjusted = p.adjust(pv, "BH"), package = p$tetrad_details[[k]]$P_Value)
})
bias <- list(harman = eigen(cor(Z))$values[1] / ncol(Z), vif = unname(diag(solve(cor(m$construct_scores)))[paste0("c", 1:5)]))
print(p$construct_results); print(bias)
writeLines(toJSON(list(data = unname(lapply(x, function(v) v)), cta = out, bias = bias), digits = NA, na = "null", auto_unbox = TRUE), "frontend/tests/golden/_cta.json")
