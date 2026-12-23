# Gera os valores de referência dos testes do núcleo, calculados pelo seminr.
# Uso, na raiz do repositório: Rscript r/testes/gera_golden.R
source("r/plsweb/inst/motor/motor.R")
saida <- "frontend/tests/golden"

# caso(): medida = lista nome -> itens; formativos em `B`; inter = lista de c(iv, moderador, alvo).
caso <- function(nome, dados, medida, caminhos, B = character(), inter = list(), esquema = "path",
                 ausentes = "mean", boot = 4, predicao = list(list(technique = "direct", reps = 1))) {
  itens <- unlist(medida, use.names = FALSE); x <- stats::setNames(paste0("x", seq_along(itens)), itens)
  k <- stats::setNames(paste0("c", seq_along(medida)), names(medida))
  pares <- unique(lapply(inter, function(i) i[1:2]))
  idi <- function(i) paste0("i", which(vapply(pares, function(p) identical(p, i[1:2]), NA)))
  spec <- list(indicators = as.list(unname(x)),
    constructs = lapply(names(medida), function(n) list(id = k[[n]], mode = if (n %in% B) "B" else "A", items = as.list(unname(x[medida[[n]]])))),
    interactions = lapply(seq_along(pares), function(j) list(id = paste0("i", j), iv = k[[pares[[j]][1]]], moderator = k[[pares[[j]][2]]])),
    paths = c(lapply(caminhos, function(p) list(k[[p[1]]], k[[p[2]]])), lapply(inter, function(i) list(idi(i), k[[i[3]]]))),
    scheme = esquema, missing = ausentes, maxIterations = 300, stopCriterion = 7)
  col <- lapply(itens, function(i) { v <- as.numeric(dados[[i]]); v[v == -99] <- NA; v })
  roda <- function(...) { r <- jsonlite::fromJSON(plsweb_executar(.pw_json(c(list(engine = "core", spec = spec, data = col), list(...)))), simplifyVector = FALSE)
    if (!r$ok) stop(nome, ": ", r$error); r$result }
  out <- list(name = nome, spec = spec, data = col, estimate = roda(action = "estimate"),
    bootstrap = list(seed = 123, rows = roda(action = "bootstrap", seed = 123, from = 1, to = boot)$rows),
    predict = lapply(predicao, function(p) roda(action = "predict", seed = 7, folds = 5, reps = p$reps, technique = p$technique)))
  writeLines(.pw_json(out), file.path(saida, paste0(nome, ".json"))); cat(nome, "ok\n"); invisible(out)
}
mi <- function(p, n) paste0(p, n)
cr <- list(COMP = mi("comp_", 1:3), LIKE = mi("like_", 1:3), CUSA = "cusa", CUSL = mi("cusl_", 1:3))
ce <- c(list(QUAL = mi("qual_", 1:8), PERF = mi("perf_", 1:5), CSOR = mi("csor_", 1:5), ATTR = mi("attr_", 1:3)), cr)
liga <- function(de, para) unlist(lapply(de, function(a) lapply(para, function(b) c(a, b))), recursive = FALSE)
ps <- c(liga(c("COMP", "LIKE"), c("CUSA", "CUSL")), list(c("CUSA", "CUSL")))
pe <- c(liga(c("QUAL", "PERF", "CSOR", "ATTR"), c("COMP", "LIKE")), ps)
duas <- list(list(technique = "direct", reps = 1), list(technique = "earliest", reps = 2))
infl <- list(SIC = mi("sic_", 1:7), PL = mi("pl_", 1:4), PQ = mi("pq_", 1:4), PI = mi("pi_", 1:5), WTP = "wtp", PIC = mi("pic_", 1:5))
pinfl <- c(liga("SIC", c("PL", "PQ", "PI")), liga(c("PL", "PQ", "PIC"), "PI"), list(c("PI", "WTP")))
ecsi <- list(Image = mi("IMAG", 1:5), Expectation = mi("CUEX", 1:3), Quality = mi("PERQ", 1:7), Value = mi("PERV", 1:2),
             Satisfaction = mi("CUSA", 1:3), Complaints = "CUSCO", Loyalty = mi("CUSL", 1:3))
pecsi <- c(liga("Image", c("Expectation", "Satisfaction", "Loyalty")), liga("Expectation", c("Quality", "Value", "Satisfaction")),
           liga("Quality", c("Value", "Satisfaction")), list(c("Value", "Satisfaction")), liga("Satisfaction", c("Complaints", "Loyalty")), list(c("Complaints", "Loyalty")))
