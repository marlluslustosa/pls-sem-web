# Referência da simulação de Monte Carlo: refaz tudo com o seminr, com outros sorteios.
# Na raiz do repositório: Rscript r/testes/gera_golden_simulacao.R
suppressMessages(library(seminr)); library(parallel)
d <- na.omit(replace(corp_rep_data, corp_rep_data == -99, NA)[c(paste0("comp_", 1:3), paste0("like_", 1:3), "cusa", paste0("cusl_", 1:3))])
mm <- constructs(composite("COMP", multi_items("comp_", 1:3)), composite("LIKE", multi_items("like_", 1:3)), composite("CUSA", single_item("cusa")), composite("CUSL", multi_items("cusl_", 1:3)))
sm <- relationships(paths(c("COMP", "LIKE"), c("CUSA", "CUSL")), paths("CUSA", "CUSL"))
pega <- function(x) { m <- suppressMessages(estimate_pls(x, mm, sm))$path_coef; c(m["COMP", "CUSA"], m["LIKE", "CUSA"], m["COMP", "CUSL"], m["LIKE", "CUSL"], m["CUSA", "CUSL"]) }
pot <- function(A, e) { v <- eigen(A, symmetric = TRUE); v$vectors %*% diag(v$values^e) %*% t(v$vectors) }
# Mesma mensuração, com os caminhos multiplicados por s.
enfraquece <- function(x, s) {
  m <- suppressMessages(estimate_pls(x, mm, sm)); B <- s * m$path_coef; k <- rownames(B)
  C <- diag(4); dimnames(C) <- list(k, k); C["COMP", "LIKE"] <- C["LIKE", "COMP"] <- cor(m$construct_scores)["COMP", "LIKE"]
  C["CUSA", 1:2] <- C[1:2, "CUSA"] <- C[1:2, 1:2] %*% B[1:2, "CUSA"]
  C["CUSL", 1:3] <- C[1:3, "CUSL"] <- C[1:3, 1:3] %*% B[1:3, "CUSL"]
  b <- k[c(1, 1, 1, 2, 2, 2, 3, 4, 4, 4)]; l <- m$outer_loadings[cbind(names(x), b)]
  S <- cor(x); A <- ifelse(outer(b, b, "=="), S, outer(l, l) * C[b, b])
  y <- as.data.frame(scale(x) %*% pot(S, -0.5) %*% pot(A, 0.5)); names(y) <- names(x); y
}
simula <- function(x, n, reps, dentro = 100) {
  v <- pega(x)
  r <- do.call(rbind, mclapply(seq_len(reps), function(i) {
    set.seed(5000 + i); a <- x[sample(nrow(x), n, TRUE), ]; b <- pega(a)
    ep <- apply(replicate(dentro, pega(a[sample(n, n, TRUE), ])), 1, sd); k <- qt(0.975, n - 1) * ep
    c(b, abs(b) > k, abs(b - v) <= k)
  }, mc.cores = 3))
  list(n = n, reps = reps, valor = v, media = colMeans(r[, 1:5]), poder = colMeans(r[, 6:10]), cobertura = colMeans(r[, 11:15]))
}
t0 <- Sys.time()
s <- list(cheia = simula(d, 150, 300), fraca = simula(enfraquece(d, 0.75), 150, 300))
print(Sys.time() - t0); str(s)
jsonlite::write_json(c(list(dados = unname(as.list(d))), s), "frontend/tests/golden/_simulacao.json", digits = NA, auto_unbox = TRUE)
