# Referências para acordo (lm e RSA), duplas (lavaan) e ordem esperada (restriktor). Rodar na raiz do projeto.
suppressMessages({library(RSA); library(lavaan); library(restriktor); library(jsonlite)})
set.seed(5); n <- 260; x <- rnorm(n, 4, 1); y <- .4 * x + rnorm(n, 2.6, 1); w <- 5 + .2 * (x + y) - .4 * (x - y)^2 + rnorm(n); k <- rnorm(n)
d <- data.frame(w, x, y, k); m <- mean(c(x, y)); d$X <- x - m; d$Y <- y - m
s <- list(dados = as.list(d[1:4])); f <- lm(w ~ X + Y + I(X^2) + I(X * Y) + I(Y^2) + k, d); g <- lm(w ~ X + Y + k, d)
v <- vcov(f); r <- RSA.ST(coef(f)[2], coef(f)[3], coef(f)[4], coef(f)[5], coef(f)[6], SE = setNames(sqrt(diag(v))[2:6], c("x", "y", "x2", "xy", "y2")), COV = c(x_y = v[2, 3], x2_y2 = v[4, 6], x2_xy = v[4, 5], y2_xy = v[5, 6]), df = f$df.residual)
print(r$SP); a <- anova(g, f); s$rsa <- list(b = unname(coef(f)[2:6]), ep = unname(sqrt(diag(v))[2:6]), a = r$SP$estimate, ep_a = r$SP$SE, p_a = r$SP$p.value, F = a$F[2], p = a$`Pr(>F)`[2], r2 = c(summary(g)$r.squared, summary(f)$r.squared))
n <- 200; x1 <- rnorm(n); x2 <- .4 * x1 + rnorm(n); e <- rnorm(n); y1 <- 1 + .5 * x1 + .3 * x2 + e + rnorm(n); y2 <- 2 + .4 * x2 + .1 * x1 + .5 * e + rexp(n)
z <- data.frame(y1, y2, x1, x2); s$dupla_dados <- as.list(z)
h <- sem("y1 ~ a1*x1 + p1*x2\ny2 ~ p2*x1 + a2*x2\ny1 ~~ y2; x1 ~~ x2; x1 ~~ x1; x2 ~~ x2; x1 ~ 1; x2 ~ 1", z, estimator = "MLR", fixed.x = FALSE, meanstructure = TRUE); p <- parameterEstimates(h, standardized = TRUE)[1:4, ]
q <- lavTestWald(h, "a1 == a2\np1 == p2"); s$dupla <- list(b = p$est, ep = p$se, std = p$std.all, wald = q$stat, p = q$p.value, r2 = unname(lavInspect(h, "r2")))
u <- sem("y1 ~ a*x1 + p*x2\ny2 ~ p*x1 + a*x2\ny1 ~~ y2; x1 ~~ x2; y1 ~~ v*y1; y2 ~~ v*y2; x1 ~~ w*x1; x2 ~~ w*x2; y1 ~ i*1; y2 ~ i*1; x1 ~ j*1; x2 ~ j*1", z, estimator = "MLR", fixed.x = FALSE, meanstructure = TRUE)
p <- parameterEstimates(u)[1:2, ]; s$igual <- list(b = p$est, ep = p$se, qui = unname(fitMeasures(u, "chisq.scaled")), gl = unname(fitMeasures(u, "df")), p = unname(fitMeasures(u, "pvalue.scaled")))
g <- rep(1:4, c(30, 45, 25, 40)); o <- rnorm(140, c(3, 3.5, 3.3, 3.9)[g]); l <- lm(o ~ 0 + factor(g)); names(l$coefficients) <- paste0("g", 1:4)
D <- data.frame(o, g = factor(g)); l <- lm(o ~ 0 + g, D); s$ordem_dados <- list(o = o, g = g)
s$ordem <- lapply(c(up = "<", down = ">"), function(k) { h <- paste(paste0("g", 1:3, k, "g", 2:4), collapse = "; "); lapply(c(a = "A", b = "B"), function(t) { v <- iht(l, constraints = h, type = t); list(stat = as.numeric(v$Ts), p = as.numeric(v$pvalue)) }) })
str(s$ordem); str(s$dupla); str(s$igual); write_json(s, "frontend/tests/golden/_pares.json", digits = 10, auto_unbox = TRUE)
