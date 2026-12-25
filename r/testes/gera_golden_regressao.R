# Referências das regressões: base do R, MASS, nnet, sandwich e lmtest.
library(MASS); library(jsonlite)
tem <- function(p) requireNamespace(p, quietly = TRUE)
stopifnot(tem("nnet"), tem("sandwich"), tem("lmtest"))
tab <- function(s) unname(as.matrix(s))
saida <- list()

d <- na.omit(airquality)
d$quente <- ifelse(d$Temp > 80, "sim", "nao")
m0 <- lm(Ozone ~ Wind, d); m <- lm(Ozone ~ Wind + Temp + quente, d)
a <- anova(m0, m)
saida$linear <- list(
  data = list(Ozone = d$Ozone, Wind = d$Wind, Temp = d$Temp, quente = d$quente),
  coef = tab(coef(summary(m))), ci = tab(confint(m)), r2 = summary(m)$r.squared, adj = summary(m)$adj.r.squared, sigma = sigma(m),
  f = unname(summary(m)$fstatistic), aic = AIC(m), bic = BIC(m),
  hc3 = unname(sqrt(diag(sandwich::vcovHC(m, type = "HC3")))), bp = unname(c(lmtest::bptest(m)$statistic, lmtest::bptest(m)$p.value)),
  sw = unname(c(shapiro.test(resid(m))$statistic, shapiro.test(resid(m))$p.value)), dw = unname(lmtest::dwtest(m)$statistic),
  cook = c(max(cooks.distance(m)), which.max(cooks.distance(m))), vif = unname(diag(solve(cor(model.matrix(m)[, -1])))),
  added = c(summary(m0)$r.squared, a$F[2], a$`Pr(>F)`[2]))

ll <- function(m, m0, extra = 0) list(coef = tab(coef(summary(m))), logLik = as.numeric(logLik(m)), null = as.numeric(logLik(m0)), aic = AIC(m), bic = BIC(m))
b <- birthwt
g <- glm(low ~ age + lwt + factor(race) + smoke, binomial, b, epsilon = 1e-14, maxit = 100)
pr <- fitted(g); auc <- mean(outer(pr[b$low == 1], pr[b$low == 0], ">") + 0.5 * outer(pr[b$low == 1], pr[b$low == 0], "=="))
saida$logistic <- c(list(data = as.list(b[c("low", "age", "lwt", "race", "smoke")]), auc = auc, hits = unname(unclass(table(b$low, pr > 0.5)))), ll(g, update(g, . ~ 1)))
p <- glm(ftv ~ age + lwt + smoke, poisson, b, epsilon = 1e-14, maxit = 100)
saida$poisson <- c(list(data = as.list(b[c("ftv", "age", "lwt", "smoke")]), dispersion = sum(resid(p, "pearson")^2) / p$df.residual), ll(p, update(p, . ~ 1)))
nb <- glm.nb(Days ~ Sex + Age, quine, control = glm.control(epsilon = 1e-14, maxit = 200))
saida$negbin <- c(list(data = lapply(quine[c("Days", "Sex", "Age")], function(x) if (is.factor(x)) as.character(x) else x), theta = nb$theta), ll(nb, glm.nb(Days ~ 1, quine, control = glm.control(epsilon = 1e-14, maxit = 200))))
i <- iris[iris$Species != "setosa" | seq_len(150) %% 2 == 0, ]
set.seed(1); i$grupo <- c("a", "b", "c")[1 + (i$Sepal.Length + rnorm(nrow(i)) > 5.5) + (i$Sepal.Width + rnorm(nrow(i)) > 3.2)]
mu <- nnet::multinom(grupo ~ Sepal.Length + Sepal.Width, i, trace = FALSE, reltol = 1e-16, abstol = 1e-14, maxit = 5000)
saida$multinomial <- list(data = list(grupo = i$grupo, sl = i$Sepal.Length, sw = i$Sepal.Width), b = unname(coef(mu)), se = unname(summary(mu)$standard.errors), logLik = as.numeric(logLik(mu)), null = as.numeric(logLik(nnet::multinom(grupo ~ 1, i, trace = FALSE))), aic = AIC(mu))
i$ordem <- factor(i$grupo, ordered = TRUE)
po <- polr(ordem ~ Sepal.Length + Sepal.Width, i, Hess = TRUE, control = list(reltol = 1e-15, maxit = 1000))
saida$ordinal <- list(data = list(ordem = match(i$grupo, c("a", "b", "c")), sl = i$Sepal.Length, sw = i$Sepal.Width), coef = tab(coef(summary(po))), logLik = as.numeric(logLik(po)), aic = AIC(po))
set.seed(5)
saida$shapiro <- lapply(c(3, 4, 5, 8, 11, 12, 30, 300, 4000), function(n) { x <- round(rexp(n) + rnorm(n), 3); s <- shapiro.test(x); list(x = x, w = unname(s$statistic), p = s$p.value) })
arquivo <- file.path("frontend", "tests", "golden", "_regression.json")
write_json(saida, arquivo, digits = 15, auto_unbox = TRUE)
