# Referências dos constructos de ordem superior (dois estágios, disjunto).
# `native` vem de higher_composite(), do seminr, sem passar pelo motor.R;
# o restante, de motor.R, que o programa também usa.
# Uso, na raiz do repositório: Rscript r/testes/gera_golden_ordem.R
source("r/plsweb/inst/motor/motor.R")
mi <- function(p, n) paste0(p, seq_len(n))
liga <- function(de, para) unlist(lapply(de, function(a) lapply(para, function(b) c(a, b))), recursive = FALSE)

# dim: ordem superior -> dimensões. B: constructos em modo B. inter: c(iv, moderador, alvo).
caso <- function(nome, dados, medida, dim, caminhos, B = character(), inter = list(), esquema = "path", ausentes = "mean") {
  baixas <- unlist(dim, use.names = FALSE); altos <- c(setdiff(names(medida), baixas), names(dim))
  id <- stats::setNames(paste0("c", seq_len(length(medida) + length(dim))), c(names(medida), names(dim)))
  itens <- unlist(medida, use.names = FALSE); x <- stats::setNames(paste0("x", seq_along(itens)), itens)
  modo <- function(n) if (n %in% B) "B" else "A"
  spec <- list(indicators = as.list(unname(x)),
    constructs = lapply(altos, function(n) list(id = id[[n]], mode = modo(n), items = as.list(unname(if (n %in% names(dim)) id[dim[[n]]] else x[medida[[n]]])))),
    dimensions = lapply(baixas, function(n) list(id = id[[n]], mode = modo(n), items = as.list(unname(x[medida[[n]]])))),
    interactions = lapply(seq_along(inter), function(j) list(id = paste0("i", j), iv = id[[inter[[j]][1]]], moderator = id[[inter[[j]][2]]])),
    paths = c(lapply(caminhos, function(p) list(id[[p[1]]], id[[p[2]]])), lapply(seq_along(inter), function(j) list(paste0("i", j), id[[inter[[j]][3]]]))),
    scheme = esquema, missing = ausentes, maxIterations = 1000, stopCriterion = 10)
  col <- lapply(itens, function(i) { v <- as.numeric(dados[[i]]); v[v == -99] <- NA; v })
  roda <- function(...) { r <- jsonlite::fromJSON(plsweb_executar(.pw_json(c(list(engine = "core", spec = spec, data = col), list(...)))), simplifyVector = FALSE)
    if (!r$ok) stop(nome, ": ", r$error); r$result }
  # O mesmo modelo escrito por um usuário do seminr.
  d <- as.data.frame(col); names(d) <- x; if (ausentes == "casewise") d <- stats::na.omit(d)
  peso <- function(n) if (n %in% B) mode_B else mode_A
  mm <- do.call(constructs, c(lapply(names(medida), function(n) composite(id[[n]], unname(x[medida[[n]]]), weights = peso(n))),
    lapply(names(dim), function(n) higher_composite(id[[n]], unname(id[dim[[n]]]), method = two_stage, weights = peso(n))),
    lapply(inter, function(i) interaction_term(iv = id[[i[1]]], moderator = id[[i[2]]], method = two_stage))))
  nome_int <- vapply(inter, function(i) paste0(id[[i[1]]], "*", id[[i[2]]]), "")
  sm <- do.call(relationships, c(lapply(caminhos, function(p) paths(id[[p[1]]], id[[p[2]]])), lapply(seq_along(inter), function(j) paths(nome_int[j], id[[inter[[j]][3]]]))))
  s <- suppressWarnings(suppressMessages(estimate_pls(d, mm, sm, inner_weights = if (esquema == "factorial") path_factorial else path_weighting, maxIt = 1000, stopCriterion = 10)))
  ids <- c(vapply(altos, function(n) id[[n]], ""), nome_int); un <- unname
  native <- list(paths = lapply(caminhos, function(p) list(id[[p[1]]], id[[p[2]]], s$path_coef[id[[p[1]]], id[[p[2]]]])),
    r2 = lapply(colnames(s$rSquared), function(k) list(k, s$rSquared["Rsq", k])),
    higher = unlist(lapply(names(dim), function(h) lapply(un(id[dim[[h]]]), function(q) list(q, id[[h]], s$outer_weights[q, id[[h]]], s$outer_loadings[q, id[[h]]]))), recursive = FALSE),
    lower = unlist(lapply(baixas, function(b) lapply(un(x[medida[[b]]]), function(q) list(q, id[[b]], s$outer_weights[q, id[[b]]], s$outer_loadings[q, id[[b]]]))), recursive = FALSE))
  e <- roda(action = "estimate"); cat(nome, "caminho, dif max seminr x motor.R:",
    max(vapply(native$paths, function(p) abs(p[[3]] - e$paths[[match(p[[1]], unlist(e$ids))]][[match(p[[2]], unlist(e$ids))]]), 0)), "\n")
  list(name = nome, spec = spec, data = col, native = native, estimate = e, rows = roda(action = "bootstrap", seed = 123, from = 1, to = 3)$rows,
       predict = lapply(c("direct", "earliest"), function(t) roda(action = "predict", seed = 7, folds = 5, reps = 1, technique = t)))
}
corp <- list(COMP = mi("comp_", 3), LIKE = mi("like_", 3), CUSA = "cusa", CUSL = mi("cusl_", 3), QUAL = mi("qual_", 8), PERF = mi("perf_", 5), CSOR = mi("csor_", 5), ATTR = mi("attr_", 3))
rep_ <- list(REP = c("COMP", "LIKE")); four <- c("QUAL", "PERF", "CSOR", "ATTR")
ecsi <- list(Image = mi("IMAG", 5), Expectation = mi("CUEX", 3), Quality = mi("PERQ", 7), Value = mi("PERV", 2), Satisfaction = mi("CUSA", 3), Loyalty = mi("CUSL", 3))
base <- c(liga("REP", c("CUSA", "CUSL")), list(c("CUSA", "CUSL")))
g <- list(
  caso("exógeno, modo A", corp_rep_data, corp[1:4], rep_, base),
  caso("exógeno, modo B, por casos", corp_rep_data, corp[1:4], rep_, base, B = "REP", ausentes = "casewise"),
  caso("endógeno, modo B, antecedentes formativos", corp_rep_data, corp, rep_, c(liga(four, "REP"), base), B = c("REP", four)),
  caso("dois de ordem superior", corp_rep_data, corp, c(list(DRV = four), rep_), c(list(c("DRV", "REP")), base), B = c("DRV", four), esquema = "factorial"),
  caso("com moderação", mobi, ecsi, list(OFFER = c("Quality", "Value")), c(liga(c("Image", "Expectation", "OFFER"), "Satisfaction"), list(c("Satisfaction", "Loyalty"))),
       inter = list(c("Image", "Expectation", "Satisfaction"))),
  caso("moderado pelo de ordem superior", mobi, ecsi, list(OFFER = c("Quality", "Value")), c(liga(c("Image", "OFFER"), "Satisfaction"), list(c("Satisfaction", "Loyalty"), c("Image", "Expectation"), c("Expectation", "Satisfaction"))),
       inter = list(c("Image", "OFFER", "Satisfaction"))))
writeLines(.pw_json(g), "frontend/tests/golden/_ordem.json")
