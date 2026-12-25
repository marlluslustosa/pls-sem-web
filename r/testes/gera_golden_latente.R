# Referências do mclust, poLCA e ltm para tipos de pessoas e TRI. Rodar na raiz do projeto.
suppressMessages({library(mclust); library(poLCA); library(ltm); library(jsonlite)})
r <- list(); x <- iris[, 1:4]; names(x) <- paste0("v", 1:4); r$perfil_dados <- as.list(x); r$perfil <- list()
for (m in c("EEI", "VVI")) for (k in 1:4) { b <- NULL; set.seed(k)
  for (t in 1:40) { z <- unmap(if (k == 1) rep(1, 150) else sample(k, 150, TRUE)); f <- if (t == 1) Mclust(x, k, m, verbose = FALSE) else me(x, m, z, control = emControl(tol = 1e-12, itmax = 5000)); if (t == 1) f <- me(x, m, f$z, control = emControl(tol = 1e-12, itmax = 5000)); if (is.null(b) || isTRUE(f$loglik > b$loglik)) b <- f }
  o <- order(-b$parameters$pro); r$perfil[[paste0(m, k)]] <- list(ll = b$loglik, pro = b$parameters$pro[o], medias = unname(t(as.matrix(b$parameters$mean))[o, , drop = FALSE])) }
data(carcinoma); r$classe_dados <- as.list(carcinoma - 1); set.seed(2)
r$classe <- lapply(2:4, function(k) { m <- poLCA(cbind(A, B, C, D, E, F, G) ~ 1, carcinoma, nclass = k, nrep = 40, tol = 1e-12, maxiter = 10000, verbose = FALSE); o <- order(-m$P); list(ll = m$llik, bic = m$bic, aic = m$aic, par = m$npar, P = m$P[o], prob = lapply(m$probs, function(p) unname(p[o, ]))) })
ct <- list(GHk = 101); d <- as.data.frame(lapply(Science[c(1, 3, 4, 7)], as.integer)); r$tri_dados <- as.list(d)
sai <- function(g) { list(ll = as.numeric(logLik(g)), aic = AIC(g), coef = lapply(coef(g), unname)) }
cg <- list(GHk = 41, iter.qN = 1000, reltol = 1e-12); g <- grm(d, control = cg); h <- grm(d, constrained = TRUE, control = cg); r$grm <- sai(g); r$grm_igual <- sai(h)
r$margem <- { q <- capture.output(print(margins(g))); m <- margins(g); m2 <- lapply(m$margins, function(k) unname(k$TotalResid)); list(txt = q, v = unlist(m2)) }
r$lsat <- as.list(as.data.frame(lapply(LSAT, as.integer))); l <- ltm(LSAT ~ z1, control = ct); a <- summary(l)$coefficients; r$dois <- list(ll = as.numeric(logLik(l)), b = unname(a[1:5, 1]), a = unname(a[6:10, 1]), ep_b = unname(a[1:5, 2]), ep_a = unname(a[6:10, 2]))
k <- rasch(LSAT, control = ct); r$um <- list(ll = as.numeric(logLik(k)), a = unname(coef(k)[1, 2]), b = unname(coef(k)[, 1])); r$info <- information(l, c(-1, 1))$InfoRange; r$info_todo <- information(l, c(-20, 20))$InfoRange
write_json(r, "frontend/tests/golden/_latente.json", digits = 10, auto_unbox = TRUE)
