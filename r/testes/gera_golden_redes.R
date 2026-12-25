# Referências das redes psicológicas. Rodar na raiz do repositório, com
# R_LIBS apontando para qgraph, glasso, bootnet, IsingFit, igraph e psych, e
# RREF para EGAnet e NetworkComparisonTest.
library(jsonlite); if (nzchar(Sys.getenv("RREF"))) .libPaths(c(.libPaths(), Sys.getenv("RREF")))
suppressMessages({ library(qgraph); library(glasso); library(igraph) })
bfi <- psych::bfi; itens <- names(bfi)[1:25]
x <- na.omit(bfi[c(itens, "gender")])
# O caminho do EBICglasso com tolerância estrita. Não dá para passar `thr` ao
# EBICglasso: o R o casa com `threshold` e liga o limiar.
estrito <- function(S, n, gamma, limiar = FALSE) {
  p <- ncol(S); m <- max(abs(S - diag(p))); l <- exp(seq(log(.01 * m), log(m), length = 100))
  g <- glassopath(S, l, trace = 0, penalize.diagonal = FALSE, thr = 1e-10, maxit = 1e5)
  K <- lapply(1:100, function(i) { k <- g$wi[, , i]; k <- (k + t(k)) / 2; if (limiar) k[abs(k) < log(p * (p - 1) / 2) / sqrt(n)] <- 0; k })
  e <- sapply(K, function(k) qgraph:::EBIC(S, k, n, gamma)); i <- which.min(e)
  list(optnet = as.matrix(Matrix::forceSymmetric(wi2net(K[[i]]))), optwi = K[[i]], ebic = e, lambda = l)
}
sup <- function(m) m[lower.tri(m)]
prever <- function(net, K, S) sapply(seq_len(nrow(S)), function(j) { b <- -K[j, ] / K[j, j]; b[j] <- 0; 2 * sum(b * S[j, ]) - drop(b %*% S %*% b) })
saida <- list(dados = lapply(x, as.integer), itens = itens)
cheia <- function(d, gamma, S = cor(d)) {
  r <- estrito(S, nrow(d), gamma)
  p <- suppressWarnings(suppressMessages(EBICglasso(S, nrow(d), gamma)))
  net <- unname(r$optnet); ce <- centrality(net); 
  g <- graph_from_adjacency_matrix(abs(net), mode = "undirected", weighted = TRUE, diag = FALSE)
  list(arestas = sup(net), padrao = sup(unname(p)), lambda = r$lambda[which.min(r$ebic)], ebic = min(r$ebic),
    forca = ce$OutDegree, influencia = ce$OutExpectedInfluence, proximidade = ce$Closeness, intermediacao = ce$Betweenness,
    r2 = prever(net, r$optwi, S), walktrap = as.integer(membership(cluster_walktrap(g))), modularidade = max(cluster_walktrap(g)$modularity))
}
saida$tudo <- cheia(x[itens], .5)
peq <- x[1:250, itens]
saida$pequena <- cheia(peq, .5); saida$gama0 <- cheia(peq, 0); saida$spearman <- cheia(peq, .5, cor(peq, method = "spearman"))
saida$policorica <- cheia(peq[1:8], .5, unname(lavaan::lavCor(peq[1:8], ordered = names(peq)[1:8])[,]))
saida$limiar <- sup(unname(estrito(cor(peq), 250, 0, TRUE)$optnet))
# Ising: respostas acima do meio da escala
b <- as.data.frame(lapply(x[1:800, itens[1:10]], function(v) as.integer(v > 3)))
f <- IsingFit::IsingFit(b, gamma = .25, plot = FALSE, progressbar = FALSE)
saida$ising <- list(arestas = sup(unname(f$weiadj)), limiares = unname(f$thresholds))
# Comparação de grupos, com as redes observadas
g1 <- x[x$gender == 1, itens[1:10]][1:300, ]; g2 <- x[x$gender == 2, itens[1:10]][1:350, ]
if (requireNamespace("NetworkComparisonTest", quietly = TRUE)) {
  set.seed(1)
  k <- suppressWarnings(suppressMessages(NetworkComparisonTest::NCT(g1, g2, gamma = .5, it = 500, binary.data = FALSE, weighted = TRUE, test.edges = TRUE, edges = "all", p.adjust.methods = "none", progressbar = FALSE)))
  saida$nct <- list(M = k$nwinv.real, S = k$glstrinv.real, forcas = k$glstrinv.sep, pM = k$nwinv.pval, pS = k$glstrinv.pval, p = as.data.frame(k$einv.pvals)[["p-value"]])
}
if (requireNamespace("EGAnet", quietly = TRUE)) {
  e <- suppressWarnings(suppressMessages(EGAnet::EGA(x[itens], plot.EGA = FALSE)))
  saida$ega <- as.integer(e$wc)
}
set.seed(1)
bn <- suppressWarnings(suppressMessages(bootnet::estimateNetwork(peq, default = "EBICglasso", corMethod = "cor", verbose = FALSE)))
cs <- suppressWarnings(suppressMessages(bootnet::bootnet(bn, nBoots = 500, type = "case", nCores = 3, statistics = c("strength", "expectedInfluence", "edge"), verbose = FALSE)))
saida$cs <- as.list(bootnet::corStability(cs, verbose = FALSE))
write_json(saida, "frontend/tests/golden/_redes.json", digits = NA, auto_unbox = TRUE)
str(saida[-1], max.level = 1)
