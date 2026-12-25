# Referência da análise de condição necessária: pacote NCA sobre os escores do seminr.
# Uso: Rscript r/testes/gera_golden_nca.R (na raiz do repositório) Leva cerca de 7 minutos.
suppressPackageStartupMessages({ library(seminr); library(NCA); library(jsonlite) })
d <- as.data.frame(corp_rep_data); d[d == -99] <- NA
x <- d[, c(paste0("comp_", 1:3), paste0("like_", 1:3), "cusa", paste0("cusl_", 1:3))]
m <- suppressMessages(estimate_pls(x, constructs(composite("c1", multi_items("comp_", 1:3)), composite("c2", multi_items("like_", 1:3)), composite("c3", single_item("cusa")), composite("c4", multi_items("cusl_", 1:3))),
  relationships(paths(c("c1", "c2"), c("c3", "c4")), paths("c3", "c4")), stopCriterion = 10, maxIt = 1000))
s <- as.data.frame(m$construct_scores)
pares <- list(c("c1", "c3"), c("c2", "c3"), c("c1", "c4"), c("c2", "c4"), c("c3", "c4"))
sai <- lapply(pares, function(p) {
  utils::capture.output(r <- nca_analysis(s, p[1], p[2], ceilings = c("ce_fdh", "cr_fdh"), test.rep = 1000))
  v <- r$summaries[[1]]$params
  num <- function(tab) suppressWarnings(as.numeric(as.character(tab[[2]])))
  list(from = p[1], to = p[2], d = unname(v["Effect size", ]), p = c(r$tests[[1]]$ce_fdh$p_value, r$tests[[1]]$cr_fdh$p_value), slope = unname(v["Slope", 2]), above = unname(v["# above", 2]),
    ce = num(r$bottlenecks$ce_fdh), cr = num(r$bottlenecks$cr_fdh), peers = nrow(r$peers$ce_fdh[[1]]))
})
str(sai[[4]]); print(r <- NULL)
writeLines(toJSON(list(data = unname(lapply(x, function(v) v)), pairs = sai), digits = NA, auto_unbox = TRUE, na = "null"), "frontend/tests/golden/_nca.json")
