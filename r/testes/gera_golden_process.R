# Referências de mediação e moderação com variáveis observadas: lm e reamostragem na mesma ordem do núcleo.
library(jsonlite)
a <- fromJSON("frontend/public/examples/corp_rep_data.json")$columns
d <- as.data.frame(setNames(a$values, a$name)); d[d == -99] <- NA
d <- na.omit(d[c("comp_1", "like_1", "cusa", "cusl_1", "servicetype", "qual_1")])
names(d) <- c("x", "m1", "m2", "y", "g", "w")
n <- nrow(d); B <- 200
sorteio <- lapply(1:B, function(k) { set.seed(123 + k); sample.int(n, replace = TRUE) })
faixa <- function(f) { v <- sapply(sorteio, function(i) f(d[i, ])); v <- matrix(v, ncol = B); unname(cbind(f(d), t(apply(v, 1, quantile, c(.025, .975))))) }
cf <- function(m) unname(coef(summary(m)))
co <- function(f, d) coef(lm(f, d))
v <- mean(d$w) + c(-1, 0, 1) * sd(d$w)
saida <- list(data = as.list(d))
saida$paralelo <- list(eq = list(cf(lm(m1 ~ x + g, d)), cf(lm(m2 ~ x + g, d)), cf(lm(y ~ x + m1 + m2 + g, d))), total = cf(lm(y ~ x + g, d))[2, ],
  ind = faixa(function(d) { a1 <- co(m1 ~ x + g, d)["x"]; a2 <- co(m2 ~ x + g, d)["x"]; b <- co(y ~ x + m1 + m2 + g, d); unname(c(a1 * b["m1"], a2 * b["m2"], a1 * b["m1"] + a2 * b["m2"])) }))
saida$serie <- faixa(function(d) { a1 <- co(m1 ~ x, d)["x"]; a <- co(m2 ~ x + m1, d); b <- co(y ~ x + m1 + m2, d); r <- unname(c(a1 * b["m1"], a["x"] * b["m2"], a1 * a["m1"] * b["m2"])); c(r, sum(r)) })
saida$primeiro <- faixa(function(d) { a <- co(m1 ~ x * w, d); b <- co(y ~ x + m1, d); unname(c((a["x"] + a["x:w"] * v) * b["m1"], a["x:w"] * b["m1"])) })
saida$segundo <- faixa(function(d) { a <- co(m1 ~ x, d); b <- co(y ~ x + m1 * w, d); unname(c((b["m1"] + b["m1:w"] * v) * a["x"], b["m1:w"] * a["x"])) })
m <- lm(y ~ x * w, d); V <- vcov(m); b <- coef(m); gl <- df.residual(m)
ep <- sqrt(V["x", "x"] + 2 * v * V["x", "x:w"] + v^2 * V["x:w", "x:w"]); ef <- b["x"] + b["x:w"] * v
tc <- qt(.975, gl)
f <- function(z) abs(b["x"] + b["x:w"] * z) / sqrt(V["x", "x"] + 2 * z * V["x", "x:w"] + z^2 * V["x:w", "x:w"]) - tc
g <- seq(min(d$w), max(d$w), length.out = 4001); s <- sign(sapply(g, f)); k <- which(diff(s) != 0)
saida$moderacao <- list(eq = cf(m), ef = unname(cbind(ef, ep, 2 * pt(-abs(ef / ep), gl))), jn = unname(sapply(k, function(i) uniroot(f, g[c(i, i + 1)], tol = 1e-12)$root)), sig = mean(sapply(d$w, f) > 0))
mg <- lm(y ~ x * g, d); saida$binario <- unname(c(coef(mg)["x"] + coef(mg)["x:g"] * 1:2))
write_json(saida, "frontend/tests/golden/_process.json", digits = 15, auto_unbox = TRUE)
