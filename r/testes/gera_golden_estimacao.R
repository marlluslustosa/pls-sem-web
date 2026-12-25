# Referência dos outros tipos de estimação: GSCA, componentes principais, soma, ordinal e robusto.
# Uso: Rscript r/testes/gera_golden_estimacao.R (na raiz do repositório)
suppressPackageStartupMessages({ library(cSEM); library(jsonlite) })
d <- as.data.frame(seminr::corp_rep_data); d[d == -99] <- NA
x <- na.omit(d[, c(paste0("comp_", 1:3), paste0("like_", 1:3), "cusa", paste0("cusl_", 1:3), paste0("attr_", 1:3))]); rownames(x) <- NULL
x$comp_1 <- pmin(x$comp_1, 5) # categorias desiguais, para a policórica
estr <- "c3 ~ c1 + c2 + c5\nc4 ~ c1 + c2 + c3\nc1 =~ comp_1 + comp_2 + comp_3\nc2 =~ like_1 + like_2 + like_3\nc3 =~ cusa\nc4 =~ cusl_1 + cusl_2 + cusl_3\nc5 <~ attr_1 + attr_2 + attr_3"
o <- list(.disattenuate = FALSE, .tolerance = 1e-10, .iter_max = 3000)
roda <- function(dados, ..., m = estr) { r <- do.call(csem, c(list(dados, m), modifyList(o, list(...)))); e <- r$Estimates
  k <- paste0("c", 1:5); P <- e$Path_estimates
  list(weights = unname(colSums(e$Weight_estimates)[names(x)]), loadings = unname(colSums(e$Loading_estimates)[names(x)]),
    paths = if (m != estr) unname(c(P["c3", c("c1", "c2")], P["c4", c("c1", "c2", "c3")], P["c5", "c4"])) else unname(c(P["c3", c("c1", "c2", "c5")], P["c4", c("c1", "c2", "c3")])), r2 = unname(e$R2[c("c3", "c4")])) }
# O cSEM não aceita PCA com constructo de um só item: aqui, eigen() e lm().
componentes <- function() {
  z <- scale(x); B <- list(c1 = 1:3, c2 = 4:6, c3 = 7, c4 = 8:10, c5 = 11:13); w <- numeric(13); F <- list()
  for (k in names(B)) { v <- if (length(B[[k]]) > 1) eigen(cor(x[B[[k]]]))$vectors[, 1] else 1; v <- v * sign(sum(v)); f <- z[, B[[k]], drop = FALSE] %*% v; w[B[[k]]] <- v / sd(f); F[[k]] <- c(f / sd(f)) }
  F <- as.data.frame(F); a <- lm(c3 ~ c1 + c2 + c5, F); b <- lm(c4 ~ c1 + c2 + c3, F)
  list(weights = w, loadings = unlist(lapply(names(B), function(k) cor(x[B[[k]]], F[[k]]))), paths = unname(c(coef(a)[-1], coef(b)[-1])), r2 = c(summary(a)$r.squared, summary(b)$r.squared))
}
# As policóricas vêm do lavaan: as do cSEM 0.6 podem errar muito em pares com casas vazias.
ord <- as.data.frame(lapply(x, function(v) factor(v, ordered = TRUE)))
# Na GSCA o cSEM indexa as cargas só entre os reflexivos; com um formativo antes deles, pega o constructo
# errado (`calculateWeightsGSCA`, variável `x` de `Lambda`). Por isso, aqui o formativo é o último.
estr_gsca <- sub("c3 ~ c1 + c2 + c5", "c3 ~ c1 + c2\nc5 ~ c4", estr, fixed = TRUE)
# O modelo original, com o formativo na origem, sai desta implementação direta do algoritmo. Ela é
# conferida com o cSEM no modelo em que o cSEM acerta (`confere`, abaixo).
gsca_direta <- function(m) {
  p <- parseModel(m); M <- (p$measurement != 0) * 1; B0 <- p$structural[rownames(M), rownames(M)]
  J <- nrow(M); K <- ncol(M); S <- cor(x)[colnames(M), colnames(M)]
  norma <- function(W) W / sqrt(diag(W %*% S %*% t(W)))
  W <- norma(M)
  for (it in 1:3000) {
    antes <- W; C <- W %*% S %*% t(W); L <- W %*% S; A <- matrix(0, J, K + J)
    for (j in 1:J) if (rownames(M)[j] != "c5") A[j, 1:K] <- L[j, ] * M[j, ]
    for (k in 1:J) { a <- which(B0[k, ] != 0); if (length(a)) A[a, K + k] <- solve(C[a, a, drop = FALSE], C[a, k]) }
    V <- rbind(diag(K), W)
    for (j in 1:J) {
      e <- numeric(K + J); e[K + j] <- 1; b <- e - A[j, ]; H <- W; H[j, ] <- 0; V2 <- V; V2[K + j, ] <- 0
      q <- which(M[j, ] != 0); th <- solve(sum(b^2) * S[q, q, drop = FALSE], t(b %*% (t(A) %*% H - V2) %*% S[, q, drop = FALSE]))
      W[j, q] <- th / sqrt(c(t(th) %*% S[q, q] %*% th))
    }
    if (max(abs(W - antes)) < 1e-13) break
  }
  C <- W %*% S %*% t(W)
  b <- function(k) { a <- names(which(B0[k, ] != 0)); setNames(solve(C[a, a], C[a, k]), a) }
  r2 <- function(k) { v <- b(k); sum(v * C[names(v), k]) }
  lig <- if (B0["c5", "c4"] != 0) c(b("c3")[c("c1", "c2")], b("c4")[c("c1", "c2", "c3")], b("c5")["c4"]) else c(b("c3")[c("c1", "c2", "c5")], b("c4")[c("c1", "c2", "c3")])
  list(weights = unname(colSums(W)[names(x)]), loadings = unname(sapply(names(x), function(i) (W %*% S)[which(M[, i] != 0), i])), paths = unname(lig), r2 = c(r2("c3"), r2("c4")))
}
confere <- gsca_direta(estr_gsca); do_csem <- roda(x, .approach_weights = "GSCA", m = estr_gsca)
stopifnot(max(abs(unlist(confere) - unlist(do_csem))) < 1e-8)
out <- list(gsca_formative = gsca_direta(estr), data = unname(lapply(x, function(v) v)),
  gsca = roda(x, .approach_weights = "GSCA", m = estr_gsca), pca = componentes(), sum = roda(x, .approach_weights = "unit"),
  robust = roda(x, .approach_cor_robust = "spearman"), ordinal = roda(ord, .disattenuate = TRUE),
  polychoric = unname(unclass(lavaan::lavCor(x, ordered = names(x), se = "none"))[names(x), names(x)]))
str(out[2:6])
writeLines(toJSON(out, digits = NA), "frontend/tests/golden/_estimacao.json")