F <- c("QUAL", "PERF", "CSOR", "ATTR")
caso("corp-simples", corp_rep_data, cr, ps, predicao = duas)
caso("corp-estendido", corp_rep_data, ce, pe, B = F, predicao = duas)
caso("corp-fatorial", corp_rep_data, ce, pe, B = F, esquema = "factorial", boot = 2)
caso("corp-casos", corp_rep_data, cr, ps, ausentes = "casewise")
caso("influenciadores", influencer_data, infl, pinfl, B = "SIC", inter = list(c("PQ", "PIC", "PI")), predicao = duas)
caso("ecsi", mobi, ecsi, pecsi, predicao = duas)
caso("ecsi-duas-moderacoes", mobi, ecsi[c("Image", "Expectation", "Value", "Satisfaction", "Loyalty")],
     c(liga(c("Image", "Expectation", "Value"), "Satisfaction"), liga(c("Satisfaction", "Image", "Value"), "Loyalty")),
     inter = list(c("Image", "Value", "Satisfaction"), c("Image", "Value", "Loyalty"), c("Expectation", "Value", "Satisfaction")))
# Modelos sorteados: grafo, blocos, modos, ponderação, ausentes e moderação ao acaso.
for (s in 1:14) { set.seed(1000 + s); k <- sample(2:6, 1); n <- sample(70:140, 1); nomes <- LETTERS[seq_len(k)]
  g <- which(upper.tri(diag(k)), arr.ind = TRUE); g <- g[stats::runif(nrow(g)) < .6, , drop = FALSE]
  for (j in 2:k) if (!any(g[, 2] == j | g[, 1] == j)) g <- rbind(g, c(1, j)); if (!any(g == 1)) g <- rbind(g, c(1, 2))
  L <- matrix(stats::rnorm(n * k), n); for (j in 2:k) for (a in g[g[, 2] == j, 1]) L[, j] <- L[, j] + stats::runif(1, -.4, .8) * L[, a]
  tam <- sample(1:4, k, TRUE); med <- lapply(seq_len(k), function(j) paste0(nomes[j], seq_len(tam[j]))); names(med) <- nomes
  d <- as.data.frame(do.call(cbind, lapply(seq_len(k), function(j) round(L[, j] * stats::runif(1, .6, 1.4) + matrix(stats::rnorm(n * tam[j], 3, .9), n), 2)))); names(d) <- unlist(med)
  if (s %% 2) for (z in 1:5) d[sample(n, 1), sample(ncol(d), 1)] <- NA
  B <- nomes[tam > 1 & stats::runif(k) < .35]; duplo <- as.integer(names(which(table(g[, 2]) >= 2))); inter <- list()
  if (s %% 3 == 0 && length(duplo)) { y <- duplo[1]; a <- g[g[, 2] == y, 1]; inter <- list(nomes[c(a[1], a[2], y)]) }
  caso(sprintf("sorteado-%02d", s), d, med, lapply(seq_len(nrow(g)), function(i) nomes[g[i, ]]), B = B, inter = inter, esquema = if (s %% 4 == 0) "factorial" else "path",
       predicao = list(list(technique = if (s %% 2) "direct" else "earliest", reps = 1)), boot = 3) }
# Sem moderação e com uma repetição, a predição deste motor é a do seminr.
local({ m <- .pw_ler(.pw_json(c(jsonlite::fromJSON(file.path(saida, "corp-estendido.json"), simplifyVector = FALSE)[c("spec", "data")], list(action = "predict"))))
  source("docs/spike-v1/shim.R", local = TRUE); mod <- .pw_estimar(m); set.seed(7)
  s <- summary(suppressMessages(predict_pls(mod, technique = predict_DA, noFolds = 5, cores = NULL)))
  g <- jsonlite::fromJSON(file.path(saida, "corp-estendido.json"), simplifyVector = FALSE)$predict[[1]]$items
  id <- vapply(g, `[[`, "", "indicator"); val <- function(k) vapply(g, `[[`, 0, k)
  d <- max(abs(val("plsRmse") - s$PLS_out_of_sample["RMSE", id]), abs(val("lmMae") - s$LM_out_of_sample["MAE", id]))
  cat("predict_pls x motor.R, dif max:", d, "\n"); stopifnot(d < 1e-9) })
# Dados dos exemplos da interface.
for (d in c("corp_rep_data", "influencer_data", "mobi")) { x <- get(d)
  writeLines(.pw_json(list(columns = lapply(names(x), function(n) { v <- as.numeric(x[[n]]); v[v == -99] <- NA; list(name = n, values = v) }))), file.path("frontend/public/examples", paste0(d, ".json"))) }
# Posições de cut() e sample(), que o núcleo reproduz.
g <- list(); for (n in c(7, 10, 11, 23, 50, 101, 222, 250, 344)) for (k in c(2, 3, 5, 7, 10)) if (n >= k) g[[length(g) + 1]] <- list(n = n, k = k, g = cut(seq(1, n), breaks = k, labels = FALSE))
set.seed(42); writeLines(.pw_json(list(cut = g, perm = sample(344, 344), boot = sample.int(1000, replace = TRUE), perm2 = sample(65), t = list(q = c(.5, 1.96, 6.3), p = 2 * stats::pt(-c(.5, 1.96, 6.3), 49)))), file.path(saida, "_r.json"))
