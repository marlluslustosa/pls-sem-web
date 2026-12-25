# Exame dos dados: Little (naniar), Mardia (psych), Mahalanobis e Shapiro-Wilk (stats); médias por EM (norm).
# Uso: RREF=<biblioteca com naniar e norm> Rscript r/testes/gera_golden_exame.R (na raiz do repositório)
if (nzchar(Sys.getenv("RREF"))) .libPaths(c(Sys.getenv("RREF"), .libPaths()))
library(jsonlite)
a <- fromJSON("frontend/public/examples/corp_rep_data.json")$columns
d <- as.data.frame(setNames(a$values, a$name)); d[d == -99] <- NA
d <- d[c("cusa", "cusl_1", "cusl_2", "cusl_3", "comp_1", "like_1")]
set.seed(4); for (v in names(d)[2:5]) d[sample(nrow(d), 25), v] <- NA; d[3:9, "like_1"] <- NA
m <- as.data.frame(naniar::mcar_test(d))
x <- na.omit(d); k <- psych::mardia(x, plot = FALSE)
D <- mahalanobis(x, colMeans(x), cov(x))
s <- norm::prelim.norm(as.matrix(d)); th <- norm::getparam.norm(s, norm::em.norm(s, showits = FALSE, criterion = 1e-12, maxits = 10000))
imp <- function() { # valor esperado de cada ausente, dadas as respostas do caso
  o <- as.matrix(d); for (i in seq_len(nrow(o))) { g <- is.na(o[i, ]); if (any(g) && !all(g)) o[i, g] <- th$mu[g] + th$sigma[g, !g, drop = FALSE] %*% solve(th$sigma[!g, !g]) %*% (o[i, !g] - th$mu[!g]) }; o }
saida <- list(data = lapply(d, identity), little = list(stat = m$statistic, df = m$df, p = m$p.value, patterns = m$missing.patterns), mu = th$mu, sigma = th$sigma,
  mardia = list(b1 = k$b1p, skew = k$skew, p1 = k$p.skew, b2 = k$b2p, z = k$kurtosis, p2 = k$p.kurt), D = unname(D), linhas = as.integer(rownames(x)),
  w = unname(sapply(d, function(v) shapiro.test(v)$statistic)), pw = unname(sapply(d, function(v) shapiro.test(v)$p.value)), imp = unname(imp()[is.na(d)]))
write_json(saida, "frontend/tests/golden/_exame.json", digits = 15, auto_unbox = TRUE, na = "null"); str(saida[c("little", "mardia")])
