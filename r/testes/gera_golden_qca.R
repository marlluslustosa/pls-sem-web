# Referência do fsQCA sobre os escores, com o pacote QCA.
# Uso: Rscript r/testes/gera_golden_qca.R (na raiz do repositório)
suppressPackageStartupMessages({ library(seminr); library(QCA); library(jsonlite) })
d <- as.data.frame(corp_rep_data); d[d == -99] <- NA
x <- d[, c(paste0("comp_", 1:3), paste0("like_", 1:3), "cusa", paste0("cusl_", 1:3), paste0("attr_", 1:3))]
for (j in names(x)) x[[j]][is.na(x[[j]])] <- mean(x[[j]], na.rm = TRUE)
m <- suppressMessages(estimate_pls(x, constructs(composite("C1", multi_items("comp_", 1:3)), composite("C2", multi_items("like_", 1:3)), composite("C3", single_item("cusa")), composite("C4", multi_items("cusl_", 1:3)), composite("C5", multi_items("attr_", 1:3))),
  relationships(paths(c("C1", "C2", "C3", "C5"), "C4"))))
f <- as.data.frame(lapply(as.data.frame(m$construct_scores)[paste0("C", 1:5)], function(v) { q <- quantile(v, c(.05, .5, .95)); r <- calibrate(v, thresholds = paste0("e=", q[1], ", c=", q[2], ", i=", q[3]), idm = .95); ifelse(abs(r - .5) < 1e-9, .501, r) }))
cond <- c("C1", "C2", "C3", "C5")
uma <- function(y, incl, pri, casos = 3) {
  t <- truthTable(f, outcome = y, conditions = paste(cond, collapse = ","), incl.cut = incl, n.cut = casos, pri.cut = pri)
  sol <- function(...) { s <- minimize(t, details = TRUE, ...); ic <- s$IC; if (!is.null(ic$overall)) list(terms = I(rownames(ic$individual[[1]]$incl.cov)), incl = ic$individual[[1]]$incl.cov, all = ic$individual[[1]]$sol.incl.cov, n = length(s$solution)) else list(terms = I(rownames(ic$incl.cov)), incl = ic$incl.cov, all = ic$sol.incl.cov, n = 1) }
  tt <- t$tt[t$tt$OUT != "?", ]
  list(rows = data.frame(bits = colSums(t(apply(tt[cond], 2, as.numeric)) * 2^(0:3)), n = as.numeric(tt$n), incl = as.numeric(tt$incl), pri = as.numeric(tt$PRI), out = as.numeric(tt$OUT)), full = sol(), lean = sol(include = "?"))
}
nec <- lapply(cond, function(k) { a <- pof(paste0(k, " <- C4"), data = f)$incl.cov; b <- pof(paste0("~", k, " <- C4"), data = f)$incl.cov; c(a$inclN, a$covN, b$inclN, b$covN) })
# Com mais casos por linha sobram combinações sem dados: a solução enxuta difere da completa.
cortes <- list(c(.8, .5, 9), c(.8, .5, 14), c(.9, .6, 9), c(.9, .7, 14), c(.93, .6, 9))
out <- list(sparse = lapply(cortes, function(k) list(cut = k, high = uma("C4", k[1], k[2], k[3]), low = tryCatch(uma("~C4", k[1], k[2], k[3]), error = function(e) NULL))), data = unname(lapply(x, function(v) v)), fuzzy = unname(as.list(f)), high = uma("C4", .8, .5), low = uma("~C4", .8, .5), necessity = nec)
writeLines(toJSON(out, digits = NA, auto_unbox = TRUE), "frontend/tests/golden/_qca.json")
for (k in out$sparse) cat(k$cut, "| completa", k$high$full$terms, "| enxuta", k$high$lean$terms, "| n", k$high$lean$n, "\n        baixo", k$low$full$terms, "| enxuta", k$low$lean$terms, "| n", k$low$lean$n, "\n")
