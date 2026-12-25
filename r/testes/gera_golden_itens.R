# Referências para perguntas que mudam entre grupos: glm e polr (DIF), sirt (alinhamento) e lavaan (dMACS).
# Rodar na raiz do projeto.
suppressMessages({library(MASS); library(lavaan); library(sirt); library(jsonlite)})
set.seed(11); n <- c(150, 170, 140, 160); g <- rep(1:4, n); N <- length(g)
f <- rnorm(N, c(0, .3, -.4, .6)[g], c(1, 1.2, .9, 1)[g]); J <- 6; l <- c(.8, .9, .7, .75, .85, .6)
x <- sapply(1:J, function(j) { nu <- 3 + if (j == 3) .9 * (g == 2) else 0; la <- l[j] + if (j == 5) -.4 * (g == 4) else 0; pmin(5, pmax(1, round(nu + la * f + rnorm(N, 0, .7)))) })
colnames(x) <- paste0("i", 1:J); b <- (x > 3) * 1
nag <- function(l, l0, N) (1 - exp(2 * (l0 - l) / N)) / (1 - exp(2 * l0 / N))
dif <- function(x, g) { G <- factor(g); fora <- integer(); repeat {
  r <- sapply(seq_len(ncol(x)), function(j) { z <- as.numeric(scale(rowSums(x[, setdiff(seq_len(ncol(x)), setdiff(fora, j))]))); y <- factor(x[, j])
    m <- if (nlevels(y) == 2) lapply(list(y ~ 1, y ~ z, y ~ z + G, y ~ z * G), glm, family = binomial, epsilon = 1e-14) else lapply(list(y ~ 1, y ~ z, y ~ z + G, y ~ z * G), function(h) polr(h, control = list(reltol = 1e-15, maxit = 1000)))
    k <- sapply(m, function(v) as.numeric(logLik(v))); d <- nlevels(G) - 1
    c(p = pchisq(2 * (k[4] - k[2]), 2 * d, lower = FALSE), u = pchisq(2 * (k[3] - k[2]), d, lower = FALSE), nu = pchisq(2 * (k[4] - k[3]), d, lower = FALSE), stat = 2 * (k[4] - k[2]), r2 = nag(k[4], k[1], nrow(x)) - nag(k[2], k[1], nrow(x))) })
  h <- p.adjust(r[1, ], "holm"); novo <- setdiff(which(h < .05 & r[5, ] >= .035), fora); if (!length(novo) || ncol(x) - length(fora) <= 2) return(list(r = t(r), holm = h, fora = which(h < .05 & r[5, ] >= .035))); fora <- c(fora, novo[which.max(r[5, novo])]) } }
s <- list(x = as.list(as.data.frame(x)), g = g, ordem = dif(x, g), sim = dif(b, g), dois = dif(x[g < 3, ], g[g < 3]))
p <- t(sapply(1:4, function(k) { v <- parameterEstimates(cfa(paste("f =~", paste(colnames(x), collapse = "+")), as.data.frame(x[g == k, ]), std.lv = TRUE, meanstructure = TRUE)); c(v$est[v$op == "=~"], v$est[v$op == "~1"][1:J]) }))
La <- p[, 1:J]; Nu <- p[, J + 1:J]; a <- invariance.alignment(La, Nu, wgt = matrix(sqrt(n), 4, J), align.pow = c(.5, .5), eps = .001, fixed = TRUE, control = list(maxit = 5000, factr = 10))
s$alinha <- list(carga = La, inter = Nu, media = a$pars$alpha0, dp = a$pars$psi0, f = a$fopt)
# dMACS: âncora que deixa a menor mediana, por integração numérica.
d <- subset(HolzingerSwineford1939, select = c(school, x1, x2, x3, x4, x5, x6)); m <- cfa("v =~ x1+x2+x3\nt =~ x4+x5+x6", d, group = "school", std.lv = TRUE)
e <- lavInspect(m, "est"); q <- lavInspect(m, "nobs"); nm <- lavInspect(m, "group.label"); sx <- sapply(nm, function(k) sapply(d[d$school == k, -1], sd)); sp <- (sx %*% (q - 1)) / (sum(q) - 2)
s$dmacs <- unlist(lapply(1:2, function(j) { i <- (j - 1) * 3 + 1:3; l1 <- e[[1]]$lambda[i, j]; l2 <- e[[2]]$lambda[i, j]; n1 <- e[[1]]$nu[i]; n2 <- e[[2]]$nu[i]; best <- NULL
  for (a in 1:3) { k <- l2[a] / l1[a]; mu <- (n2[a] - n1[a]) / l1[a]; L2 <- l2 / k; N2 <- n2 - L2 * mu
    v <- sapply(1:3, function(h) sqrt(integrate(function(t) (n1[h] - N2[h] + (l1[h] - L2[h]) * t)^2 * dnorm(t, mu, k), mu - 12 * k, mu + 12 * k, rel.tol = 1e-12)$value) / sp[i[h]]); v[a] <- 0
    if (is.null(best) || median(v[-a]) < median(best[best != 0])) best <- v }
  best }))
s$hs <- as.list(d); s$escolas <- nm
write_json(s, "frontend/tests/golden/_itens.json", digits = 10, auto_unbox = TRUE)
print(s$ordem$holm); print(s$ordem$r); print(s$ordem$fora); print(s$sim$r); print(s$sim$fora); print(s$dois$r); print(a$pars); print(s$dmacs)
