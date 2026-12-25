# Referência da árvore de grupos (PATHMOX) e do REBUS-PLS.
# Requer genpathmox e plspm. Uso: Rscript r/testes/gera_golden_arvore.R (na raiz do repositório)
suppressPackageStartupMessages({ library(genpathmox); library(plspm); library(jsonlite) })
d <- as.data.frame(seminr::corp_rep_data); d[d == -99] <- NA
x <- d[, c(paste0("comp_", 1:3), paste0("like_", 1:3), "cusa", paste0("cusl_", 1:3))]
for (j in names(x)) x[[j]][is.na(x[[j]])] <- mean(x[[j]], na.rm = TRUE)
modelo <- "c3 ~ c1 + c2\nc4 ~ c1 + c2 + c3\nc1 =~ comp_1 + comp_2 + comp_3\nc2 =~ like_1 + like_2 + like_3\nc3 =~ cusa\nc4 =~ cusl_1 + cusl_2 + cusl_3"
set.seed(5); inventada <- ifelse(x$like_1 + rnorm(344, 0, 2) > 4.5, "b", sample(c("a", "c"), 344, TRUE))
cat <- data.frame(tipo = factor(d$servicetype), operadora = factor(d$serviceprovider, ordered = TRUE), letra = factor(inventada))
pdf(NULL)
sink(tempfile()); a <- pls.pathmox(modelo, x, cat, .consistent = FALSE, .alpha = 0.9, .deep = 1, .size_candidate = 30, .tree = FALSE); sink()
cand <- a$other$candidates[[1]]; print(cand); print(a$Fc.r); print(a$terminal_paths)
# REBUS
I <- rbind(c1 = c(0,0,0,0), c2 = c(0,0,0,0), c3 = c(1,1,0,0), c4 = c(1,1,1,0)); colnames(I) <- rownames(I)
p <- plspm(x, I, list(1:3, 4:6, 7, 8:10), modes = rep("A", 4), scheme = "path", tol = 1e-9, maxiter = 500)
rb <- lapply(2:3, function(k) { r <- tryCatch(it.reb(p, res.clus(p), k, stop.crit = 0.005, iter.max = 100), error = function(e) { print(e); NULL }); if (is.null(r)) return(NULL); print(table(r$segments)); print(r$path.coef); list(k = k, member = unname(r$segments), path = unname(r$path.coef)) })
out <- list(data = unname(lapply(x, function(v) v)), type = d$servicetype, provider = d$serviceprovider, letter = inventada,
  candidates = lapply(seq_len(nrow(cand)), function(i) list(column = as.character(cand$variable[i]), f = cand$Ftest[i], p = cand$pvl[i], n = c(cand$g1.ind[i], cand$g2.ind[i]), sides = unname(unlist(cand[i, 8:9])))),
  arrows = lapply(a$Fc.r, function(v) unlist(v)), rebus = Filter(Negate(is.null), rb))
str(out$arrows)
writeLines(toJSON(out, digits = NA, auto_unbox = TRUE), "frontend/tests/golden/_arvore.json")
