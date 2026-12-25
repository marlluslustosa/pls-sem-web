# Referências da versão 1.1: PLS consistente e esquema centroide (seminr, por
# motor.R) e índices de ajuste e HTMT2 (cSEM). Usa os casos de gera_golden.R,
# que não são alterados.
# Uso, na raiz do repositório: Rscript r/testes/gera_golden_extra.R
source("r/plsweb/inst/motor/motor.R"); suppressPackageStartupMessages(library(cSEM))
pasta <- "frontend/tests/golden"
le <- function(n) jsonlite::fromJSON(file.path(pasta, paste0(n, ".json")), simplifyVector = FALSE)
grava <- function(x, n) writeLines(.pw_json(x), file.path(pasta, paste0(n, ".json")))
nomes <- sub("\\.json$", "", list.files(pasta, "^[^_].*json$"))

variante <- function(n, mudar) {
  g <- le(n); g$spec <- utils::modifyList(g$spec, c(mudar, list(stopCriterion = 10, maxIterations = 1000)))
  roda <- function(...) { r <- jsonlite::fromJSON(plsweb_executar(.pw_json(c(list(engine = "core", spec = g$spec, data = g$data), list(...)))), simplifyVector = FALSE)
    if (!r$ok) { cat(n, ":", r$error, "\n"); return(NULL) }; r$result }
  e <- roda(action = "estimate"); if (is.null(e)) return(NULL)
  list(name = n, change = c(mudar, list(stopCriterion = 10, maxIterations = 1000)), estimate = e, rows = roda(action = "bootstrap", seed = 123, from = 1, to = 2)$rows)
}
vale <- function(l) Filter(Negate(is.null), l)
grava(vale(c(lapply(nomes, variante, list(consistent = TRUE)), lapply(nomes[c(1, 4, 6, 8:14)], variante, list(scheme = "centroid")))), "_variantes")

ajuste <- function(n, consistente) {
  g <- le(n); s <- g$spec; d <- .pw_ler(.pw_json(list(spec = s, data = g$data)))$dados
  for (j in names(d)) d[is.na(d[[j]]), j] <- mean(d[[j]], na.rm = TRUE)
  med <- vapply(s$constructs, `[[`, "", "id"); cam <- Filter(function(p) p[[1]] %in% med, s$paths)
  if (any(!med %in% unlist(cam))) return(NULL)
  txt <- c(vapply(s$constructs, function(k) paste(k$id, if (k$mode == "B" && length(k$items) > 1) "<~" else "=~", paste(unlist(k$items), collapse = "+")), ""),
           vapply(cam, function(p) paste(p[[2]], "~", p[[1]]), ""))
  r <- tryCatch(suppressWarnings(csem(d, paste(txt, collapse = "\n"), .disattenuate = consistente, .PLS_weight_scheme_inner = s$scheme, .tolerance = 1e-12, .iter_max = 5000)), error = function(e) { cat(n, conditionMessage(e), "\n"); NULL })
  if (is.null(r)) return(NULL)
  tenta <- function(x) tryCatch({ v <- suppressWarnings(x); if (is.finite(v)) v else NULL }, error = function(e) NULL)
  # O cSEM usa logaritmo de base 10 no d_G; a definição de Dijkstra e Henseler (2015) usa o natural.
  medidas <- function(sat) list(srmr = tenta(calculateSRMR(r, .saturated = sat)), dUls = tenta(calculateDL(r, .saturated = sat)), dG = tenta(calculateDG(r, .saturated = sat) * log(10)^2),
                                chi2 = tenta(calculateChiSquare(r, .saturated = sat)))
  cf <- names(which(r$Information$Model$construct_type == "Common factor")); h2 <- NULL
  if (length(cf) > 1) { h <- tryCatch(calculateHTMT(r, .type_htmt = "htmt2")$htmts, error = function(e) NULL); if (!is.null(h)) h2 <- lapply(seq_len(nrow(h)), function(i) lapply(seq_len(i), function(j) if (i != j) list(rownames(h)[i], colnames(h)[j], h[i, j]))) }
  list(name = n, consistent = consistente, saturated = medidas(TRUE), estimated = medidas(FALSE), nfi = tenta(calculateNFI(r)), rmsTheta = tenta(calculateRMSTheta(r)), gof = tenta(calculateGoF(r)),
       htmt2 = if (is.null(h2)) list() else Filter(Negate(is.null), unlist(h2, recursive = FALSE)))
}
grava(list(versions = list(seminr = as.character(packageVersion("seminr")), cSEM = as.character(packageVersion("cSEM"))),
           cases = vale(c(lapply(nomes, ajuste, FALSE), lapply(nomes, ajuste, TRUE)))), "_ajuste")

# Intervalos com correção de viés (função do próprio cSEM) e BCa, valores-p corrigidos e normal padrão.
set.seed(5); probs <- c(.025, .975)
casos <- lapply(1:4, function(i) { x <- if (i %% 2) stats::rgamma(400, 3) else stats::rnorm(300, i); t0 <- stats::quantile(x, .45 + i / 20, names = FALSE); j <- stats::rexp(60)
  bc <- cSEM:::BcCIResample(list(a = list(Resampled = matrix(x, ncol = 1), Original = c(v = t0))), probs)$a
  d <- mean(j) - j; a <- sum(d^3) / sum(d^2)^1.5 / 6; z0 <- stats::qnorm(mean(x <= t0)); z <- z0 + stats::qnorm(probs)
  list(x = x, original = t0, jack = j, bc = as.vector(bc), bca = stats::quantile(x, stats::pnorm(z0 + z / (1 - a * z)), names = FALSE)) })
p <- c(.01, .04, .03, .2, .9); z <- c(-6, -2.3, -.4, 0, .1, 1.7, 3, 5)
grava(list(cases = casos, p = p, holm = stats::p.adjust(p, "holm"), bonferroni = stats::p.adjust(p, "bonferroni"), z = z, cdf = stats::pnorm(z), q = stats::qnorm(c(1e-8, .001, .2, .5, .8, .999))), "_intervalos")
