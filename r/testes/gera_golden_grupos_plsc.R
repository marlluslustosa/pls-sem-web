# Referência da comparação de grupos com PLS consistente: cSEM::testMGD sobre os mesmos dados de _grupos.json.
# Uso: Rscript r/testes/gera_golden_grupos_plsc.R (na raiz do repositório, depois de gera_golden_grupos.R)
suppressPackageStartupMessages(library(jsonlite))
g <- fromJSON("frontend/tests/golden/_grupos.json")
z <- as.data.frame(scale(t(g$complete))); if (nrow(z) == 10) z <- as.data.frame(scale(g$complete))
names(z) <- c(paste0("comp_", 1:3), paste0("like_", 1:3), "cusa", paste0("cusl_", 1:3)); z$g <- factor(g$member)
modelo <- "c3 ~ c1 + c2\nc4 ~ c1 + c2 + c3\nc1 =~ comp_1+comp_2+comp_3\nc2 =~ like_1+like_2+like_3\nc3 <~ cusa\nc4 =~ cusl_1+cusl_2+cusl_3"
cs <- suppressWarnings(cSEM::csem(z, modelo, .id = "g", .PLS_weight_scheme_inner = "path", .PLS_modes = "modeA", .tolerance = 1e-9, .iter_max = 1000, .disattenuate = TRUE))
r <- suppressWarnings(cSEM::testMGD(cs, .approach_mgd = "Chin", .R_permutation = 499, .seed = 1, .verbose = FALSE, .handle_inadmissibles = "drop"))
saida <- list(diff = as.list(r$Chin$Test_statistic[[1]]), chin = as.list(r$Chin$P_value$none[[1]])); str(saida)
writeLines(toJSON(saida, digits = NA, auto_unbox = TRUE), "frontend/tests/golden/_grupos_plsc.json")
