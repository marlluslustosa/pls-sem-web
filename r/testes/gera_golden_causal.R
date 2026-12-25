# Referências do MatchIt, sandwich, sensemakr e fixest para causa e efeito. Rodar na raiz do projeto.
suppressMessages({library(MatchIt); library(sandwich); library(sensemakr); library(fixest); library(jsonlite)}); data(lalonde)
r <- list(); d <- lalonde; d$race <- as.character(d$race)
r$dados <- c(as.list(d))
f <- treat ~ age + educ + race + married + nodegree + re74 + re75
m <- matchit(f, d, distance = "glm", link = "linear.logit", caliper = .2)
r$pares <- nrow(na.omit(m$match.matrix)); r$escore <- unname(m$distance)
r$par <- unname(match(m$match.matrix[, 1], rownames(d)))
s <- summary(m); r$antes <- as.list(s$sum.all[, 3]); r$depois <- as.list(s$sum.matched[, 3])
ef <- function(b, ep, gl) list(b = b, ep = ep, p = 2 * pt(-abs(b / ep), gl), gl = gl)
md <- match.data(m); a <- lm(re78 ~ treat + age + educ + race + married + nodegree + re74 + re75, md)
r$pareado <- ef(coef(a)[["treat"]], sqrt(vcovCL(a, md$subclass)["treat", "treat"]), r$pares - 1)
g <- lm(re78 ~ treat + age + educ + race + married + nodegree + re74 + re75, d); r$ajustado <- ef(coef(g)[["treat"]], sqrt(vcovHC(g)["treat", "treat"]), g$df.residual)
h <- lm(re78 ~ treat, d); r$bruto <- ef(coef(h)[["treat"]], sqrt(vcovHC(h)["treat", "treat"]), h$df.residual)
k <- sensemakr(g, "treat", benchmark_covariates = c("age", "educ", "married", "nodegree", "re74", "re75")); r$rv <- k$sensitivity_stats$rv_q; r$rva <- k$sensitivity_stats$rv_qa
r$marcas <- as.list(k$bounds[c("bound_label", "r2dz.x", "r2yz.dx", "adjusted_estimate")])
# Diferenças em diferenças, simuladas.
set.seed(5); n <- 160; grupo <- rep(0:1, c(90, 70)); u <- rnorm(n); idade <- round(rnorm(n, 35, 8) + 3 * grupo)
w <- sapply(1:4, function(t) round(5 + u + .3 * t + .5 * grupo + (t > 2) * grupo * .8 + .01 * t * idade + rnorm(n), 3)); colnames(w) <- paste0("m", 1:4); dw <- data.frame(w, grupo, idade); r$dd_dados <- as.list(dw)
dl <- data.frame(id = rep(1:n, 4), t = rep(1:4, each = n), y = c(w), grupo = rep(grupo, 4))
e <- feols(y ~ i(t, grupo, ref = 2) | id + t, dl, cluster = ~id); V <- vcov(e, ssc = ssc(K.adj = FALSE, G.adj = FALSE)) * n / (n - 2)
r$dd_passos <- unname(coef(e)); r$dd_w <- V[1, 1]^-1 * coef(e)[[1]]^2
p2 <- feols(y ~ i(t >= 3, grupo, ref = FALSE) | id + t, dl); r$dd_b <- coef(p2)[[1]]
dw$dif <- (dw$m3 + dw$m4) / 2 - (dw$m1 + dw$m2) / 2
q <- lm(dif ~ grupo, dw); r$dd <- ef(coef(q)[["grupo"]], sqrt(vcovHC(q)["grupo", "grupo"]), q$df.residual); q <- lm(dif ~ grupo + idade, dw); r$dd_x <- ef(coef(q)[["grupo"]], sqrt(vcovHC(q)["grupo", "grupo"]), q$df.residual)
write_json(r, "frontend/tests/golden/_causal.json", digits = 10, auto_unbox = TRUE)
