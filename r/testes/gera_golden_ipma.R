# Referência do mapa de importância e desempenho: cSEM::doIPMA, com os indicadores de 0 a 100.
# Uso: Rscript r/testes/gera_golden_ipma.R (na raiz do repositório)
suppressPackageStartupMessages(library(jsonlite)); d <- as.data.frame(seminr::corp_rep_data); d[d == -99] <- NA
x <- d[, c(paste0("comp_", 1:3), paste0("like_", 1:3), "cusa", paste0("cusl_", 1:3))]
y <- x; for (j in seq_along(y)) y[[j]][is.na(y[[j]])] <- mean(y[[j]], na.rm = TRUE)
z <- as.data.frame(lapply(seq_along(y), function(j) 100 * (y[[j]] - min(x[[j]], na.rm = TRUE)) / diff(range(x[[j]], na.rm = TRUE)))); names(z) <- names(x)
m <- "c3 ~ c1 + c2\nc4 ~ c1 + c2 + c3\nc1 <~ comp_1+comp_2+comp_3\nc2 <~ like_1+like_2+like_3\nc3 <~ cusa\nc4 <~ cusl_1+cusl_2+cusl_3"
r <- cSEM::doIPMA(cSEM::csem(z, m, .PLS_weight_scheme_inner = "path", .PLS_modes = "modeA", .tolerance = 1e-10, .iter_max = 1000, .disattenuate = FALSE))
id <- paste0("c", 1:4)
writeLines(toJSON(list(data = unname(lapply(x, function(v) v)), importance = r$Construct$Importance[id, id], performance = unname(r$Construct$Performance[id]), items = unname(r$Indicator$Performance[names(x)]),
  itemsOnC4 = unname(r$Indicator$Importance["c4", names(x)])), digits = NA, na = "null"), "frontend/tests/golden/_ipma.json"); print(r$Construct)
